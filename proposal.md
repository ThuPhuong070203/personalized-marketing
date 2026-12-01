# Personalized Marketing – Mô tả chi tiết dự án

Đồ án Big Data: **phân cụm khách hàng**, **gợi ý sản phẩm cá nhân hóa** và **khai phá luật kết hợp giỏ hàng (Market Basket Analysis)** trên bộ dữ liệu **H&M Personalized Fashion Recommendations** (~31,8 triệu giao dịch thời trang trong 2 năm).

> Hướng dẫn cài đặt và khởi động nhanh hệ thống: xem [README.md](README.md).

---

## 1. Giới thiệu

### 1.1. Bài toán

Một hãng thời trang bán lẻ có hơn một triệu khách hàng và hơn một trăm nghìn mẫu mã sản phẩm thay đổi liên tục theo mùa. Việc gửi cùng một chương trình khuyến mãi đại trà cho mọi khách hàng vừa gây tốn kém ngân sách vừa làm giảm trải nghiệm người dùng: khách mua thường xuyên không cần voucher giảm giá nhỏ, trong khi khách sắp bỏ đi lại cần một lý do hấp dẫn để quay trở lại. Đồng thời, danh mục thời trang khổng lồ khiến khách hàng bị "ngợp thông tin", khó tìm thấy món đồ hợp gu của mình.

Marketing cá nhân hóa (Personalized Marketing) giải quyết bài toán này bằng cách trả lời ba câu hỏi cốt lõi:

1. **Khách hàng này thuộc nhóm hành vi nào?** $\rightarrow$ Chọn đúng thông điệp và chiến dịch tiếp thị (RFM + K-Means).
2. **Khách hàng này nên được gợi ý sản phẩm gì và tại sao?** $\rightarrow$ Tăng tỷ lệ chuyển đổi với gợi ý cá nhân hóa và lý do minh bạch (6 mô hình + XAI).
3. **Trong phiên mua sắm hiện tại, những món đồ nào thường được mua cùng nhau?** $\rightarrow$ Bán chéo (cross-selling) và tối ưu hóa giỏ hàng theo thời gian thực (FP-Growth).

### 1.2. Mục tiêu

- **Xây dựng pipeline xử lý dữ liệu lớn** (hàng chục triệu dòng) chạy mượt mà trên máy tính cá nhân, khai thác định dạng cột (Parquet) và xử lý lười (lazy evaluation) với Polars.
- **Phân cụm khách hàng** thành các nhóm hành vi có ý nghĩa kinh doanh dựa trên mô hình RFM, kèm chân dung và gợi ý chiến dịch cho từng nhóm.
- **Xây dựng và so sánh 6 mô hình gợi ý sản phẩm**, từ baseline (bán chạy) đến nâng cao (Item-CF, ALS, Content-Based, Hybrid), đánh giá định lượng bằng các chỉ số xếp hạng chuẩn (Precision@K, Recall@K, MAP@K, NDCG@K, Coverage@K) trên tập dữ liệu tương lai.
- **Cơ chế giải thích gợi ý (Explainable AI):** Cung cấp lý do cụ thể cho từng món được gợi ý (*"Vì bạn đã mua món A"*, *"Cùng phong cách với món B"*, *"Thường mua cùng món C"*...).
- **Khai phá luật kết hợp (FP-Growth):** Khai phá các tập mục phổ biến và luật kết hợp từ hàng triệu giỏ hàng, phục vụ tính năng *"Thường được mua cùng"* và tối ưu bán kèm.
- **Giỏ hàng Demo thời gian thực (Session-based Recommender):** Mô phỏng thêm/bớt sản phẩm trong giỏ và cập nhật danh sách gợi ý tức thì.
- **Lời khuyên marketing cho từng khách hàng:** Từ nhóm RFM và chỉ số R, F của chính khách đó, hệ thống đưa ra mục tiêu, hành động nên làm, kênh liên lạc và ưu đãi phù hợp ngay trên trang hồ sơ khách.
- **Xây dựng ứng dụng Web Demo trực quan** (FastAPI + React Vite) theo phong cách hiện đại Dark Obsidian, phục vụ demo và kiểm chứng kết quả thực tế.

---

## 2. Dữ liệu

### 2.1. Nguồn và quy mô

Bộ dữ liệu do H&M Group công bố trong cuộc thi [H&M Personalized Fashion Recommendations](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations) trên Kaggle (2022).

