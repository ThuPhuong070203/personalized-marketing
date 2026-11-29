# Kiến trúc hệ thống (System Architecture)

Tài liệu này mô tả kiến trúc tổng thể, luồng hoạt động và các công nghệ cốt lõi của hệ thống **Personalized Marketing**, từ quá trình thu thập, xử lý dữ liệu đến huấn luyện mô hình, cung cấp API và hiển thị kết quả cho người dùng cuối.

## 1. Tổng quan kiến trúc

Hệ thống Personalized Marketing được thiết kế theo mô hình **Client-Server**, gồm 4 phân hệ chính:

1. **Data Processing:** Thu thập, làm sạch và chuẩn hóa dữ liệu giao dịch.
2. **Machine Learning:** Phân khúc khách hàng, xây dựng các mô hình gợi ý sản phẩm và khai phá luật kết hợp.
3. **Backend:** Sử dụng FastAPI để cung cấp API, xử lý yêu cầu và trả kết quả cho giao diện.
4. **Frontend:** Sử dụng React để hiển thị thông tin khách hàng, sản phẩm được đề xuất và các kết quả phân tích.

Các phân hệ được kết nối với nhau thông qua một quy trình xử lý dữ liệu thống nhất. Kết quả sau khi huấn luyện được lưu trữ thành các mô hình và dữ liệu cần thiết để Backend có thể sử dụng khi người dùng gửi yêu cầu.

## 2. Sơ đồ tổng quát (Data Flow)

Sơ đồ dưới đây mô tả luồng dữ liệu chính của hệ thống, từ dữ liệu đầu vào đến khi kết quả được hiển thị trên giao diện.

```mermaid
graph TD
    subgraph "Giai đoạn 1: Xử lý dữ liệu"
        A[Dữ liệu H&M từ Kaggle] --> B[download_hm.py]
        B --> C[File CSV]
        C --> D[process.py]
        D --> E[Dữ liệu sạch Parquet]
        E --> F[Đặc trưng RFM và ma trận tương tác]
    end

    subgraph "Giai đoạn 2: Huấn luyện và đánh giá"
        F --> G[backend/train.py]
        G --> H[Phân khúc khách hàng K-Means]
        G --> I[Các mô hình gợi ý sản phẩm]
        G --> J[Khai phá luật kết hợp FP-Growth]

        I --> K[Đánh giá mô hình]
        H --> K
        J --> L[Kết quả phân tích]
        K --> M[Lưu mô hình và kết quả]
        L --> M
        M --> N[(Model Artifacts)]
    end

    subgraph "Giai đoạn 3: Backend"
        N --> O[FastAPI Backend]
        O --> P[Xử lý yêu cầu và truy xuất kết quả]
    end

    subgraph "Giai đoạn 4: Frontend"
        P <-->|REST API - JSON| Q[React Frontend]
        Q --> R[Hiển thị kết quả]
        R --> S((Người dùng))
    end
```

## 3. Mô tả các thành phần chính

### 3.1. Phân hệ xử lý dữ liệu (Data Processing)

Đây là giai đoạn đầu tiên, có nhiệm vụ thu thập và chuẩn bị dữ liệu đầu vào cho các thuật toán học máy.

- **Nguồn dữ liệu:** Bộ dữ liệu H&M Personalized Fashion Recommendations từ Kaggle.
- **Thu thập dữ liệu:** Sử dụng `download_hm.py` để hỗ trợ tải dữ liệu về môi trường thực thi.
- **Tiền xử lý:** Sử dụng `process.py` để làm sạch, lọc và chuẩn hóa dữ liệu.
- **Lưu trữ:** Dữ liệu sau xử lý được lưu dưới định dạng Parquet nhằm hỗ trợ đọc và xử lý dữ liệu hiệu quả hơn.

Sau khi hoàn tất, dữ liệu được sử dụng để xây dựng các đặc trưng RFM và ma trận tương tác giữa khách hàng với sản phẩm.

### 3.2. Phân hệ học máy (Machine Learning)

Đây là thành phần cốt lõi của hệ thống, thực hiện phân tích hành vi mua sắm và tạo ra các đề xuất sản phẩm phù hợp.

Quá trình huấn luyện được thực hiện thông qua chương trình `backend/train.py`, bao gồm các nhóm chức năng chính:

**a. Phân khúc khách hàng (Customer Segmentation)**

- Sử dụng mô hình RFM để phân tích khách hàng dựa trên ba yếu tố: Recency, Frequency và Monetary.
- Áp dụng thuật toán K-Means để phân nhóm khách hàng có đặc điểm và hành vi mua sắm tương đồng.
- Kết quả giúp xác định các nhóm khách hàng phục vụ cho hoạt động Marketing cá nhân hóa.

**b. Hệ thống gợi ý sản phẩm (Recommendation System)**

Hệ thống triển khai 6 phương pháp gợi ý sản phẩm:

1. **Popularity:** Đề xuất các sản phẩm phổ biến dựa trên mức độ quan tâm hoặc giao dịch.
2. **Cluster Popularity:** Đề xuất sản phẩm phổ biến trong nhóm khách hàng có cùng phân khúc.
3. **Item-Based Collaborative Filtering:** Gợi ý sản phẩm dựa trên sự tương đồng trong hành vi mua sắm giữa các sản phẩm.
4. **ALS:** Sử dụng thuật toán Alternating Least Squares để khai thác ma trận tương tác giữa khách hàng và sản phẩm.
5. **Content-Based:** Đề xuất sản phẩm dựa trên các đặc điểm và thuộc tính của sản phẩm.
6. **Hybrid:** Kết hợp nhiều phương pháp gợi ý nhằm tận dụng ưu điểm của từng phương pháp.

