# Personalized Marketing – Phân cụm khách hàng, Gợi ý sản phẩm & Khai phá giỏ hàng

Hệ thống Web Demo hoàn chỉnh cho bài toán **Personalized Marketing** trên bộ dữ liệu lớn **H&M Personalized Fashion Recommendations** (~31,8 triệu giao dịch thời trang trong 2 năm):
- **Phân cụm khách hàng:** RFM + K-Means (K=4), trực quan hóa PCA 2D và gợi ý chiến dịch tương ứng từng phân khúc.
- **Gợi ý sản phẩm cá nhân hóa:** 6 thuật toán đối sánh (Popularity, Cluster-Pop, Item-CF, ALS, Content-Based, Hybrid Recommender).
- **Cơ chế giải thích gợi ý (Explainable AI):** Mỗi sản phẩm gợi ý đều kèm lý do tường minh (*"Vì bạn đã mua món A"*, *"Cùng phong cách thời trang với món B"*, *"Thường mua cùng món C"*...).
- **Khai phá luật kết hợp (FP-Growth):** Khám phá 261 luật kết hợp liên kết sản phẩm (Market Basket Analysis) với chỉ số Support, Confidence, Lift cao; mục *"Thường được mua cùng"* (Frequently Bought Together).
- **Giỏ hàng Demo thời gian thực (Real-time Session Recommender):** Mô phỏng thêm/bớt sản phẩm trong giỏ, danh sách gợi ý cập nhật tức thì theo nội dung giỏ hàng.

📄 Chi tiết về bài toán, phương pháp toán học, kết quả thực nghiệm và kiến trúc: xem **[proposal.md](proposal.md)**.

---

## 1. Yêu cầu hệ thống

| Phần mềm / Tài khoản | Phiên bản | Ghi chú |
|---|---|---|
| Python | 3.10 trở lên | Khuyến nghị Python 3.11 hoặc 3.12 |
| Node.js | 18 trở lên | Kèm `npm` |
| Git | Bất kỳ | Để tải mã nguồn |
| Tài khoản Kaggle | – | Bắt buộc nếu muốn tải lại dữ liệu gốc từ đầu (miễn phí) |
| RAM | 16 GB (khuyến nghị) | Máy 8 GB vẫn chạy được nếu dùng tập dữ liệu 6 tháng gần nhất |
| Ổ đĩa trống | ≥ 10 GB | 3 file CSV ~4 GB + bản Parquet + dữ liệu sau xử lý |
| Docker | – | Tùy chọn, nếu muốn chạy bằng Docker Compose |

Dữ liệu H&M **không có sẵn trong repo Git** (file giao dịch ~3,5 GB). Bước 3 bên dưới hướng dẫn tải về. Thư viện ảnh sản phẩm đã có sẵn trong `data/images/`.

---

## 2. Cấu trúc thư mục

```
personalized-marketing/
├── config.py                    # Cấu hình tập trung: đường dẫn, hằng số, siêu tham số
├── requirements.txt             # Danh sách thư viện Python (polars, implicit, mlxtend...)
├── run_app.bat                  # Script khởi động tự động 1-click (Backend + Frontend)
├── docker-compose.yml
├── README.md                    # Hướng dẫn chạy và sử dụng hệ thống (file này)
├── proposal.md                  # Báo cáo đề xuất & tài liệu kỹ thuật chi tiết
├── data/
│   ├── raw/hm/                  # Dữ liệu gốc H&M (tải bằng download_hm.py)
│   ├── processed/               # Dữ liệu sạch, train/test, RFM, ma trận tương tác (Parquet)
│   └── images/                  # Ảnh thật 15.000 sản phẩm bán chạy nhất H&M
├── data_processing/
│   ├── download_hm.py           # Tải 3 file CSV từ Kaggle API
│   ├── process.py               # Làm sạch dữ liệu, chia train/test, tính RFM (Polars)
│   ├── fetch_images.py          # Gán đường dẫn ảnh vào products.csv
│   └── kaggle_export_images.py  # Script xuất ảnh trên Kaggle Notebook thành zip
├── backend/
│   ├── algorithms/
│   │   ├── clustering.py        # RFM, K-Means, Silhouette, PCA 2D
│   │   ├── recommender.py       # 6 mô hình gợi ý (Popularity, Cluster-Pop, Item-CF, ALS, Content, Hybrid)
│   │   ├── association.py       # Khai phá luật kết hợp FP-Growth & Thường được mua cùng
│   │   └── evaluate.py          # Đánh giá Precision@K, Recall@K, MAP@K, NDCG@K, Coverage@K
│   ├── app/
│   │   ├── main.py              # FastAPI endpoints RESTful
│   │   ├── schemas.py           # Pydantic schemas dữ liệu đầu vào/ra
│   │   └── services.py          # Service nạp artifacts, tra cứu O(1), sinh gợi ý & giải thích
│   ├── models/                  # Lưu trữ toàn bộ artifacts đã huấn luyện (pkl, parquet, json)
│   └── train.py                 # Pipeline huấn luyện toàn bộ phân cụm, gợi ý và luật kết hợp
└── frontend/                    # Giao diện người dùng React (Vite + Dark Obsidian UI)
    ├── src/
    │   ├── components/          # ProductCard, Navbar, BoughtTogetherModal, ClusterScatter...
    │   ├── pages/
    │   │   ├── Overview.jsx         # Dashboard tổng quan phân cụm RFM & PCA 2D
    │   │   ├── Customers.jsx        # Tra cứu hồ sơ khách hàng & lịch sử mua gần nhất
    │   │   ├── Recommend.jsx        # Thử nghiệm & so sánh 6 thuật toán gợi ý kèm lý do
    │   │   ├── CartDemo.jsx         # Giỏ hàng demo & gợi ý thời gian thực (Session-based)
    │   │   ├── AssociationRules.jsx # Khám phá luật kết hợp FP-Growth (Lift, Confidence)
    │   │   └── Metrics.jsx          # Bảng chỉ số đánh giá kỹ thuật toàn diện
    │   ├── api.js               # Client gọi API FastAPI
    │   └── index.css            # Design System (Obsidian Dark Mode, Glassmorphism)
    └── package.json
```