| Thông tin | Giá trị |
|---|---|
| Khoảng thời gian | 20/09/2018 – 22/09/2020 (~2 năm) |
| Số giao dịch | 31.788.324 |
| Số khách hàng | 1.371.980 |
| Số sản phẩm | 105.542 |
| Ảnh sản phẩm | ~105 nghìn ảnh thật (mỗi sản phẩm một ảnh) |
| Dung lượng | ~34,6 GB (3 file CSV ~4 GB, còn lại là ảnh) |

### 2.2. Ba bảng dữ liệu

| Bảng | Nội dung chính |
|---|---|
| `transactions_train.csv` | Mỗi dòng là một món hàng được mua: ngày mua (`t_dat`), mã khách (`customer_id`), mã sản phẩm (`article_id`), giá (`price`), kênh bán (`sales_channel_id`: online / cửa hàng) |
| `articles.csv` | Thông tin sản phẩm: tên, loại sản phẩm, nhóm sản phẩm, màu, phòng ban, mô tả chi tiết (`detail_desc`)... |
| `customers.csv` | Thông tin khách: tuổi, trạng thái thành viên câu lạc bộ, tần suất nhận tin thời trang... |

### 2.3. Đặc điểm cần lưu ý

- **Không có mã hóa đơn.** Hệ thống coi tất cả món một khách mua trong **cùng một ngày** là **một đơn hàng** (basket/invoice).
- **Giá đã được H&M chuẩn hóa** (các số thập phân nhỏ như 0,05), không phải tiền tệ thực tế. Chỉ số Monetary vì vậy có ý nghĩa **so sánh tương đối giữa các khách**, không phải doanh thu tiền mặt.
- **Mã khách là chuỗi mã hóa 64 ký tự.** Hệ thống chuyển đổi sang số nguyên ngắn để tối ưu bộ nhớ RAM, tốc độ tra cứu và hiển thị web.
- **Không có giao dịch hủy hay trả hàng**, nên không cần bước lọc đơn âm như các bộ dữ liệu bán lẻ khác.

---

## 3. Kiến trúc hệ thống

```mermaid
flowchart TD
    subgraph DataPipeline ["1. Pipeline dữ liệu lớn"]
        A[("Kaggle CSV ~4 GB")] --> B["download_hm.py"]
        B --> C["process.py<br/>CSV → Parquet, làm sạch,<br/>chia Train/Test, tính RFM"]
        C --> D["fetch_images.py<br/>Ảnh top 15.000 sản phẩm<br/>(14.978 ảnh, 84,3% lượt mua)"]
    end

    subgraph Modeling ["2. Huấn luyện & khai phá"]
        C --> E1["Clustering<br/>RFM + K-Means K=4 + PCA 2D"]
        C --> E2["Recommenders<br/>Popularity, Item-CF, ALS,<br/>Content-Based, Hybrid"]
        C --> E3["Association Mining<br/>FP-Growth, Support, Confidence, Lift"]
        E1 --> M1[("clustering.pkl<br/>customer_clusters.parquet")]
        E2 --> M2[("recommenders.pkl<br/>popularity_global.json")]
        E3 --> M3[("association_rules.json<br/>frequently_bought_together.json")]
    end

    subgraph Serving ["3. Tầng phục vụ (Backend & Frontend)"]
        D --> F["FastAPI Backend – cổng 8000<br/>• Tra cứu hồ sơ & lịch sử mua<br/>• Giải thích gợi ý (XAI)<br/>• Gợi ý theo giỏ hàng"]
        M1 --> F
        M2 --> F
        M3 --> F
        F <--> G["React Vite Frontend – cổng 5173<br/>• Phân cụm & biểu đồ PCA 2D<br/>• Hồ sơ khách & lời khuyên marketing<br/>• Gợi ý cá nhân & so sánh mô hình<br/>• Giỏ hàng demo<br/>• Tra cứu luật FP-Growth"]
    end
```

Các script Python chạy **một lần** để chuẩn bị dữ liệu và huấn luyện, toàn bộ kết quả được lưu thành artifacts dạng Parquet, pickle và JSON. Backend nạp các file này một lần khi khởi động để phục vụ các truy vấn tức thời, không phải quét lại hàng chục triệu dòng dữ liệu.

