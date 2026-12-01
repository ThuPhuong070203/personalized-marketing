"""
Lớp Service nạp các artifacts và thực hiện các logic truy vấn dữ liệu cho FastAPI (backend/app/services.py).

Tối ưu cho bộ dữ liệu lớn H&M (~1 triệu khách, hàng chục triệu giao dịch):
- Thông tin khách lưu trong DataFrame có index theo customer_id (tra cứu O(1)),
  không dựng dict Python cho từng khách.
- 10 món mua gần nhất của khách KHÔNG tính sẵn cho mọi khách lúc khởi động. Thay vào đó,
  lần khởi động đầu tạo file recent_purchases.parquet (sắp xếp theo customer_id), sau đó mỗi
  yêu cầu chỉ đọc đúng phần của một khách bằng Polars (nhờ thống kê row group trong Parquet).
- Top sản phẩm theo cụm được tính bằng Polars và lưu cache ra JSON.
"""

import sys
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import polars as pl

# Đảm bảo import config
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import config

ALLOWED_MODELS = {
    "popularity",
    "cluster_popularity",
    "item_cf",
    "als",
    "content",
    "hybrid"
}

PLACEHOLDER = "/images/placeholder.jpg"
RECENT_PURCHASES_PATH: Path = config.PROCESSED_DATA_DIR / "recent_purchases.parquet"
CLUSTER_TOP_PATH: Path = config.MODELS_DIR / "cluster_top_products.json"


def _is_stale(target: Path, *sources: Path) -> bool:
    """File đích chưa có hoặc cũ hơn một trong các file nguồn -> cần tạo lại."""
    if not target.exists():
        return True
    t = target.stat().st_mtime
    return any(s.exists() and s.stat().st_mtime > t for s in sources)