**c. Khai phá luật kết hợp (Association Rule Mining)**

- Sử dụng thuật toán FP-Growth để tìm kiếm các sản phẩm thường xuất hiện cùng nhau trong giao dịch.
- Khai thác các luật kết hợp thông qua những chỉ số như Support, Confidence và Lift.
- Kết quả có thể được sử dụng để hỗ trợ gợi ý sản phẩm đi kèm và xây dựng chiến lược bán thêm (Cross-selling).

**d. Đánh giá mô hình (Model Evaluation)**

Các mô hình được đánh giá bằng những chỉ số phù hợp với từng bài toán:

- **Phân khúc khách hàng:** Silhouette Score, Davies-Bouldin Index và Calinski-Harabasz Index.
- **Gợi ý sản phẩm:** Precision@K, Recall@K, MAP@K, NDCG@K và Coverage@K.
- **Luật kết hợp:** Support, Confidence và Lift.

Sau quá trình huấn luyện và đánh giá, các mô hình cùng những kết quả cần thiết được lưu trữ để phục vụ cho Backend.

### 3.3. Phân hệ máy chủ API (Backend)

Backend đóng vai trò trung gian giữa các mô hình học máy và giao diện người dùng.

- **Công nghệ:** FastAPI.
- **Nhiệm vụ:** Tiếp nhận yêu cầu từ Frontend, xử lý dữ liệu đầu vào và truy xuất kết quả từ các mô hình hoặc dữ liệu đã lưu.
- **Kết quả trả về:** Thông tin phân khúc khách hàng, danh sách sản phẩm gợi ý và các kết quả phân tích liên quan.

Backend sử dụng REST API với định dạng JSON để trao đổi dữ liệu với Frontend.

### 3.4. Phân hệ giao diện (Frontend)

Frontend là thành phần giúp người dùng tương tác trực tiếp với hệ thống.

- **Công nghệ:** React và Vite.
- **Kết nối:** Gửi yêu cầu đến Backend thông qua REST API.
- **Hiển thị:** Trình bày thông tin khách hàng, kết quả phân khúc, danh sách sản phẩm được đề xuất và các thông tin phân tích.
- **Trực quan hóa:** Sử dụng biểu đồ và các thành phần giao diện để giúp người dùng dễ dàng theo dõi kết quả.

Thông qua giao diện, người dùng có thể quan sát kết quả phân tích và khai thác các đề xuất phục vụ hoạt động Marketing cá nhân hóa.

## 4. Quy trình hoạt động tổng thể

Hệ thống hoạt động theo các bước chính sau:

| Bước | Thành phần | Hoạt động |
|---|---|---|
| 1 | Kaggle | Cung cấp dữ liệu giao dịch và thông tin sản phẩm H&M. |
| 2 | Data Processing | Tải dữ liệu, làm sạch và chuyển đổi sang định dạng phù hợp. |
| 3 | Machine Learning | Xây dựng RFM, phân khúc khách hàng, huấn luyện mô hình gợi ý và khai phá luật kết hợp. |
| 4 | Model Evaluation | Đánh giá chất lượng mô hình bằng các chỉ số tương ứng. |
| 5 | Model Artifacts | Lưu trữ mô hình và kết quả phục vụ quá trình dự đoán. |
| 6 | Backend | Tiếp nhận yêu cầu, xử lý và trả kết quả thông qua API. |
| 7 | Frontend | Nhận dữ liệu từ Backend và hiển thị kết quả cho người dùng. |

## 5. Công nghệ sử dụng

| Thành phần | Công nghệ | Mục đích |
|---|---|---|
| Ngôn ngữ lập trình | Python | Xử lý dữ liệu và xây dựng mô hình học máy. |
| Xử lý dữ liệu | Polars, Pandas, NumPy | Làm sạch, biến đổi và phân tích dữ liệu. |
| Lưu trữ dữ liệu | CSV, Parquet, JSON | Lưu dữ liệu đầu vào, dữ liệu xử lý và kết quả. |
| Machine Learning | Scikit-learn | Chuẩn hóa dữ liệu, phân cụm và đánh giá mô hình. |
| Recommendation | Implicit | Hỗ trợ xây dựng mô hình gợi ý dựa trên tương tác. |
| Backend | FastAPI | Xây dựng API và xử lý yêu cầu từ Frontend. |
| Frontend | React, Vite | Xây dựng giao diện người dùng. |
| Trực quan hóa | Recharts, Matplotlib | Hiển thị biểu đồ và kết quả phân tích. |
| Triển khai | Docker Compose | Hỗ trợ đóng gói và khởi chạy các thành phần hệ thống. |

## 6. Kết luận

Kiến trúc hệ thống Personalized Marketing được xây dựng theo hướng phân chia thành các thành phần độc lập nhưng có khả năng phối hợp với nhau. Quy trình bắt đầu từ việc xử lý dữ liệu giao dịch, ứng dụng các thuật toán học máy để phân tích hành vi khách hàng và gợi ý sản phẩm, sau đó cung cấp kết quả thông qua Backend và hiển thị trên giao diện Frontend.

Việc kết hợp phân khúc khách hàng, hệ thống gợi ý sản phẩm và khai phá luật kết hợp giúp hệ thống hỗ trợ doanh nghiệp hiểu rõ hơn về hành vi mua sắm, từ đó có cơ sở xây dựng các hoạt động Marketing phù hợp với từng nhóm khách hàng.