| Thành phần | Công nghệ | Vai trò trong hệ thống |
|---|---|---|
| Xử lý dữ liệu lớn | Polars (lazy evaluation, streaming), Apache Parquet | Đọc và xử lý 31,8 triệu dòng không tràn RAM, làm sạch, chia tập, tính RFM |
| Mô hình học máy | scikit-learn, SciPy, implicit, mlxtend | K-Means, PCA, TF-IDF, Item-CF (scikit-learn, SciPy); ALS (implicit); FP-Growth & Association Rules (mlxtend) |
| Backend API | FastAPI, Pydantic, Uvicorn | REST API tốc độ cao, tính toán gợi ý giỏ hàng, phục vụ ảnh tĩnh |
| Giao diện Web | React 18, Vite, Lucide Icons, Recharts | Giao diện hiện đại Dark Obsidian, trực quan hóa biểu đồ, tương tác giỏ hàng thời gian thực |
| Triển khai | Docker Compose, Nginx, Batch Script | Khởi động tự động bằng một thao tác |

**Đo thực tế trên laptop RAM 16 GB:**

| Thao tác | pandas + CSV | Polars + Parquet | Hiệu năng cải thiện |
|---|---|---|---|
| Dung lượng file giao dịch | 3.488 MB | 472 MB | Nhỏ hơn **~7,4 lần** |
| Đọc 3 cột, 5 triệu dòng đầu | 5,63 giây | 0,36 giây | Nhanh hơn **~16 lần** |
| Đếm lượt mua 104.547 sản phẩm trên toàn bộ 31,8 triệu dòng | – | 1,02 giây | Xử lý tức thì |
| Toàn bộ `process.py` (làm sạch, chia tập, RFM, ma trận tương tác) | – | ~59 giây | Hoàn tất trong 1 phút |

---

## 4. Quy trình xử lý dữ liệu

### 4.1. Làm sạch dữ liệu (`process.py`)

| Bước | Thao tác | Số dòng còn lại | Thay đổi |
|---|---|---|---|
| – | Dữ liệu ban đầu (đã chuyển CSV $\rightarrow$ Parquet, ép kiểu ngày, `article_id` dạng chuỗi 10 ký tự) | 31.788.324 | – |
| 1 | Chỉ giữ dữ liệu từ `DATA_START_DATE` (1 năm gần nhất: 23/09/2019 – 22/09/2020) | 14.898.423 | Bỏ 16.889.901 |
| 2 | Bỏ dòng thiếu mã khách / mã sản phẩm hoặc giá $\le$ 0 | 14.898.423 | Bỏ 0 (dữ liệu sạch) |
| 3 | **Gộp dòng trùng thành số lượng**: Mua nhiều món giống nhau trong ngày tạo ra nhiều dòng trùng. Được gộp lại với `quantity` = số dòng | 13.533.677 | Gộp 1.364.746 dòng |
| 4 | Ghép thông tin sản phẩm từ `articles.csv`, bỏ giao dịch của sản phẩm không có mô tả | 13.533.677 | Bỏ 0 |
| 5 | Đổi mã khách (chuỗi hash 64 ký tự) sang số nguyên ngắn liên tục | 13.533.677 | 994.320 khách, 70.906 sản phẩm |

Sau làm sạch còn **13.533.677 dòng** (chiếm 90,8% dữ liệu của 1 năm gần nhất). Việc chọn 1 năm gần nhất giúp phản ánh sát xu hướng thời trang hiện tại, bao trọn đủ 4 mùa và vừa vặn với bộ nhớ RAM máy tính cá nhân.

### 4.2. Chuẩn bị dữ liệu cho mô hình

**Chia train/test theo thời gian:** **28 ngày cuối** làm tập test, phần trước làm tập train.

| Tập | Khoảng thời gian | Số dòng | Số khách hàng |
|---|---|---|---|
| Train | 23/09/2019 – 25/08/2020 | 12.581.712 | 962.288 |
| Test | 26/08/2020 – 22/09/2020 | 951.965 | 233.174 |

Cách chia theo trục thời gian phản ánh chính xác bài toán thực tế: dùng lịch sử để đoán tương lai, loại bỏ nguy cơ rò rỉ dữ liệu (data leakage) vốn thường xảy ra khi chia ngẫu nhiên.

**Tính RFM trên tập train:**

| Chỉ số | Ý nghĩa | Nhỏ nhất | Trung vị | Trung bình | Lớn nhất |
|---|---|---|---|---|---|
| **Recency** | Số ngày kể từ lần mua cuối | 1 | 73 | 108,4 | 338 |
| **Frequency** | Số đơn hàng (số ngày có mua) | 1 | 2 | 4,2 | 200 |
| **Monetary** | Tổng giá trị đã chi (chuẩn hóa) | 0,0008 | 0,195 | 0,401 | 29,44 |