class ModelService:
    _instance = None

    def __init__(self):
        self.loaded = False
        self.customers: pd.DataFrame | None = None        # index = customer_id
        self._customer_id_str: pd.Series | None = None    # để tìm kiếm theo chuỗi
        self.cluster_profiles: list[dict] = []
        self.cluster_profiles_dict: dict[int, dict] = {}
        self.products_dict: dict[str, dict] = {}
        self.popularity_global: list[dict] = []
        self.metrics_data: dict = {}
        self.recommenders: dict = {}
        self.cluster_top_products: dict[int, list[dict]] = {}
        self.association_rules_list: list[dict] = []
        self.association_rules_summary: dict = {}
        self.frequently_bought_together: dict[str, list[dict]] = {}
        self.recsys_customers: set[int] = set()            # khách có trong mô hình gợi ý cá nhân
        self._recsys_sorted: list[int] = []
        self._browse_order: np.ndarray | None = None       # thứ tự hiển thị danh sách khách (có gợi ý trước)

    @classmethod
    def get_instance(cls) -> "ModelService":
        if cls._instance is None:
            cls._instance = cls()
            cls._instance.load_artifacts()
        return cls._instance

    # =========================================================
    # NẠP DỮ LIỆU
    # =========================================================
    def load_artifacts(self):
        if self.loaded:
            return
        t0 = time.time()
        print("[API Service] Đang nạp artifacts từ backend/models/ và data/processed/...")

        # 1. products.csv -> dict (bỏ cột content_text dài, chỉ dùng cho TF-IDF)
        if config.PRODUCTS_PATH.exists():
            prods = pd.read_csv(config.PRODUCTS_PATH, dtype={"stockcode": str}, keep_default_na=False)
            prods = prods.drop(columns=[c for c in ["content_text"] if c in prods.columns])
            prods["image_path"] = prods["image_path"].replace("", PLACEHOLDER)
            self.products_dict = prods.set_index("stockcode").to_dict(orient="index")
            print(f"  - Sản phẩm: {len(self.products_dict):,}")
        else:
            print("Cảnh báo: Không tìm thấy products.csv!")

        # 2. customer_clusters.parquet -> DataFrame có index (không duyệt từng dòng)
        if config.CUSTOMER_CLUSTERS_PATH.exists():
            cc = pd.read_parquet(config.CUSTOMER_CLUSTERS_PATH)
            cc["customer_id"] = cc["customer_id"].astype("int64")
            cc["cluster_name"] = cc["cluster_name"].astype("category")
            self.customers = cc.set_index("customer_id").sort_index()
            self._customer_id_str = pd.Series(self.customers.index.astype(str), index=self.customers.index)
            print(f"  - Khách hàng đã phân cụm: {len(self.customers):,}")
        else:
            print("Cảnh báo: Không tìm thấy customer_clusters.parquet!")

        # 3. cluster_profiles.json
        if config.CLUSTER_PROFILES_PATH.exists():
            with open(config.CLUSTER_PROFILES_PATH, "r", encoding="utf-8") as f:
                self.cluster_profiles = json.load(f)
            self.cluster_profiles_dict = {int(item["id"]): item for item in self.cluster_profiles}

        # 4. popularity_global.json
        if config.POPULARITY_GLOBAL_PATH.exists():
            with open(config.POPULARITY_GLOBAL_PATH, "r", encoding="utf-8") as f:
                self.popularity_global = json.load(f)
            for item in self.popularity_global:  # cập nhật ảnh nếu fetch_images chạy sau train
                info = self.products_dict.get(str(item.get("stockcode")), {})
                item["image"] = info.get("image_path") or PLACEHOLDER

        # 5. metrics.json
        if config.METRICS_PATH.exists():
            with open(config.METRICS_PATH, "r", encoding="utf-8") as f:
                self.metrics_data = json.load(f)

        # 6. recommenders.pkl
        if config.RECOMMENDERS_PATH.exists():
            t = time.time()
            self.recommenders = joblib.load(config.RECOMMENDERS_PATH)
            hybrid = self.recommenders.get("hybrid")
            self.recsys_customers = set(int(c) for c in getattr(hybrid, "known_customers", set()))
            self._recsys_sorted = sorted(self.recsys_customers)
            print(f"  - Mô hình: {list(self.recommenders.keys())} ({time.time() - t:.1f}s)")
            print(f"  - Khách có gợi ý cá nhân hóa: {len(self.recsys_customers):,}")
        else:
            print("Cảnh báo: Không tìm thấy recommenders.pkl!")

        # 6b. association_rules.json & frequently_bought_together.json (FP-Growth)
        if config.ASSOCIATION_RULES_PATH.exists():
            with open(config.ASSOCIATION_RULES_PATH, "r", encoding="utf-8") as f:
                rules_data = json.load(f)
                self.association_rules_list = rules_data.get("rules", [])
                self.association_rules_summary = rules_data.get("summary", {})
                print(f"  - Luật kết hợp FP-Growth: {len(self.association_rules_list):,} luật")
        else:
            print("Cảnh báo: Không tìm thấy association_rules.json!")

        if config.BOUGHT_TOGETHER_PATH.exists():
            with open(config.BOUGHT_TOGETHER_PATH, "r", encoding="utf-8") as f:
                self.frequently_bought_together = json.load(f)
                print(f"  - Sản phẩm có mục mua kèm: {len(self.frequently_bought_together):,} món")
        else:
            print("Cảnh báo: Không tìm thấy frequently_bought_together.json!")

        # 7. Lịch sử mua gần nhất & top sản phẩm theo cụm (tính bằng Polars, có cache)
        if config.TRAIN_DATA_PATH.exists():
            self._prepare_recent_purchases()
            self._prepare_cluster_top_products()

        # Thứ tự duyệt danh sách khách: khách có gợi ý cá nhân hóa trước, rồi tới các khách còn lại
        if self.customers is not None:
            all_ids = self.customers.index.to_numpy()
            rec = np.array(self._recsys_sorted, dtype=all_ids.dtype)
            rest = all_ids[~np.isin(all_ids, rec)]
            self._browse_order = np.concatenate([rec[np.isin(rec, all_ids)], rest])

        self._print_demo_customers()
        self.loaded = True
        print(f"[API Service] Sẵn sàng phục vụ yêu cầu! (khởi động {time.time() - t0:.1f}s)")

    def _prepare_recent_purchases(self):
        """Tạo recent_purchases.parquet: tối đa 10 món khác nhau mua gần nhất của mỗi khách."""
        if not _is_stale(RECENT_PURCHASES_PATH, config.TRAIN_DATA_PATH):
            return
        t = time.time()
        print("  - Đang tạo recent_purchases.parquet (chỉ lần đầu)...")
        df = (
            pl.scan_parquet(config.TRAIN_DATA_PATH)
            .select("customer_id", "stockcode", "description", "quantity", "total_price", "invoice_date")
            .sort(["customer_id", "invoice_date"], descending=[False, True])
            .unique(subset=["customer_id", "stockcode"], keep="first", maintain_order=True)
            .group_by("customer_id", maintain_order=True)
            .head(10)
            .collect()
        )
        df.write_parquet(RECENT_PURCHASES_PATH, row_group_size=20_000, statistics=True)
        print(f"    xong: {len(df):,} dòng ({time.time() - t:.1f}s)")

    def _prepare_cluster_top_products(self):
        """Top 10 sản phẩm bán chạy nhất trong từng cụm (cache ra JSON)."""
        if not _is_stale(CLUSTER_TOP_PATH, config.TRAIN_DATA_PATH, config.CUSTOMER_CLUSTERS_PATH):
            with open(CLUSTER_TOP_PATH, "r", encoding="utf-8") as f:
                raw = json.load(f)
        else:
            t = time.time()
            print("  - Đang tính top sản phẩm theo cụm (chỉ lần đầu)...")
            clusters = pl.read_parquet(config.CUSTOMER_CLUSTERS_PATH, columns=["customer_id", "cluster"])
            top = (
                pl.scan_parquet(config.TRAIN_DATA_PATH)
                .select("customer_id", "stockcode", "invoice")
                .join(clusters.lazy(), on="customer_id", how="inner")
                .group_by(["cluster", "stockcode"])
                .agg(pl.col("invoice").n_unique().alias("n_invoices"))
                .sort(["cluster", "n_invoices"], descending=[False, True])
                .group_by("cluster", maintain_order=True)
                .head(10)
                .collect()
            )
            raw = {}
            for c_id in top["cluster"].unique().to_list():
                grp = top.filter(pl.col("cluster") == c_id)
                raw[str(int(c_id))] = list(zip(grp["stockcode"].to_list(), grp["n_invoices"].to_list()))
            CLUSTER_TOP_PATH.parent.mkdir(parents=True, exist_ok=True)
            with open(CLUSTER_TOP_PATH, "w", encoding="utf-8") as f:
                json.dump(raw, f)
            print(f"    xong ({time.time() - t:.1f}s)")

        for c_id, pairs in raw.items():
            max_inv = float(max((n for _, n in pairs), default=1)) or 1.0
            self.cluster_top_products[int(c_id)] = [
                {
                    "stockcode": str(sc),
                    "description": self.products_dict.get(str(sc), {}).get("description", "unknown product"),
                    "score": round(float(n) / max_inv, 4),
                    "image": self.products_dict.get(str(sc), {}).get("image_path") or PLACEHOLDER,
                }
                for sc, n in pairs
            ]

    def _print_demo_customers(self):
        """In ra vài khách mẫu (mỗi cụm 1 khách, có gợi ý cá nhân hóa) để dùng khi demo trên web."""
        if self.customers is None or not self.recsys_customers:
            return
        df = self.customers[self.customers.index.isin(self.recsys_customers)]
        print("  - Khách mẫu gợi ý cho demo (mỗi cụm khách mua nhiều đơn nhất):")
        for name, grp in df.groupby("cluster_name", observed=True):
            cid = int(grp["frequency"].idxmax())
            print(f"      {name}: {cid}")

    # =========================================================
    # TRA CỨU
    # =========================================================
    def _get_customer_row(self, customer_id: int):
        if self.customers is None:
            return None
        try:
            return self.customers.loc[int(customer_id)]
        except KeyError:
            return None

    def _recent_purchases(self, customer_id: int) -> list[dict]:
        if not RECENT_PURCHASES_PATH.exists():
            return []
        df = (
            pl.scan_parquet(RECENT_PURCHASES_PATH)
            .filter(pl.col("customer_id") == int(customer_id))
            .collect()
        )
        out = []
        for r in df.iter_rows(named=True):
            sc = str(r["stockcode"])
            info = self.products_dict.get(sc, {})
            out.append({
                "stockcode": sc,
                "description": str(r["description"]),
                "quantity": int(r["quantity"]),
                "total_price": float(r["total_price"]),
                "invoice_date": pd.Timestamp(r["invoice_date"]).strftime("%Y-%m-%d"),  # H&M chỉ có ngày, không có giờ
                "image": info.get("image_path") or PLACEHOLDER,
            })
        return out

    def get_customers(self, search: str = "", limit: int = 50, offset: int = 0) -> list[dict]:
        """Lấy danh sách khách hàng (có phân trang), hỗ trợ tìm kiếm theo customer_id.
        Khi không tìm kiếm, khách có gợi ý cá nhân hóa được xếp trước (để demo có kết quả rõ ràng)."""
        if self.customers is None:
            return []
        offset = max(0, int(offset))
        search_str = search.strip()
        if search_str:
            matched = self._customer_id_str[self._customer_id_str.str.contains(search_str, regex=False)].index
            ids = matched[offset:offset + limit]
        elif self._browse_order is not None:
            ids = self._browse_order[offset:offset + limit]
        else:
            ids = self.customers.index[offset:offset + limit]
        rows = self.customers.loc[list(ids)]
        return [
            {"customer_id": int(cid), "cluster_name": str(r["cluster_name"]), "monetary": round(float(r["monetary"]), 4)}
            for cid, r in rows.iterrows()
        ]

    def get_customer(self, customer_id: int) -> dict | None:
        """Lấy chi tiết thông tin RFM, cụm và 10 giao dịch gần nhất của khách."""
        r = self._get_customer_row(customer_id)
        if r is None:
            return None
        return {
            "customer_id": int(customer_id),
            "recency": int(r["recency"]),
            "frequency": int(r["frequency"]),
            "monetary": float(r["monetary"]),
            "cluster_id": int(r["cluster"]),
            "cluster_name": str(r["cluster_name"]),
            "recent_purchases": self._recent_purchases(customer_id),
        }

    def get_clusters(self) -> list[dict]:
        """Lấy danh sách thông tin hồ sơ các cụm."""
        return self.cluster_profiles

    def get_cluster(self, cluster_id: int) -> dict | None:
        """Lấy chi tiết một cụm và top 10 sản phẩm bán chạy trong cụm đó."""
        prof = self.cluster_profiles_dict.get(cluster_id)
        if not prof:
            return None
        return {"cluster": prof, "top_products": self.cluster_top_products.get(cluster_id, [])}

    def get_cluster_points(self, max_points: int = config.PCA_SAMPLE_SIZE) -> list[dict]:
        """Lấy danh sách tọa độ PCA 2D của khách hàng để vẽ biểu đồ phân tán."""
        if self.customers is None or self.customers.empty:
            return []
        df = self.customers
        if len(df) > max_points:
            df = df.sample(n=max_points, random_state=config.RANDOM_SEED)
        return [
            {"customer_id": int(cid), "cluster": int(r["cluster"]),
             "x": round(float(r["pca_x"]), 3), "y": round(float(r["pca_y"]), 3)}
            for cid, r in df.iterrows()
        ]

    def _explain_recommendation(
        self,
        customer_id: int,
        target_stockcode: str,
        model_name: str,
        cluster_name: str | None,
        recent_purchases: list[dict]
    ) -> tuple[str, str, str | None]:
        """
        Sinh câu giải thích trực quan và lý do tại sao sản phẩm được gợi ý.
        Trả về (reason, reason_type, related_stockcode).
        """
        target_sc = str(target_stockcode).strip()

        # 1. Cold-start hoặc Popularity
        if not recent_purchases or model_name == "popularity":
            return (
                "Sản phẩm xu hướng bán chạy hàng đầu toàn hệ thống",
                "popularity",
                None
            )

        # 2. Kiểm tra xem có luật kết hợp FP-Growth với món nào khách đã mua không
        for p in recent_purchases:
            past_sc = str(p["stockcode"])
            past_fbt = self.frequently_bought_together.get(past_sc, [])
            for fbt_item in past_fbt:
                if fbt_item["stockcode"] == target_sc:
                    lift_val = fbt_item.get("lift", 1.0)
                    return (
                        f"Thường mua cùng với \"{p['description']}\" (Luật kết hợp, Lift {lift_val:.1f}x)",
                        "bought_together",
                        past_sc
                    )

        # 3. Kiểm tra độ tương đồng Item-CF giữa target_sc với các món khách đã mua
        item_cf = self.recommenders.get("item_cf")
        best_cf_item = None
        max_cf_sim = 0.0

        if item_cf and getattr(item_cf, "item_sim", None) is not None:
            target_idx = item_cf.stockcode_to_idx.get(target_sc)
            if target_idx is not None:
                for p in recent_purchases:
                    p_sc = str(p["stockcode"])
                    p_idx = item_cf.stockcode_to_idx.get(p_sc)
                    if p_idx is not None:
                        sim = float(item_cf.item_sim[p_idx, target_idx])
                        if sim > max_cf_sim:
                            max_cf_sim = sim
                            best_cf_item = p

        if best_cf_item and max_cf_sim >= 0.03:
            return (
                f"Vì bạn đã mua \"{best_cf_item['description']}\"",
                "item_cf",
                str(best_cf_item["stockcode"])
            )

        # 4. Kiểm tra độ tương đồng TF-IDF Content-Based
        content_model = self.recommenders.get("content")
        best_cnt_item = None
        max_cnt_sim = 0.0

        if content_model and getattr(content_model, "tfidf_matrix", None) is not None:
            t_idx = content_model.stockcode_to_idx.get(target_sc)
            if t_idx is not None:
                t_vec = content_model.tfidf_matrix[t_idx]
                for p in recent_purchases:
                    p_sc = str(p["stockcode"])
                    p_idx = content_model.stockcode_to_idx.get(p_sc)
                    if p_idx is not None:
                        sim = float(t_vec @ content_model.tfidf_matrix[p_idx])
                        if sim > max_cnt_sim:
                            max_cnt_sim = sim
                            best_cnt_item = p

        if best_cnt_item and max_cnt_sim >= 0.08:
            return (
                f"Cùng phong cách với \"{best_cnt_item['description']}\" đã mua",
                "content",
                str(best_cnt_item["stockcode"])
            )

        # 5. Phân khúc cụm
        if cluster_name:
            return (
                f"Được yêu thích nhất bởi nhóm khách {cluster_name}",
                "cluster_popular",
                None
            )

        return (
            "Gợi ý cá nhân hóa dựa trên lịch sử mua sắm",
            "personalized",
            None
        )

    def get_recommendations(
        self, customer_id: int, top_k: int = config.DEFAULT_TOP_K, model_name: str = "hybrid"
    ) -> dict:
        """Sinh danh sách sản phẩm gợi ý cho khách hàng kèm lý do giải thích."""
        if model_name not in ALLOWED_MODELS:
            raise ValueError(f"Mô hình '{model_name}' không hợp lệ. Phải thuộc: {list(ALLOWED_MODELS)}")

        top_k = max(1, min(50, top_k))
        r = self._get_customer_row(customer_id)

        # Cold-start gồm 2 trường hợp:
        #  (1) khách không có trong tập huấn luyện (không có nhóm RFM);
        #  (2) khách có nhóm RFM nhưng nằm ngoài mẫu khách dùng để huấn luyện mô hình gợi ý
        #      (MAX_CUSTOMERS_RECSYS) -> mọi mô hình đều không biết khách này.
        # Cả hai trường hợp đều gợi ý theo Popularity và đánh dấu cold_start = True để giao diện báo rõ.
        out_of_sample = (
            r is not None
            and bool(self.recsys_customers)
            and int(customer_id) not in self.recsys_customers
        )
        cold_start = r is None or out_of_sample
        cluster_info = None
        recent_purchases = []

        if r is not None:
            cluster_info = {"id": int(r["cluster"]), "name": str(r["cluster_name"])}

        if cold_start:
            model = self.recommenders.get("popularity")
            raw_recs = model.recommend(customer_id, k=top_k) if model else []
        else:
            model = self.recommenders.get(model_name) or self.recommenders.get("popularity")
            raw_recs = model.recommend(int(customer_id), k=top_k, exclude_seen=config.EXCLUDE_SEEN) if model else []
            recent_purchases = self._recent_purchases(customer_id)

        cluster_name = cluster_info["name"] if cluster_info else None

        items = []
        for sc, score in raw_recs:
            sc_str = str(sc)
            info = self.products_dict.get(sc_str, {})
            reason, r_type, related_sc = self._explain_recommendation(
                customer_id=customer_id,
                target_stockcode=sc_str,
                model_name="popularity" if cold_start else model_name,
                cluster_name=cluster_name,
                recent_purchases=recent_purchases
            )
            items.append({
                "stockcode": sc_str,
                "description": info.get("description", "unknown product"),
                "score": round(float(score), 4),
                "image": info.get("image_path") or PLACEHOLDER,
                "reason": reason,
                "reason_type": r_type,
                "related_stockcode": related_sc
            })

        return {
            "customer_id": int(customer_id),
            "cluster": cluster_info,
            "model": model_name,
            "cold_start": cold_start,
            "items": items,
        }

    def get_association_rules(
        self,
        search: str = "",
        min_confidence: float = 0.0,
        min_lift: float = 0.0,
        sort_by: str = "lift",
        limit: int = 50,
        offset: int = 0
    ) -> dict:
        """Lọc và phân trang các luật kết hợp đã khai phá bằng FP-Growth."""
        rules = self.association_rules_list
        search_lower = search.strip().lower()

        filtered = []
        for r in rules:
            if r["confidence"] < min_confidence or r["lift"] < min_lift:
                continue
            if search_lower:
                # Tìm theo tên sản phẩm, mã sản phẩm hoặc loại sản phẩm (vd: "bikini" khớp "Bikini top")
                match_ant = (
                    search_lower in str(r.get("antecedent_description", "")).lower()
                    or search_lower in str(r.get("antecedent_stockcode", ""))
                    or search_lower in str(r.get("antecedent_type", "")).lower()
                )
                match_con = (
                    search_lower in str(r.get("consequent_description", "")).lower()
                    or search_lower in str(r.get("consequent_stockcode", ""))
                    or search_lower in str(r.get("consequent_type", "")).lower()
                )
                if not (match_ant or match_con):
                    continue
            filtered.append(r)

        # Sắp xếp
        if sort_by == "confidence":
            filtered.sort(key=lambda x: x["confidence"], reverse=True)
        elif sort_by == "support":
            filtered.sort(key=lambda x: x["support"], reverse=True)
        else:  # lift
            filtered.sort(key=lambda x: x["lift"], reverse=True)

        total = len(filtered)
        paged = filtered[offset:offset + limit]

        return {
            "total": total,
            "limit": limit,
            "offset": offset,
            "summary": self.association_rules_summary,
            "rules": paged
        }

    def get_bought_together(self, stockcode: str, top_k: int = 10) -> dict:
        """Lấy danh sách các sản phẩm thường được mua cùng với sản phẩm chỉ định."""
        sc = str(stockcode).strip()
        prod = self.get_product(sc)

        fbt_items = list(self.frequently_bought_together.get(sc, []))

        # Nếu không có hoặc ít luật kết hợp, bổ sung bằng Item-CF tương đồng nhất
        if len(fbt_items) < top_k:
            item_cf = self.recommenders.get("item_cf")
            if item_cf and getattr(item_cf, "item_sim", None) is not None:
                idx = item_cf.stockcode_to_idx.get(sc)
                if idx is not None:
                    sim_scores = item_cf.item_sim[idx]
                    sorted_indices = np.argsort(sim_scores)[::-1]
                    seen_codes = {item["stockcode"] for item in fbt_items}
                    seen_codes.add(sc)

                    for cand_idx in sorted_indices:
                        cand_sc = item_cf.stockcode_list[cand_idx]
                        if cand_sc not in seen_codes and sim_scores[cand_idx] > 0.05:
                            info = self.products_dict.get(cand_sc, {})
                            fbt_items.append({
                                "stockcode": cand_sc,
                                "description": info.get("description", cand_sc),
                                "image": info.get("image_path") or PLACEHOLDER,
                                "product_type": info.get("product_type_name", "Thời trang"),
                                # Không phải luật kết hợp -> không có Lift/Confidence thật (giao diện ẩn nhãn khi lift = 0)
                                "confidence": 0.0,
                                "lift": 0.0,
                                "support": 0.0,
                                "reason": f"Phong cách tương đồng (Lọc cộng tác {(sim_scores[cand_idx]*100):.0f}%)"
                            })
                            seen_codes.add(cand_sc)
                        if len(fbt_items) >= top_k:
                            break

        # Sản phẩm ngoài 10.000 món của mô hình (không có luật lẫn Item-CF):
        # bổ sung các sản phẩm bán chạy nhất CÙNG LOẠI để vẫn có gợi ý phối đồ.
        if len(fbt_items) < top_k and prod:
            p_type = prod.get("product_type")
            if p_type and p_type != "Thời trang":
                if not hasattr(self, "_top_by_type"):
                    self._top_by_type = {}
                    ranked = sorted(
                        self.products_dict.items(),
                        key=lambda kv: int(kv[1].get("n_purchases", 0) or 0),
                        reverse=True,
                    )
                    for code, info in ranked:
                        lst = self._top_by_type.setdefault(info.get("product_type_name", ""), [])
                        if len(lst) < 30:
                            lst.append(code)
                seen_codes = {item["stockcode"] for item in fbt_items}
                seen_codes.add(sc)
                for cand_sc in self._top_by_type.get(p_type, []):
                    if cand_sc in seen_codes:
                        continue
                    info = self.products_dict.get(cand_sc, {})
                    fbt_items.append({
                        "stockcode": cand_sc,
                        "description": info.get("description", cand_sc),
                        "image": info.get("image_path") or PLACEHOLDER,
                        "product_type": p_type,
                        "confidence": 0.0,
                        "lift": 0.0,
                        "support": 0.0,
                        "reason": f"Cùng loại {p_type}, bán chạy nhất (chưa có luật kết hợp riêng)"
                    })
                    seen_codes.add(cand_sc)
                    if len(fbt_items) >= top_k:
                        break

        return {
            "stockcode": sc,
            "product": prod,
            "items": fbt_items[:top_k]
        }

    def recommend_for_cart(
        self, cart_items: list[str], top_k: int = 10, cluster_id: int | None = None
    ) -> dict:
        """
        Gợi ý sản phẩm thời gian thực dựa trên nội dung giỏ hàng hiện tại:
        - Kết hợp Item-CF session vector + Content TF-IDF + FP-Growth boost
        - Loại bỏ các sản phẩm đã có trong giỏ hàng
        - Sinh lý do giải thích rõ ràng dựa trên món cụ thể trong giỏ hàng
        """
        cart_clean = [str(sc).strip() for sc in cart_items if str(sc).strip()]
        cart_set = set(cart_clean)

        # Lấy thông tin chi tiết các món trong giỏ
        cart_details = []
        for sc in cart_clean:
            p = self.get_product(sc)
            if p:
                cart_details.append(p)

        top_k = max(1, min(50, top_k))

        # Nếu giỏ hàng rỗng: trả về Popularity
        if not cart_clean:
            pop = self.popularity_global[:top_k]
            recs = [
                {
                    "stockcode": item["stockcode"],
                    "description": item["description"],
                    "score": item["score"],
                    "image": item["image"],
                    "reason": "Sản phẩm được ưa chuộng hàng đầu (Giỏ hàng đang trống)",
                    "reason_type": "empty_cart",
                    "related_stockcode": None
                }
                for item in pop
            ]
            return {
                "cart_count": 0,
                "cart_items": [],
                "recommendations": recs
            }

        item_cf = self.recommenders.get("item_cf")
        content_model = self.recommenders.get("content")

        scores_dict = {}       # sc -> float
        best_cart_source = {}  # candidate_sc -> (source_sc, reason, reason_type)

        # 1. FP-Growth Boost từ các sản phẩm trong giỏ
        for c_sc in cart_clean:
            fbt_rules = self.frequently_bought_together.get(c_sc, [])
            c_desc = self.products_dict.get(c_sc, {}).get("description", c_sc)
            for rule in fbt_rules:
                target_sc = rule["stockcode"]
                if target_sc not in cart_set:
                    # Điểm cộng lớn từ Lift & Confidence
                    boost = float(rule.get("confidence", 0.5)) + min(0.5, float(rule.get("lift", 1.0)) / 50.0)
                    scores_dict[target_sc] = scores_dict.get(target_sc, 0.0) + boost
                    if target_sc not in best_cart_source:
                        best_cart_source[target_sc] = (
                            c_sc,
                            f"Thường mua kèm với \"{c_desc}\" (Luật kết hợp, Lift {rule.get('lift', 1.0):.1f}x)",
                            "association_rule"
                        )

        # 2. Item-CF cosine similarity từ các sản phẩm trong giỏ
        if item_cf and getattr(item_cf, "item_sim", None) is not None:
            valid_indices = []
            valid_scs = []
            for sc in cart_clean:
                idx = item_cf.stockcode_to_idx.get(sc)
                if idx is not None:
                    valid_indices.append(idx)
                    valid_scs.append(sc)

            if valid_indices:
                cf_sim_matrix = item_cf.item_sim[valid_indices]  # len(valid_indices) x n_items
                cf_mean_scores = cf_sim_matrix.mean(axis=0)

                for item_idx, sim in enumerate(cf_mean_scores):
                    if sim > 0:
                        cand_sc = item_cf.stockcode_list[item_idx]
                        if cand_sc not in cart_set:
                            scores_dict[cand_sc] = scores_dict.get(cand_sc, 0.0) + float(sim) * 1.5

                            if cand_sc not in best_cart_source:
                                max_in_cart_idx = int(np.argmax(cf_sim_matrix[:, item_idx]))
                                src_sc = valid_scs[max_in_cart_idx]
                                src_desc = self.products_dict.get(src_sc, {}).get("description", src_sc)
                                best_cart_source[cand_sc] = (
                                    src_sc,
                                    f"Phù hợp nhất với \"{src_desc}\" trong giỏ hàng",
                                    "cart_item_cf"
                                )

        # 3. Content-Based TF-IDF similarity từ các sản phẩm trong giỏ
        if content_model and getattr(content_model, "tfidf_matrix", None) is not None:
            cnt_indices = [content_model.stockcode_to_idx[sc] for sc in cart_clean if sc in content_model.stockcode_to_idx]
            if cnt_indices:
                cart_cnt_vec = content_model.tfidf_matrix[cnt_indices].mean(axis=0)
                norm = np.linalg.norm(cart_cnt_vec)
                if norm > 0:
                    cart_cnt_vec = cart_cnt_vec / norm
                    cnt_scores = content_model.tfidf_matrix @ cart_cnt_vec
                    for item_idx, sim in enumerate(cnt_scores):
                        if sim > 0.05:
                            cand_sc = content_model.stockcode_list[item_idx]
                            if cand_sc not in cart_set:
                                scores_dict[cand_sc] = scores_dict.get(cand_sc, 0.0) + float(sim) * 0.8
                                if cand_sc not in best_cart_source:
                                    best_cart_source[cand_sc] = (
                                        cart_clean[0],
                                        "Cùng phong cách thời trang với các món trong giỏ",
                                        "cart_content"
                                    )

        # 4. Sắp xếp điểm giảm dần
        sorted_candidates = sorted(scores_dict.items(), key=lambda x: x[1], reverse=True)
        max_score = sorted_candidates[0][1] if sorted_candidates and sorted_candidates[0][1] > 0 else 1.0

        recommendations = []
        for cand_sc, raw_score in sorted_candidates[:top_k]:
            info = self.products_dict.get(cand_sc, {})
            source_sc, reason_text, r_type = best_cart_source.get(
                cand_sc,
                (None, "Gợi ý bổ trợ cho giỏ hàng của bạn", "cart_general")
            )
            recommendations.append({
                "stockcode": cand_sc,
                "description": info.get("description", cand_sc),
                "score": round(float(raw_score) / max_score, 4),
                "image": info.get("image_path") or PLACEHOLDER,
                "reason": reason_text,
                "reason_type": r_type,
                "related_stockcode": source_sc
            })

        # Nếu không đủ top_k thì bổ sung từ Popularity
        if len(recommendations) < top_k:
            seen_recs = {r["stockcode"] for r in recommendations}.union(cart_set)
            for pop_item in self.popularity_global:
                p_sc = pop_item["stockcode"]
                if p_sc not in seen_recs:
                    recommendations.append({
                        "stockcode": p_sc,
                        "description": pop_item["description"],
                        "score": round(float(pop_item["score"]), 4),
                        "image": pop_item["image"],
                        "reason": "Sản phẩm xu hướng bổ sung",
                        "reason_type": "popular_fallback",
                        "related_stockcode": None
                    })
                    seen_recs.add(p_sc)
                if len(recommendations) >= top_k:
                    break

        return {
            "cart_count": len(cart_clean),
            "cart_items": cart_details,
            "recommendations": recommendations[:top_k]
        }

    def get_product(self, stockcode: str) -> dict | None:
        """Lấy thông tin và ảnh của sản phẩm."""
        sc = str(stockcode).strip()
        info = self.products_dict.get(sc)
        if not info:
            return None
        return {
            "stockcode": sc,
            "description": info.get("description", "unknown product"),
            "n_purchases": int(info.get("n_purchases", 0) or 0),
            "image": info.get("image_path") or PLACEHOLDER,
            "product_type": info.get("product_type_name", "Thời trang"),
        }

    def get_metrics(self) -> dict:
        """Lấy toàn bộ chỉ số metrics.json."""
        return self.metrics_data
        