---

## 3. Khởi động nhanh hệ thống

Nếu máy đã có sẵn các file artifacts trong `backend/models/` và thư mục `data/`:

### 🚀 Cách 1: Khởi động 1-click (Windows)
Click đúp vào file **`run_app.bat`** tại thư mục gốc `personalized-marketing`.
File sẽ tự động mở 2 terminal chạy Backend và Frontend, đồng thời tự bật trình duyệt web tới **http://localhost:5173**.

---

### 💻 Cách 2: Khởi động thủ công (2 cửa sổ Terminal)

Mọi lệnh chạy tại thư mục `personalized-marketing`:

**Cửa sổ 1 – Khởi động Backend (FastAPI):**
```powershell
python -m uvicorn backend.app.main:app --reload --port 8000
```
*Chờ khoảng ~15–20 giây cho đến khi terminal in ra dòng `[API Service] Sẵn sàng phục vụ yêu cầu!`.*

**Cửa sổ 2 – Khởi động Frontend (React Vite):**
```powershell
cd frontend
npm run dev
```

* Mở trình duyệt: **http://localhost:5173**
* Tài liệu tương tác Swagger API: **http://localhost:8000/docs**

---

## 4. Quy trình tải dữ liệu và huấn luyện từ đầu

Nếu bạn clone repo mới tinh hoặc muốn huấn luyện lại toàn bộ mô hình:

### Bước 1 – Cài đặt thư viện
```powershell
python -m pip install -r requirements.txt
cd frontend
npm install
cd ..
```