Tính trên **962.288 khách**. Cả 3 chỉ số đều bị lệch phải (right-skewed), đặc biệt là Frequency và Monetary. Do đó, cần biến đổi `log1p` trước khi đưa vào phân cụm K-Means.

**Ma trận tương tác khách $\times$ sản phẩm:** Giới hạn khách có $\ge$ 2 đơn hàng và sản phẩm có $\ge$ 20 lượt mua, chọn **10.000 sản phẩm phổ biến nhất** và **50.000 khách hàng**:
- Số cặp tương tác (khách, sản phẩm): **659.400** (49.618 khách × 10.000 sản phẩm)
- Độ thưa (sparsity): **99,87%** (trung bình một khách mua ~13 trong số 10.000 món)
- Top 10.000 sản phẩm (~14% danh mục) chiếm tới **74,3% tổng lượt mua** toàn hệ thống.

**Tập kiểm định (`test_truth`):** Lấy mẫu ngẫu nhiên 10.000 khách có trong ma trận và có mua trong 28 ngày test $\rightarrow$ **41.738 cặp** (khách, sản phẩm) thực sự phát sinh để đánh giá chất lượng gợi ý.

---

## 5. Phương pháp

### 5.1. Phân cụm khách hàng (RFM + K-Means)

- Biến đổi `log1p` trên các đặc trưng RFM và chuẩn hóa `StandardScaler`.
- Thử nghiệm $K = 2 \dots 10$, đánh giá qua Inertia (Elbow Method) và Silhouette Score $\rightarrow$ Chọn **$K = 4$**.
- Giảm chiều PCA về 2D phục vụ trực quan hóa phân bố cụm trên Web.

Kết quả 4 cụm khách hàng:

| Nhóm | Quy mô | Tỷ lệ | Recency TB | Frequency TB | Monetary TB | Chiến dịch gợi ý |
|---|---|---|---|---|---|---|
| **Khách có nguy cơ rời bỏ** | 470.143 | 48,9% | 174,7 ngày | 1,5 đơn | 0,1 | Win-back campaign, gửi voucher ưu đãi sâu để kéo khách quay lại |
| **Khách trung thành** | 234.239 | 24,3% | 73,2 ngày | 5,6 đơn | 0,5 | Chương trình tích điểm thành viên, ưu đãi mua lặp lại |
| **Khách mới** | 150.105 | 15,6% | 17,0 ngày | 3,3 đơn | 0,2 | Ưu đãi chào mừng cho đơn hàng thứ hai, giới thiệu danh mục hot |
| **Khách VIP** | 107.801 | 11,2% | 22,9 ngày | 14,3 đơn | 1,6 | Đặc quyền VIP, quyền tiếp cận sớm bộ sưu tập mới (Early Access) |

### 5.2. Sáu mô hình gợi ý sản phẩm

| # | Mô hình | Nguyên lý hoạt động |
|---|---|---|
| 1 | **Popularity** | Gợi ý top sản phẩm có tổng lượt mua cao nhất trong ma trận tương tác. Dùng làm baseline và fallback cho khách mới (cold-start) hoặc khách nằm ngoài mẫu 50.000 khách huấn luyện. |
| 2 | **Cluster Popularity** | Gợi ý sản phẩm bán chạy nhất trong chính phân khúc RFM của khách hàng. |
| 3 | **Item-CF** | Lọc cộng tác theo sản phẩm: tính ma trận tương đồng Cosine Similarity giữa các vector hành vi mua sản phẩm ($10.000 \times 10.000$). |
| 4 | **ALS** | Phân rã ma trận ẩn với Alternating Least Squares (implicit feedback), confidence $c_{ui} = 1 + 40 \times \log(1 + r_{ui})$. |
| 5 | **Content-Based** | Khai phá nội dung: TF-IDF vectorizer trên tên, nhóm, màu và mô tả chi tiết sản phẩm + Cosine Similarity với vector hồ sơ khách hàng. |
| 6 | **Hybrid Recommender** | Lấy 40 ứng viên tốt nhất từ mỗi mô hình ALS, Content-Based, Cluster-Pop; điểm của từng mô hình được chia cho điểm lớn nhất (đưa về [0, 1]) rồi kết hợp tuyến tính: $\text{Score} = 0.5 \times \text{ALS} + 0.2 \times \text{Content} + 0.3 \times \text{Cluster-Pop}$. |

### 5.3. Khai phá luật kết hợp (FP-Growth) & "Thường được mua cùng"

