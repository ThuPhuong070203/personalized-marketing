# Từ điển dữ liệu (Data Dictionary)

Tài liệu này mô tả chi tiết cấu trúc của bộ dữ liệu **H&M Personalized Fashion Recommendations** được sử dụng trong dự án. Việc hiểu rõ ý nghĩa các trường dữ liệu giúp quá trình tiền xử lý và xây dựng đặc trưng (feature engineering) diễn ra chính xác.

## 1. Tổng quan dữ liệu gốc
Bộ dữ liệu cung cấp thông tin về hành vi mua sắm của khách hàng trên nền tảng thời trang H&M trong khoảng 2 năm. Dữ liệu gốc bao gồm 3 bảng chính dưới định dạng CSV: `customers.csv`, `articles.csv`, và `transactions_train.csv`.

## 2. Chi tiết các bảng dữ liệu gốc

### 2.1. Bảng Khách hàng (`customers.csv`)
Chứa thông tin nhân khẩu học cơ bản của khách hàng.
| Tên cột | Kiểu dữ liệu | Ý nghĩa |
|---|---|---|
| `customer_id` | String (Hash) | Mã định danh duy nhất của khách hàng. |
| `FN` | Float | Trường chỉ báo dạng số (thường liên quan đến việc đăng ký nhận tin). |
| `Active` | Float | Trường chỉ báo trạng thái hoạt động của khách hàng. |
| `club_member_status` | String | Trạng thái thành viên câu lạc bộ (VD: ACTIVE, PRE-CREATE...). |
| `fashion_news_frequency` | String | Tần suất nhận bản tin thời trang. |
| `age` | Float | Độ tuổi của khách hàng. |
| `postal_code` | String (Hash) | Mã bưu điện nơi khách hàng sinh sống. |

### 2.2. Bảng Sản phẩm (`articles.csv`)
Chứa thông tin chi tiết về các mặt hàng thời trang được bán.
| Tên cột | Kiểu dữ liệu | Ý nghĩa |
|---|---|---|
| `article_id` | Integer | Mã định danh duy nhất của sản phẩm. |
| `product_code` | Integer | Mã nhóm sản phẩm. |
| `prod_name` | String | Tên sản phẩm. |
| `product_type_name` | String | Loại sản phẩm (VD: T-shirt, Dress). |
| `product_group_name` | String | Nhóm sản phẩm lớn hơn (VD: Garment Upper body). |
| `graphical_appearance_name` | String | Họa tiết (VD: Solid, Stripe, Print). |
| `colour_group_name` | String | Nhóm màu sắc chính. |
| `perceived_colour_value_name` | String | Cảm nhận về độ sáng/tối của màu. |
| `department_name` | String | Tên phòng ban phụ trách. |
| `index_name` | String | Phân loại theo chỉ mục của H&M. |
| `detail_desc` | String | Mô tả chi tiết về sản phẩm. |

### 2.3. Bảng Giao dịch (`transactions_train.csv`)
Ghi lại lịch sử mua hàng, đây là bảng quan trọng nhất để huấn luyện mô hình gợi ý.
| Tên cột | Kiểu dữ liệu | Ý nghĩa |
|---|---|---|
| `t_dat` | Date | Ngày diễn ra giao dịch mua hàng. |
| `customer_id` | String (Hash) | Mã khách hàng (liên kết với bảng customers). |
| `article_id` | Integer | Mã sản phẩm (liên kết với bảng articles). |
| `price` | Float | Giá sản phẩm tại thời điểm giao dịch, được biểu diễn theo định dạng giá trong bộ dữ liệu H&M. |
| `sales_channel_id` | Integer | Kênh bán hàng (1: Cửa hàng, 2: Online). |

## 3. Dữ liệu sau xử lý (Processed Data)
Sau khi chạy `process.py`, dữ liệu thô được làm sạch và chuyển đổi thành các bảng tối ưu để huấn luyện mô hình (lưu dưới định dạng Parquet):

- **`transactions_clean.parquet`**: Bảng giao dịch đã loại bỏ trùng lặp và xử lý lỗi.
- **`rfm_train.parquet`**: Bảng đặc trưng RFM của từng khách hàng.
  - `Recency`: Số ngày kể từ lần mua cuối cùng.
  - `Frequency`: Tổng số lần mua hàng.
  - `Monetary`: Tổng số tiền đã chi tiêu.
- **`interactions_train.parquet`**: Dữ liệu thể hiện mối quan hệ tương tác giữa khách hàng (`customer_id`) và sản phẩm (`article_id`), được sử dụng để xây dựng các mô hình gợi ý như ALS và Item-Based Collaborative Filtering.
- **`test_truth.parquet`**: Tập dữ liệu dùng để đánh giá mô hình (chứa thông tin giao dịch thực tế được trích xuất từ tập kiểm thử theo thời gian).

## 4. Lưu ý về quyền riêng tư
Các trường `customer_id` và `postal_code` trong bộ dữ liệu đã được mã hóa nhằm hạn chế việc nhận diện trực tiếp khách hàng. Tuy nhiên, trong quá trình nghiên cứu và sử dụng dữ liệu, hệ thống vẫn cần tuân thủ nguyên tắc bảo mật và sử dụng dữ liệu đúng mục đích.
