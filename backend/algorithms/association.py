"""
Module khai phá luật kết hợp (Association Rules Mining) sử dụng thuật toán FP-Growth (mlxtend).
Phục vụ tính năng:
1. "Thường được mua cùng" (Frequently Bought Together)
2. Khám phá luật kết hợp (Antecedent -> Consequent, Support, Confidence, Lift)
3. Tăng cường gợi ý sản phẩm thời gian thực cho Giỏ hàng Demo
"""

import sys
import json
import time
from pathlib import Path
from typing import Any

import pandas as pd
import polars as pl
from mlxtend.preprocessing import TransactionEncoder
from mlxtend.frequent_patterns import fpgrowth, association_rules

# Đảm bảo import config
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import config

ASSOCIATION_RULES_PATH: Path = config.MODELS_DIR / "association_rules.json"
BOUGHT_TOGETHER_PATH: Path = config.MODELS_DIR / "frequently_bought_together.json"
PLACEHOLDER = "/images/placeholder.jpg"


def mine_association_rules(
    train_parquet_path: Path = config.TRAIN_DATA_PATH,
    products_csv_path: Path = config.PRODUCTS_PATH,
    max_top_items: int = 4000,
    max_baskets: int = 200_000,
    min_support: float = 0.0005,
    min_lift: float = 1.8,
    min_confidence: float = 0.12
) -> tuple[list[dict[str, Any]], dict[str, list[dict[str, Any]]], dict[str, Any]]:
    """
    Khai phá luật kết hợp bằng FP-Growth trên các giỏ hàng (invoice) có từ 2 sản phẩm trở lên.
    Trả về:
    - rules_list: danh sách các luật kết hợp kèm thông tin sản phẩm và chỉ số (support, confidence, lift)
    - bought_together_map: tra cứu nhanh theo stockcode -> danh sách sản phẩm hay mua cùng
    - summary_stats: tổng hợp chỉ số (tổng luật, max lift, avg confidence,...)
    """
    t0 = time.time()
    print("[FP-Growth] Bắt đầu trích xuất giỏ hàng từ dữ liệu huấn luyện...")

    # Nạp danh mục sản phẩm để gán tên và ảnh
    prods_df = pd.read_csv(products_csv_path, dtype={"stockcode": str}, keep_default_na=False)
    prods_df["image_path"] = prods_df["image_path"].replace("", PLACEHOLDER)
    prod_info = prods_df.set_index("stockcode").to_dict(orient="index")

    # Lấy top N sản phẩm phổ biến nhất để tối ưu bộ nhớ
    top_items = set(
        pl.scan_parquet(train_parquet_path)
        .group_by("stockcode").agg(pl.len().alias("c"))
        .sort("c", descending=True).head(max_top_items)
        .collect()["stockcode"].to_list()
    )

    # Lấy danh sách các giỏ hàng có từ 2 sản phẩm khác nhau trở lên
    baskets = (
        pl.scan_parquet(train_parquet_path)
        .filter(pl.col("stockcode").is_in(top_items))
        .select("invoice", "stockcode")
        .unique()
        .collect()
        .group_by("invoice")
        .agg(pl.col("stockcode"))
        .filter(pl.col("stockcode").list.len() >= 2)
        .head(max_baskets)["stockcode"].to_list()
    )

    print(f"[FP-Growth] Thu thập {len(baskets):,} giỏ hàng trong {time.time() - t0:.2f}s.")

    # One-hot encoding ma trận thưa
    te = TransactionEncoder()
    te_ary = te.fit(baskets).transform(baskets, sparse=True)
    df_sparse = pd.DataFrame.sparse.from_spmatrix(te_ary, columns=te.columns_)

    # Chạy FP-Growth
    t1 = time.time()
    print(f"[FP-Growth] Đang chạy thuật toán FP-Growth (min_support={min_support})...")
    frequent_itemsets = fpgrowth(df_sparse, min_support=min_support, use_colnames=True)
    print(f"[FP-Growth] Tìm thấy {len(frequent_itemsets):,} tập mục phổ biến ({time.time() - t1:.2f}s).")

    # Sinh các luật kết hợp
    rules_df = association_rules(frequent_itemsets, metric="lift", min_threshold=min_lift)
    rules_df = rules_df[rules_df["confidence"] >= min_confidence].sort_values("lift", ascending=False)
    print(f"[FP-Growth] Sinh được {len(rules_df):,} luật kết hợp đạt chuẩn (Lift >= {min_lift}, Conf >= {min_confidence}).")

    rules_list: list[dict[str, Any]] = []
    bought_together_map: dict[str, list[dict[str, Any]]] = {}

    rule_id = 1
    for _, row in rules_df.iterrows():
        antecedents = list(row["antecedents"])
        consequents = list(row["consequents"])

        # Giới hạn hiển thị trực quan các luật 1-1 hoặc 2-1
        if len(antecedents) > 2 or len(consequents) > 1:
            continue

        ant_code = antecedents[0]
        con_code = consequents[0]

        ant_meta = prod_info.get(ant_code, {})
        con_meta = prod_info.get(con_code, {})

        supp = round(float(row["support"]), 5)
        conf = round(float(row["confidence"]), 4)
        lift = round(float(row["lift"]), 2)

        rule_obj = {
            "id": rule_id,
            "antecedent_stockcode": ant_code,
            "antecedent_description": ant_meta.get("description", f"Sản phẩm {ant_code}"),
            "antecedent_image": ant_meta.get("image_path") or PLACEHOLDER,
            "antecedent_type": ant_meta.get("product_type_name", "Thời trang"),
            "consequent_stockcode": con_code,
            "consequent_description": con_meta.get("description", f"Sản phẩm {con_code}"),
            "consequent_image": con_meta.get("image_path") or PLACEHOLDER,
            "consequent_type": con_meta.get("product_type_name", "Thời trang"),
            "support": supp,
            "confidence": conf,
            "lift": lift,
            "explanation": f"Khách mua '{ant_meta.get('description', ant_code)}' có {conf*100:.1f}% khả năng sẽ mua thêm '{con_meta.get('description', con_code)}' (Gấp {lift:.1f}x so với ngẫu nhiên)."
        }
        rules_list.append(rule_obj)
        rule_id += 1

        # Cập nhật danh mục mua cùng
        if ant_code not in bought_together_map:
            bought_together_map[ant_code] = []

        # Tránh trùng lặp
        if not any(item["stockcode"] == con_code for item in bought_together_map[ant_code]):
            bought_together_map[ant_code].append({
                "stockcode": con_code,
                "description": con_meta.get("description", f"Sản phẩm {con_code}"),
                "image": con_meta.get("image_path") or PLACEHOLDER,
                "product_type": con_meta.get("product_type_name", "Thời trang"),
                "confidence": conf,
                "lift": lift,
                "support": supp,
                "reason": f"Thường mua kèm (Độ tin cậy {conf*100:.0f}%, Lift {lift:.1f}x)"
            })

    # Sắp xếp danh sách mua cùng của từng món theo lift giảm dần
    for sc in bought_together_map:
        bought_together_map[sc] = sorted(bought_together_map[sc], key=lambda x: x["lift"], reverse=True)[:10]

    summary_stats = {
        "total_rules": len(rules_list),
        "total_items_with_bought_together": len(bought_together_map),
        "max_lift": max((r["lift"] for r in rules_list), default=0.0),
        "avg_lift": round(float(pd.Series([r["lift"] for r in rules_list]).mean()), 2) if rules_list else 0.0,
        "avg_confidence": round(float(pd.Series([r["confidence"] for r in rules_list]).mean()), 4) if rules_list else 0.0,
        "min_support": min_support,
        "min_lift": min_lift,
        "min_confidence": min_confidence
    }

    print(f"[FP-Growth] Hoàn tất khai phá trong {time.time() - t0:.2f}s! Đã lưu trữ {len(rules_list)} luật.")
    return rules_list, bought_together_map, summary_stats


def build_and_save_artifacts():
    """Tạo và lưu các file json artifacts cho luật kết hợp."""
    rules_list, bought_together_map, summary_stats = mine_association_rules()

    config.MODELS_DIR.mkdir(parents=True, exist_ok=True)

    rules_payload = {
        "summary": summary_stats,
        "rules": rules_list
    }

    with open(ASSOCIATION_RULES_PATH, "w", encoding="utf-8") as f:
        json.dump(rules_payload, f, indent=2, ensure_ascii=False)
    print(f"-> Đã lưu luật kết hợp: {ASSOCIATION_RULES_PATH}")

    with open(BOUGHT_TOGETHER_PATH, "w", encoding="utf-8") as f:
        json.dump(bought_together_map, f, indent=2, ensure_ascii=False)
    print(f"-> Đã lưu danh sách mua kèm: {BOUGHT_TOGETHER_PATH}")


if __name__ == "__main__":
    build_and_save_artifacts()