Nhằm phục vụ bài toán phân tích giỏ hàng (Market Basket Analysis), hệ thống triển khai thuật toán **FP-Growth** (Frequent Pattern Growth) thông qua thư viện `mlxtend`:

1. **Trích xuất giao dịch (Basket Extraction):** Nhóm các sản phẩm được cùng một khách hàng mua trong cùng một ngày (`invoice`). Thu thập hơn 200.000 giỏ hàng có từ 2 sản phẩm trở lên.
2. **Khai phá tập phổ biến & sinh luật:**
   - Ngưỡng hỗ trợ tối thiểu (Minimum Support): $s \ge 0,0005$
   - Ngưỡng độ tăng tối thiểu (Minimum Lift): $\text{Lift} \ge 1,8$
   - Ngưỡng độ tin cậy tối thiểu (Minimum Confidence): $c \ge 0,12$
3. **Ý nghĩa các chỉ số:**
   - **Support ($A \rightarrow B$):** Tỷ lệ phần trăm giỏ hàng chứa cả $A$ và $B$.
   - **Confidence ($A \rightarrow B$):** Xác suất khách mua thêm $B$ khi đã chọn $A$: $P(B|A) = \frac{\text{Support}(A \cup B)}{\text{Support}(A)}$.
   - **Lift ($A \rightarrow B$):** Mức độ tăng khả năng mua $B$ khi có $A$ so với xác suất mua $B$ ngẫu nhiên: $\text{Lift} = \frac{P(B|A)}{P(B)}$. Nếu $\text{Lift} > 1$, việc mua $A$ kích thích mạnh việc mua $B$.
4. **Kết quả:** Khai phá được **247 luật kết hợp đạt chuẩn**. Điển hình là các bộ trang phục đi liền nhau: áo bikini đi kèm quần bơi cùng bộ (Lift lên tới 1.310,0 lần, Confidence 84,5%), quần công sở đi kèm blazer, và mua cùng một mẫu nhiều màu.

### 5.4. Cơ chế giải thích gợi ý (Explainable AI - XAI)

Để loại bỏ cảm giác "hộp đen" khi gợi ý sản phẩm cho người dùng, hệ thống xây dựng bộ máy sinh lời giải thích đa tầng:

```
[Món gợi ý B]
      │
      ├─► Có luật kết hợp A → B với món A khách đã mua?
      │     └─► "Thường mua cùng với 'Món A' (Luật kết hợp, Lift Xx)"
      │
      ├─► Món A trong lịch sử có Cosine Sim (Item-CF) cao nhất với B? (Sim ≥ 0.03)
      │     └─► "Vì bạn đã mua 'Món A'"
      │
      ├─► Món A có phong cách TF-IDF (Content) tương đồng nhất với B? (Sim ≥ 0.08)
      │     └─► "Cùng phong cách thời trang với 'Món A' đã mua"
      │
      ├─► Thuộc top bán chạy trong phân khúc của khách?
      │     └─► "Được yêu thích nhất bởi nhóm khách [Tên cụm]"
      │
      └─► Fallback toàn hệ thống
            └─► "Sản phẩm xu hướng bán chạy hàng đầu toàn hệ thống"
```

### 5.5. Gợi ý theo phiên & Giỏ hàng thời gian thực (Session-Based Recommender)

Khi khách hàng duyệt web và thêm/bớt sản phẩm trong giỏ hàng, hệ thống không bắt buộc phải chờ đến phiên đăng nhập sau mới cập nhật sở thích. Endpoint `POST /recommend/cart` tính toán gợi ý thời gian thực dựa trên trạng thái giỏ hàng hiện tại $C = \{c_1, c_2, \dots, c_m\}$:

$$\text{Score}(j) = 1.5 \times \text{Score}_{\text{Item-CF}}(j | C) + 0.8 \times \text{Score}_{\text{Content}}(j | C) + \text{Boost}_{\text{FP-Growth}}(j | C)$$

Trong đó:
- $\text{Score}_{\text{Item-CF}}(j | C) = \frac{1}{|C|} \sum_{c \in C} \mathbf{S}_{\text{Item}}[c, j]$
- $\text{Score}_{\text{Content}}(j | C) = \vec{v}_{\text{tfidf}}(j) \cdot \left(\frac{1}{|C|} \sum_{c \in C} \vec{v}_{\text{tfidf}}(c)\right)$
- $\text{Boost}_{\text{FP-Growth}}(j | C) = \sum_{c \rightarrow j} \left(\text{Conf}(c \rightarrow j) + \min\left(0.5, \frac{\text{Lift}(c \rightarrow j)}{50}\right)\right)$ với mọi luật $c \rightarrow j$ có $c$ nằm trong giỏ.
- Chỉ cộng điểm Content khi độ tương đồng > 0,05; điểm cuối cùng được chia cho điểm lớn nhất để hiển thị % phù hợp. Nếu không đủ K món, bổ sung bằng Popularity.
- Tự động loại trừ tất cả các sản phẩm đã nằm trong giỏ hàng ($j \notin C$).

