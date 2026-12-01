# Personalized Marketing – Phân cụm khách hàng, Gợi ý sản phẩm & Khai phá giỏ hàng

Hệ thống Web Demo cho bài toán **Personalized Marketing** trên bộ dữ liệu **H&M Personalized Fashion Recommendations**. Bộ dữ liệu gốc gồm khoảng 31,8 triệu giao dịch trong 2 năm; dự án có bước lọc dữ liệu theo cấu hình trước khi xử lý:

- **Phân cụm khách hàng:** RFM + K-Means (K=4), trực quan hóa PCA 2D và gợi ý chiến dịch tương ứng từng phân khúc.
- **Gợi ý sản phẩm cá nhân hóa:** 6 thuật toán đối sánh (Popularity, Cluster-Pop, Item-CF, ALS, Content-Based, Hybrid Recommender).
- **Cơ chế giải thích gợi ý (Explainable AI):** Mỗi sản phẩm gợi ý đều kèm lý do tường minh (*"Vì bạn đã mua món A"*, *"Cùng phong cách thời trang với món B"*, *"Thường mua cùng món C"*...).
- **Khai phá luật kết hợp (FP-Growth):** Tìm các mối liên hệ giữa sản phẩm thường xuất hiện cùng nhau (Market Basket Analysis), sử dụng Support, Confidence và Lift; hỗ trợ chức năng *"Thường được mua cùng"* (Frequently Bought Together). Lần huấn luyện hiện tại khai phá được 247 luật.
- **Giỏ hàng Demo:** Mô phỏng thêm/bớt sản phẩm trong giỏ và cập nhật danh sách gợi ý theo nội dung giỏ hàng.

📄 Chi tiết về bài toán, phương pháp, phạm vi và định hướng dự án: xem **[proposal.md](proposal.md)**.

> 📚 **Tài liệu bổ sung đã hoàn thiện:**
> - [Kiến trúc hệ thống](docs/system_architecture.md)
> - [Từ điển dữ liệu](docs/data_dictionary.md)
> - [Chiến lược Marketing](docs/marketing_strategy.md)
> - [Tài liệu tham khảo](docs/references.md)

---

## 1. Yêu cầu hệ thống

| Phần mềm / Tài khoản | Phiên bản | Ghi chú |
|---|---|---|
| Python | 3.10 trở lên | Khuyến nghị Python 3.11 hoặc 3.12 |
| Node.js | 18 trở lên | Kèm `npm` |
| Git | Bất kỳ | Để tải mã nguồn |
| Tài khoản Kaggle | – | Bắt buộc nếu muốn tải lại dữ liệu gốc từ đầu (miễn phí) |
| Microsoft C++ Build Tools | Tùy môi trường cài đặt | Có thể cần khi cài thư viện `implicit` trên Windows nếu pip không tìm được wheel phù hợp |
| RAM | 16 GB (khuyến nghị) | Máy cấu hình thấp có thể thử giảm khoảng thời gian dữ liệu trong `config.py`; khả năng chạy còn tùy tài nguyên máy và bước xử lý/huấn luyện |
| Ổ đĩa trống | ≥ 10 GB | 3 file CSV ~4 GB + bản Parquet + dữ liệu sau xử lý |
| Docker | – | Tùy chọn, nếu muốn chạy bằng Docker Compose |

Dữ liệu CSV gốc, dữ liệu đã xử lý và mô hình đã huấn luyện không nằm trong repo Git (vì quá nặng) mà được để trên **Google Drive** (xem mục 3, Bước 0). Riêng **ảnh sản phẩm đã có sẵn trong repo** (`data/images/`): ảnh của top 15.000 sản phẩm bán chạy nhất (14.978 ảnh, chiếm 84,3% lượt mua), không cần tải lại.

---

## 2. Cấu trúc thư mục