### Bước 2 – Chuẩn bị tài khoản Kaggle (Làm 1 lần)
1. Đăng nhập [Kaggle](https://www.kaggle.com/), vào trang cuộc thi [H&M Recommendations](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations), mở tab **Rules** và bấm **I Understand and Accept**.
2. Lấy API key: Vào ảnh đại diện $\rightarrow$ **Settings** $\rightarrow$ **API Tokens** $\rightarrow$ **Create Legacy API Key** để tải file `kaggle.json`.
3. Đặt file vào `C:\Users\<tên-máy>\.kaggle\kaggle.json`:
   ```powershell
   mkdir $env:USERPROFILE\.kaggle
   Move-Item $env:USERPROFILE\Downloads\kaggle.json $env:USERPROFILE\.kaggle\ -Force
   ```

### Bước 3 – Chạy pipeline dữ liệu & mô hình
```powershell
# 3.1. Tải 3 file dữ liệu CSV từ Kaggle (~4 GB)
python data_processing/download_hm.py

# 3.2. Chuyển sang Parquet, làm sạch dữ liệu, chia train/test theo thời gian, tính RFM (~1 phút)
python data_processing/process.py

# 3.3. Gán đường dẫn ảnh sản phẩm vào products.csv (ảnh đã có sẵn trong data/images)
python data_processing/fetch_images.py --top-n 0

# 3.4. Huấn luyện phân cụm, 6 mô hình gợi ý, đánh giá và khai phá luật FP-Growth (~6 phút)
python backend/train.py
```

---

## 5. Các tính năng nổi bật trên Web Demo

| Trang | Đường dẫn | Chức năng chính |
|---|---|---|
| **Phân Cụm** | `/` | Trực quan hóa 4 nhóm khách hàng (VIP, Trung thành, Mới, Nguy cơ rời bỏ), tỷ lệ %, biểu đồ phân tán PCA 2D và top sản phẩm bán chạy theo từng cụm |
| **Khách Hàng** | `/customers` | Tra cứu hồ sơ khách hàng theo ID, xem chi tiết các chỉ số R-F-M, 10 giao dịch mua gần nhất, thêm nhanh sản phẩm vào giỏ hàng demo |
| **Gợi Ý Cá Nhân** | `/recommend` | Thử nghiệm 6 thuật toán gợi ý (Hybrid, ALS, Item-CF, Content, Cluster-Pop, Popularity), so sánh 2 mô hình song song (A/B), kèm **lý do gợi ý trực quan** (*"Vì bạn đã mua món A"*, *"Cùng phong cách thời trang với B"*...) |
| **Giỏ Hàng Demo** | `/cart` | **Session-based Recommender:** Thêm/bớt sản phẩm trong giỏ hàng, hệ thống tự động tính toán lại ma trận tương tác và cập nhật danh sách gợi ý thời gian thực kèm lý do đối sánh theo giỏ |
| **Luật Kết Hợp** | `/association-rules` | **Market Basket Analysis:** Tra cứu 261 luật kết hợp khai phá bằng thuật toán FP-Growth, lọc theo ngưỡng Support, Confidence, Lift (lên tới 1.372x), xem cặp phối đồ thời trang $A \rightarrow B$ |
| **Đánh Giá Mô Hình** | `/metrics` | Bảng so sánh chỉ số định lượng Precision@K, Recall@K, MAP@K, NDCG@K, Coverage@K giữa các mô hình trên tập test 28 ngày |

---

## 6. Danh mục RESTful API Endpoints

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/health` | Kiểm tra trạng thái hoạt động của hệ thống backend |
| `GET` | `/customers` | Lấy danh sách khách hàng (tìm kiếm theo ID, phân trang) |
| `GET` | `/customers/{customer_id}` | Lấy chi tiết hồ sơ RFM, cụm và 10 giao dịch gần nhất của khách |
| `GET` | `/clusters` | Lấy thông tin hồ sơ các cụm: tên, quy mô, RFM trung bình, chiến dịch |
| `GET` | `/clusters/{cluster_id}` | Chi tiết một cụm kèm top 10 sản phẩm bán chạy nhất cụm |
| `GET` | `/clusters/points` | Tọa độ PCA 2D (mẫu 2.000 khách) phục vụ vẽ biểu đồ phân tán |
| `GET` | `/recommend/{customer_id}` | Gợi ý sản phẩm cá nhân hóa theo thuật toán chỉ định kèm lý do giải thích |
| `POST` | `/recommend/cart` | **Gợi ý thời gian thực theo giỏ hàng (Session-based Recommender)** |
| `GET` | `/association-rules` | **Danh sách các luật kết hợp FP-Growth (lọc theo Support, Confidence, Lift)** |
| `GET` | `/products/{stockcode}/bought-together` | **Top sản phẩm thường được mua cùng món chỉ định (FP-Growth + Item-CF)** |
| `GET` | `/products/{stockcode}` | Lấy thông tin chi tiết và ảnh của một sản phẩm |
| `GET` | `/metrics` | Lấy toàn bộ chỉ số đánh giá phân cụm và các mô hình gợi ý |

---

## 7. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân | Hướng dẫn khắc phục |
|---|---|---|
| Web báo `Failed to fetch` | Backend FastAPI chưa chạy hoặc đang tải dữ liệu | Khởi động backend (`python -m uvicorn backend.app.main:app --port 8000`) và chờ thông báo sẵn sàng |
| Lỗi `ModuleNotFoundError: No module named 'mlxtend'` | Chưa cài gói khai phá luật kết hợp | Chạy lệnh `python -m pip install mlxtend` |
| Web hiển thị ảnh placeholder thay vì ảnh thật | Chưa chạy gán đường dẫn ảnh | Chạy lệnh `python data_processing/fetch_images.py --top-n 0` rồi tải lại trang (`Ctrl + F5`) |
| Lỗi `429 Client Error` khi tải ảnh | Bị giới hạn tốc độ tải Kaggle API | Thư mục `data/images` đã có sẵn ảnh sản phẩm trong repo, không cần tải lại từng ảnh |
| Lỗi bộ nhớ `MemoryError` trên máy RAM nhỏ | Dữ liệu giao dịch lớn | Giữ nguyên cấu hình mặc định (1 năm gần nhất, 10.000 sản phẩm phổ biến nhất cho mô hình gợi ý) |