### 5.6. Lời khuyên marketing cho từng khách hàng

Phân cụm cho biết khách thuộc nhóm nào, nhưng người làm marketing cần biết **nên làm gì tiếp theo với khách đó**. Trên trang hồ sơ khách hàng, hệ thống hiển thị ô *"Lời khuyên marketing cho khách này"*, sinh theo quy tắc nghiệp vụ (rule-based) qua 2 tầng:

**Tầng 1 – Kịch bản theo nhóm RFM.** Mỗi nhóm có một kịch bản gồm mục tiêu, hành động, kênh liên lạc và ưu đãi:

| Nhóm | Mục tiêu | Hành động chính | Kênh | Ưu đãi gợi ý |
|---|---|---|---|---|
| **Khách VIP** | Giữ chân, tăng gắn bó | Thành viên hạng cao, mua sớm bộ sưu tập mới, gợi ý sản phẩm cao cấp (up-sell) | Email cá nhân hóa, thông báo app | Quà tri ân, điểm thưởng nhân đôi (tránh mã giảm giá đại trà) |
| **Khách trung thành** | Tăng giá trị đơn, đưa lên VIP | Gợi ý mua kèm từ luật FP-Growth (cross-sell), ưu đãi theo ngưỡng đơn | Email hàng tuần, thông báo app | Tích điểm, giảm giá khi đạt ngưỡng |
| **Khách mới** | Khuyến khích mua lần 2 | Email chào mừng, giới thiệu hàng bán chạy trong nhóm (Cluster Popularity) | Email, SMS nhắc mã sắp hết hạn | Giảm 10–15% cho đơn thứ 2, hạn 7–14 ngày |
| **Khách có nguy cơ rời bỏ** | Kéo khách quay lại | Chiến dịch "Chúng tôi nhớ bạn", giới thiệu hàng mới cùng loại món đã mua, khảo sát lý do | Email win-back, quảng cáo nhắm lại | Mã giảm giá 15–20%, có hạn dùng |

**Tầng 2 – Nhận xét riêng theo RFM của khách**, so với trung vị toàn bộ khách (Recency = 73 ngày, Frequency = 2 đơn):

| Điều kiện | Nhận xét hiển thị |
|---|---|
| Recency $\le$ 14 ngày | Vừa mua gần đây – thời điểm tốt để gợi ý sản phẩm mua kèm |
| Recency > 146 ngày (gấp đôi trung vị) | Đã lâu chưa quay lại – nên ưu tiên liên hệ sớm |
| 73 < Recency $\le$ 146 ngày | Lâu hơn mức mua thông thường |
| Frequency $\ge$ 10 đơn | Khách rất trung thành – đáng đầu tư chăm sóc riêng |
| Frequency = 1 đơn | Chưa đủ lịch sử – gợi ý nên dựa vào sản phẩm phổ biến |

Nhờ tầng 2, hai khách cùng nhóm vẫn nhận lời khuyên khác nhau. Ví dụ: một khách "Nguy cơ rời bỏ" đã 300 ngày chưa mua sẽ được đánh dấu cần liên hệ gấp, còn khách cùng nhóm mới vắng 80 ngày thì không. Thành phần này nằm ở `frontend/src/components/CustomerAdvice.jsx`, dùng trực tiếp dữ liệu hồ sơ khách từ API `/customers/{customer_id}`.

---

## 6. Kết quả thực nghiệm

### 6.1. Phân cụm khách hàng

| Chỉ số | Giá trị | Ý nghĩa |
|---|---|---|
| **Silhouette Score** | **0,4106** | Thang đo [-1, 1]. Mức ~0,41 cho thấy các cụm có độ tách biệt khá tốt |
| **Davies-Bouldin Index** | **1,0168** | Thang đo càng nhỏ càng tốt. Mức ~1,01 chứng minh các cụm tương đối gọn |
| **Calinski-Harabasz Index** | **784.288,89** | Đo tỷ lệ khác biệt giữa các cụm so với nội bộ cụm (giá trị rất cao do tập mẫu lớn) |