```text
personalized-marketing/
├── config.py                    # Cấu hình chung: đường dẫn, hằng số, siêu tham số
├── requirements.txt             # Danh sách thư viện Python (polars, implicit, mlxtend...)
├── run_app.bat                  # Script khởi động 1-click (Backend + Frontend)
├── docker-compose.yml           # Cấu hình Docker
├── README.md                    # Hướng dẫn chạy và sử dụng hệ thống
├── proposal.md                  # Báo cáo đề xuất & tài liệu kỹ thuật chi tiết
├── docs/                        # Chứa tài liệu dự án (Kiến trúc, Từ điển, Chiến lược...)
│
├── data/
│   ├── raw/hm/                  # Dữ liệu gốc H&M (tải bằng download_hm.py)
│   ├── processed/               # Dữ liệu sạch, train/test, RFM, ma trận tương tác (Parquet)
│   └── images/                  # Ảnh top 15.000 sản phẩm (14.978 ảnh, có sẵn trong repo)
│
├── data_processing/
│   ├── download_hm.py           # Tải 3 file CSV từ Kaggle API
│   ├── process.py               # Làm sạch dữ liệu, chia train/test, tính RFM (Polars)
│   ├── fetch_images.py          # Tải/chuẩn bị ảnh và cập nhật đường dẫn ảnh sản phẩm
│   └── kaggle_export_images.py  # Script xuất ảnh trên Kaggle Notebook thành zip
│
├── backend/
│   ├── algorithms/
│   │   ├── clustering.py        # RFM, K-Means, Silhouette, PCA 2D
│   │   ├── recommender.py       # 6 mô hình gợi ý (Popularity, Cluster-Pop, Item-CF, ALS, Content, Hybrid)
│   │   ├── association.py       # Khai phá luật kết hợp FP-Growth & Thường được mua cùng
│   │   └── evaluate.py          # Đánh giá Precision@K, Recall@K, MAP@K, NDCG@K, Coverage@K
│   │
│   ├── app/
│   │   ├── main.py              # FastAPI endpoints RESTful
│   │   ├── schemas.py           # Pydantic schemas dữ liệu đầu vào/ra
│   │   └── services.py          # Service nạp artifacts, tra cứu O(1), sinh gợi ý & giải thích
│   │
│   ├── models/                  # Lưu trữ toàn bộ artifacts đã huấn luyện (pkl, parquet, json)
│   └── train.py                 # Pipeline huấn luyện toàn bộ phân cụm, gợi ý và luật kết hợp
│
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

Cách nhanh nhất: tải dữ liệu đã xử lý và mô hình đã huấn luyện từ Google Drive rồi chạy web, **không cần huấn luyện lại**.

### 📦 Bước 0 – Tải dữ liệu từ Google Drive

🔗 **Link Drive:** https://drive.google.com/drive/folders/1uKj04LsbwbxTsQiyMpVBnNdh4temOt9y?usp=drive_link

Thư mục `Data` gồm 4 file zip:

| File | Dung lượng | Nội dung | Giải nén vào | Cần cho chạy nhanh? |
|---|---|---|---|---|
| `1_DuLieuGoc_HM.zip` | ~676 MB | 3 file CSV gốc của H&M | `data/raw/hm/` | Không (chỉ cần khi huấn luyện lại) |
| `2_DuLieuDaXuLy.zip` | ~535 MB | Dữ liệu đã làm sạch, train/test, RFM (Parquet) | `data/processed/` | **Có** |
| `3_MoHinhDaHuanLuyen.zip` | ~129 MB | Mô hình và kết quả huấn luyện (pkl, parquet, json) | `backend/models/` | **Có** |
| `4_AnhSanPham.zip` | ~159 MB | Ảnh 14.978 sản phẩm (bản dự phòng) | `data/images/` | Không (ảnh đã có sẵn trong repo) |

Sau khi giải nén, kiểm tra lại cấu trúc: các file phải nằm **trực tiếp** trong đúng thư mục trên (ví dụ `backend/models/metrics.json`), không bị lồng thêm một thư mục con.

### 🚀 Cách 1: Khởi động 1-click (Windows)

Click đúp vào file **`run_app.bat`** tại thư mục gốc `personalized-marketing`.

File sẽ tự động mở 2 terminal chạy Backend và Frontend, đồng thời tự bật trình duyệt web tới **http://localhost:5173**.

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

- Mở trình duyệt: **http://localhost:5173**
- Tài liệu tương tác Swagger API: **http://localhost:8000/docs**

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

1. Đăng nhập [Kaggle](https://www.kaggle.com/), vào trang cuộc thi [H&M Recommendations](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations), mở tab **Rules** và bấm **I Understand and Accept** (Bắt buộc để tránh lỗi 403).
2. Lấy API key: Vào ảnh đại diện → **Settings** → **API Tokens** → **Create Legacy API Key** để tải file `kaggle.json`.
3. Đặt file vào `C:\Users\<tên-máy>\.kaggle\kaggle.json`:

   ```powershell
   mkdir $env:USERPROFILE\.kaggle
   Move-Item $env:USERPROFILE\Downloads\kaggle.json $env:USERPROFILE\.kaggle\ -Force
   ```

### Bước 3 – Tải dữ liệu H&M

```powershell
python data_processing/download_hm.py
```

Sau khi tải xong, kiểm tra các file CSV trong `data/raw/hm/`.

### Bước 4 – Tiền xử lý dữ liệu

```powershell
python data_processing/process.py
```

Chương trình tạo dữ liệu đã làm sạch, dữ liệu train/test, các chỉ số RFM và dữ liệu tương tác trong `data/processed/`. Khoảng thời gian dữ liệu được điều khiển bởi cấu hình trong `config.py`.

### Bước 5 – Gán ảnh sản phẩm

```powershell
python data_processing/fetch_images.py --top-n 0
```

**Ảnh đã có sẵn trong repo** (`data/images/`): ảnh của top 15.000 sản phẩm bán chạy nhất (14.978 ảnh, chiếm 84,3% lượt mua). Lệnh này **không tải gì**, chỉ ghi đường dẫn ảnh vào `products.csv` để web hiển thị. Chạy mất vài giây.

✅ Xong khi thấy:

```
Sản phẩm có ảnh         : 14,978 / 70,906
Tỷ lệ lượt mua có ảnh   : 84.3%
```

> - Sản phẩm không có ảnh (hàng ít người mua) sẽ hiện ảnh mặc định (placeholder). Toàn bộ 10.000 sản phẩm mà mô hình gợi ý đều có ảnh.
> - ⚠️ Mỗi lần chạy lại Bước 4 thì chạy lại Bước 5, vì `process.py` ghi đè `products.csv`.
> - Chạy không có `--top-n 0` (dùng `TOP_N_IMAGES` = 15.000 trong `config.py`) thì script tải bù ảnh còn thiếu từ Kaggle. Với repo đầy đủ ảnh, kết quả vẫn là "Cần tải: 0".

### Bước 6 – Huấn luyện mô hình

```powershell
python backend/train.py
```

Pipeline thực hiện phân cụm RFM + K-Means, huấn luyện các mô hình gợi ý, đánh giá mô hình và khai phá luật kết hợp FP-Growth. Các artifacts được lưu trong `backend/models/` theo cấu hình của dự án. Thời gian chạy phụ thuộc cấu hình máy và lượng dữ liệu.

---

## 5. Các tính năng nổi bật trên Web Demo

| Trang | Đường dẫn | Chức năng chính |
|---|---|---|
| **Phân Cụm** | `/` | Trực quan hóa 4 nhóm khách hàng (VIP, Trung thành, Mới, Nguy cơ rời bỏ), tỷ lệ %, biểu đồ phân tán PCA 2D và top sản phẩm bán chạy theo từng cụm |
| **Khách Hàng** | `/customers` | Tra cứu hồ sơ khách hàng theo ID, xem chi tiết các chỉ số R-F-M, 10 giao dịch mua gần nhất, thêm nhanh sản phẩm vào giỏ hàng demo |
| **Gợi Ý Cá Nhân** | `/recommend` | Thử nghiệm 6 thuật toán gợi ý (Hybrid, ALS, Item-CF, Content, Cluster-Pop, Popularity), so sánh 2 mô hình song song (A/B), kèm **lý do gợi ý trực quan** (*"Vì bạn đã mua món A"*, *"Cùng phong cách thời trang với B"*...) |
| **Giỏ Hàng Demo** | `/cart` | **Session-based Recommender:** Thêm/bớt sản phẩm trong giỏ, hệ thống tính lại điểm gợi ý ngay lập tức (kết hợp Item-CF, Content-Based và luật FP-Growth) kèm lý do theo giỏ, không cần huấn luyện lại |
| **Luật Kết Hợp** | `/association-rules` | **Market Basket Analysis:** Tra cứu các luật kết hợp khai phá bằng FP-Growth, lọc theo Support, Confidence và Lift; xem mối liên hệ sản phẩm dạng $A \rightarrow B$ |
| **Đánh Giá Mô Hình** | `/metrics` | Bảng so sánh các chỉ số Precision@K, Recall@K, MAP@K, NDCG@K và Coverage@K giữa các mô hình trên tập kiểm thử theo cách chia dữ liệu được cài đặt trong pipeline |

> 💡 Mô hình gợi ý được huấn luyện trên mẫu **50.000 khách hàng**. Khách ngoài mẫu hoặc khách mới sẽ nhận gợi ý theo **Popularity** (giao diện có thông báo).
>
> **ID khách hàng gợi ý để thử:** `468225` (VIP) · `517630` (Trung thành) · `115272` (Khách mới) · `52987` (Nguy cơ rời bỏ) · `9999999` (Cold-start)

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

## 7. Chạy bằng Docker

Dự án có cấu hình `docker-compose.yml` để hỗ trợ khởi chạy bằng Docker Compose. Trước khi chạy, cần kiểm tra cấu hình volume, biến môi trường, cổng và bảo đảm các dữ liệu/artifacts mà Backend cần đã được chuẩn bị.

```powershell
docker compose up --build
```

Nếu khởi chạy thành công, truy cập các địa chỉ/cổng được khai báo trong `docker-compose.yml`. Không sử dụng hướng dẫn Docker này thay cho bước tải dữ liệu và huấn luyện mô hình nếu các artifacts chưa tồn tại.

---

## 8. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân | Hướng dẫn khắc phục |
|---|---|---|
| Lỗi `Failed building wheel for implicit` | Thiếu trình biên dịch C++ | Cài đặt **Microsoft C++ Build Tools** (chọn Desktop development with C++), khởi động lại máy. |
| Lỗi `403 Client Error` khi tải Kaggle | Chưa đồng ý điều khoản cuộc thi | Truy cập trang Rules của cuộc thi trên Kaggle, kéo xuống cuối và bấm Chấp nhận. |
| Lỗi `UnauthenticatedError` | Chưa đăng nhập Kaggle API | Chạy `kagglehub.login()` và dán Token, hoặc chuyển sang tải file thủ công. |
| Web báo `Failed to fetch` | Backend FastAPI chưa chạy | Khởi động backend (`python -m uvicorn...`) và chờ thông báo sẵn sàng. |
| Web hiển thị ảnh placeholder thay vì ảnh thật | Chưa có ảnh tương ứng hoặc đường dẫn ảnh chưa được cập nhật | Chạy lại `python data_processing/fetch_images.py --top-n 0` (vài giây), rồi nhấn `Ctrl + F5` trên trình duyệt. Sản phẩm ngoài top 15.000 không có ảnh là bình thường. |
| Lỗi `429 Client Error` khi tải ảnh | Kaggle giới hạn tần suất yêu cầu | Chờ một thời gian rồi thử lại, giảm số lượng ảnh mỗi lần chạy hoặc sử dụng nguồn ảnh đã tải hợp lệ. |
| Lỗi bộ nhớ `MemoryError` trên máy RAM nhỏ | Dữ liệu giao dịch quá lớn | Mở `config.py`, điều chỉnh `DATA_START_DATE` sang thời điểm gần hơn để giảm lượng dữ liệu; sau đó chạy lại tiền xử lý và huấn luyện. Kết quả mô hình sẽ thay đổi theo phạm vi dữ liệu. |