### 6.2. So sánh 6 mô hình gợi ý sản phẩm (Top 10 trên tập Test)

Đánh giá trên 10.000 khách hàng lấy mẫu ngẫu nhiên (tổng cộng 41.738 cặp giao dịch thực tế trong 28 ngày test):

| Mô hình | Precision@10 | Recall@10 | MAP@10 | NDCG@10 | Coverage@10 |
|---|---|---|---|---|---|
| Popularity | 0,40% | 1,05% | 0,34% | 0,72% | 0,10% |
| Cluster Popularity | 0,41% | 1,01% | 0,34% | 0,72% | 0,14% |
| Item-CF | 0,47% | 1,66% | 0,74% | 1,20% | **99,93%** |
| ALS | 0,58% | 1,83% | 0,82% | 1,39% | 30,71% |
| Content-Based | 0,31% | 1,08% | 0,51% | 0,80% | 88,51% |
| **Hybrid (Đề xuất)** | **0,64%** | **1,98%** | **0,86%** | **1,48%** | 49,13% |

*In đậm: Kết quả cao nhất ở từng cột.*

**Nhận xét:**
- **Popularity & Cluster Popularity** có độ bao phủ danh mục rất hẹp (Coverage chỉ ~0,10% – 0,14%), gần như khách nào cũng nhận danh sách giống nhau. Cluster Popularity gần như bằng Popularity (NDCG@10 cùng 0,72%) vì cụm RFM mô tả *mức độ* mua sắm chứ không mô tả *gu* thời trang.
- **ALS** là mô hình đơn lẻ chính xác nhất (Precision@10 0,58%, Recall@10 1,83%) nhờ học biểu diễn ẩn của khách hàng và sản phẩm, nhưng chỉ bao phủ 30,7% danh mục.
- **Item-CF** có độ bao phủ danh mục gần như tuyệt đối (**99,93%**), giúp giới thiệu được các sản phẩm ngách trong phần "đuôi dài".
- **Hybrid** tốt nhất ở **cả bốn độ đo chính xác** (Precision@10 0,64%, Recall@10 1,98%, MAP@10 0,86%, NDCG@10 1,48%), cao hơn baseline Popularity khoảng 1,6–2,5 lần, đồng thời bao phủ **49,13%** danh mục (gấp khoảng 1,6 lần ALS).
- Giá trị tuyệt đối thấp là đặc trưng của bài toán: mỗi khách chỉ mua trung bình khoảng 4 món trong 28 ngày, trong khi phải chọn 10 món từ 10.000 ứng viên (xác suất trúng ngẫu nhiên ~0,04%).

### 6.3. Kết quả khai phá luật kết hợp (FP-Growth)

Thuật toán khai phá được **247 luật kết hợp** từ 200.000 giỏ hàng:
- **Độ tăng (Lift) cao nhất:** **1.310,0x**
- **Độ tăng (Lift) trung bình:** **418,3x**
- **Độ tin cậy (Confidence) trung bình:** **53,6%**
- **Số sản phẩm có luật liên kết:** **223 sản phẩm**
- Khoảng ba phần tư số luật (187/247) bắt đầu từ áo bikini hoặc quần bơi.

Một số luật tiêu biểu khai phá được:

| Sản phẩm A (Antecedent) | Sản phẩm B (Consequent) | Phân loại | Support | Confidence | Lift | Ý nghĩa kinh doanh |
|---|---|---|---|---|---|---|
| *tropic like its hot top* | *tropic like its hot brief* | Bikini top $\rightarrow$ Swimwear bottom | 0,055% | **84,5%** | **1.310,0x** | Bộ đồ bơi đồng bộ (lift cao nhất) |
| *timeless high apex tri top* | *timeless tanga* | Bikini top $\rightarrow$ Swimwear bottom | 0,069% | **92,0%** | **1.243,2x** | Bộ đồ bơi cơ bản |
| *push it push bra* | *timeless cheeky brief* | Bikini top $\rightarrow$ Swimwear bottom | 0,059% | **81,9%** | **1.205,1x** | Bộ đồ bơi phối |
| *simple as that triangle top* | *simple as that cheeky tanga* | Bikini top $\rightarrow$ Swimwear bottom | **0,243%** | 71,6% | 236,6x | Luật có support cao nhất |
| *hayes slim trouser* | *mariette blazer* | Trousers $\rightarrow$ Blazer | 0,096% | 57,4% | 310,0x | Bộ đồ công sở |
| *tilda tank* | *tilda tank* (màu khác) | Vest top $\rightarrow$ Vest top | 0,128% | 36,2% | 49,0x | Mua cùng một mẫu nhiều màu |

---

## 7. Hạn chế

- Dữ liệu giá đã được chuẩn hóa bởi H&M, do đó Monetary phản ánh mức chi tiêu tương đối, không phải doanh thu tiền tệ tuyệt đối.
- Thiếu mã hóa đơn giao dịch chính thức; việc gom đơn theo cặp `(khách, ngày)` có thể gộp nhiều lần thanh toán trong cùng một ngày thành một đơn.
- Giới hạn mô hình gợi ý ở 10.000 sản phẩm phổ biến và 50.000 khách để đảm bảo chạy mượt trên laptop cá nhân (16 GB RAM); khách ngoài mẫu nhận gợi ý theo Popularity (giao diện có thông báo rõ).
- Trọng số Hybrid (0,5 / 0,2 / 0,3) được đặt thủ công và chỉ đánh giá trên một lần chia dữ liệu theo thời gian.
- Chỉ lưu ảnh cho top 15.000 sản phẩm bán chạy nhất (14.978 ảnh, chiếm 84,3% tổng lượt mua và toàn bộ 10.000 sản phẩm mà mô hình gợi ý); các sản phẩm còn lại dùng ảnh placeholder.
- Biến đổi `log1p` áp dụng cho cả 3 chỉ số RFM, trong khi Recency vốn có phân bố tương đối đồng đều.

---

## 8. Hướng phát triển & Tiến độ hoàn thành

Bảng theo dõi tiến độ các hạng mục phát triển của đồ án:

| # | Tính năng | Trạng thái | Chi tiết triển khai |
|---|---|---|---|
| 1 | **Giải thích gợi ý (XAI)** | **Đã hoàn thành** | Tích hợp bộ máy giải thích đa tầng trong `backend/app/services.py` và hiển thị trên từng thẻ `ProductCard.jsx` với các lý do tường minh (*"Vì bạn đã mua món A"*, *"Cùng phong cách thời trang với món B"*, *"Thường mua cùng món C"*...). |
| 2 | **Luật kết hợp (FP-Growth)** | **Đã hoàn thành** | Xây dựng module `backend/algorithms/association.py` khai phá 247 luật kết hợp bằng thuật toán FP-Growth (`mlxtend`), cung cấp 2 API endpoints (`/association-rules`, `/products/{stockcode}/bought-together`), trang tra cứu riêng `AssociationRules.jsx` và popup `BoughtTogetherModal.jsx`. |
| 3 | **Giỏ hàng Demo thời gian thực** | **Đã hoàn thành** | Xây dựng trang `CartDemo.jsx` kết nối endpoint `POST /recommend/cart`, tự động cập nhật danh sách gợi ý theo từng thao tác thêm/bớt sản phẩm trong giỏ hàng (kết hợp Item-CF session vector + TF-IDF + FP-Growth boost). |
| 4 | **Chân dung & chiến dịch tự động** | **Hoàn thành một phần** | **Đã làm:** lời khuyên marketing theo quy tắc nghiệp vụ cho từng khách trên trang hồ sơ (`CustomerAdvice.jsx`, mục 5.6). **Chưa làm:** dùng mô hình ngôn ngữ lớn (LLM) để tự sinh mô tả chân dung chi tiết và soạn nội dung email marketing. |
| 5 | **Gợi ý theo từng phân khúc** | *Chưa thực hiện* | Huấn luyện và tinh chỉnh bộ trọng số Hybrid riêng cho từng cụm RFM (ví dụ: nhóm VIP ưu tiên độ tương đồng sản phẩm cao cấp, nhóm Mới ưu tiên sản phẩm thịnh hành). |
| 6 | **Hoàn thiện giao diện (UI/UX)** | **Đã hoàn thành** | Nâng cấp toàn diện giao diện Dark Obsidian cao cấp, bổ sung thanh độ phù hợp %, nút thêm nhanh giỏ hàng, huy hiệu đếm giỏ hàng trên Navbar, hiệu ứng chuyển động; ô lời khuyên marketing trên trang hồ sơ khách. |

Các hướng mở rộng dài hạn: Phân cụm kết hợp thông tin nhân khẩu học (độ tuổi, câu lạc bộ thành viên, kênh mua), dự đoán nguy cơ rời bỏ (Customer Churn Prediction), ứng dụng mô hình nhúng hình ảnh CLIP trên bộ ảnh thật của H&M và mở rộng quy mô pipeline lên cụm máy tính phân tán với PySpark.
