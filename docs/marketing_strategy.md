# Chiến lược Marketing theo phân khúc (Marketing Strategy)

Dựa trên kết quả phân cụm khách hàng bằng mô hình RFM kết hợp thuật toán K-Means (K=4), hệ thống xác định được 4 nhóm khách hàng. *Lưu ý: Tên gọi của các nhóm (VIP, Loyal, New, At-Risk) được gán dựa trên việc phân tích giá trị trung bình của các chỉ số Recency (R), Frequency (F), Monetary (M) của từng cụm.*

Tài liệu này đề xuất các chiến lược Marketing phù hợp với đặc điểm hành vi của từng nhóm, giúp tối ưu hóa chi phí và tăng tỷ lệ chuyển đổi.

## 1. Nhóm Khách hàng VIP (High Value)
- **Đặc điểm RFM:** Recency thấp (mới mua gần đây), Frequency cao (mua nhiều lần), Monetary cao (chi tiêu nhiều).
- **Đặc điểm hành vi:** Đây thường là nhóm khách hàng có giá trị chi tiêu cao và đóng góp đáng kể vào doanh thu của doanh nghiệp. Họ có xu hướng trung thành, quan tâm đến các sản phẩm mới và có thể ít nhạy cảm về giá hơn các nhóm khác.
- **Chiến lược Marketing:**
  - **Cá nhân hóa tối đa:** Gửi thư mời mua sớm (Early Access) các bộ sưu tập mới trước khi ra mắt công chúng.
  - **Chương trình tri ân độc quyền:** Tặng voucher cho hạng mục cao cấp, quà tặng kèm nhân dịp sinh nhật.
  - **Chăm sóc khách hàng 1-1:** Cung cấp dịch vụ tư vấn thời trang cá nhân (Personal Shopper) hoặc đường dây hỗ trợ riêng.

## 2. Nhóm Khách hàng Trung thành (Loyal)
- **Đặc điểm RFM:** Recency trung bình/thấp, Frequency cao, Monetary trung bình.
- **Đặc điểm hành vi:** Mua sắm thường xuyên. Họ có thể quan tâm đến các chương trình khuyến mãi và có tiềm năng tăng giá trị chi tiêu.
- **Chiến lược Marketing:**
  - **Chiến lược Upselling & Cross-selling:** Gợi ý các sản phẩm mua kèm (Frequently Bought Together từ FP-Growth) để tăng giá trị đơn hàng trung bình (AOV).
  - **Chương trình tích điểm:** Khuyến khích họ mua nhiều hơn để thăng hạng lên nhóm VIP.
  - **Gợi ý dựa trên sở thích:** Sử dụng các thuật toán gợi ý (ALS, Item-CF) để đề xuất các sản phẩm cùng phong cách họ đã từng mua.

## 3. Nhóm Khách hàng Mới / Tiềm năng (New/Promising)
- **Đặc điểm RFM:** Recency thấp (vừa mới mua hàng), Frequency thấp (số lần mua còn ít), Monetary thấp (giá trị chi tiêu chưa cao).
- **Đặc điểm hành vi:** Đang trong giai đoạn tìm hiểu thương hiệu, chưa hình thành thói quen mua sắm cố định.
- **Chiến lược Marketing:**
  - **Chào mừng (Onboarding):** Gửi email cảm ơn kèm mã giảm giá cho đơn hàng thứ 2 để kích thích họ quay lại.
  - **Xây dựng niềm tin:** Gửi các email giới thiệu về thương hiệu, chính sách đổi trả linh hoạt.
  - **Gợi ý sản phẩm an toàn:** Tập trung gợi ý các sản phẩm bán chạy nhất (Popularity) hoặc các sản phẩm thuộc nhóm phổ thông để tránh rủi ro về giá.

## 4. Nhóm Khách hàng Nguy cơ rời bỏ (At-Risk)
- **Đặc điểm RFM:** Recency cao (đã lâu không mua hàng), Frequency thấp, Monetary thấp.
- **Đặc điểm hành vi:** Đã từng mua hàng nhưng không quay lại trong một thời gian dài. *(Gợi ý ngưỡng: ví dụ hơn 6 tháng không phát sinh giao dịch - tùy thuộc vào chu kỳ kinh doanh).*
- **Chiến lược Marketing:**
  - **Chiến dịch Win-back (Giành lại khách hàng):** Gửi email với tiêu đề gây chú ý, kèm theo voucher giảm giá sâu có thời hạn ngắn để tạo sự cấp bách.
  - **Khảo sát ý kiến:** Gửi form khảo sát ngắn hỏi lý do họ ngừng mua hàng để cải thiện dịch vụ.
  - **Gợi ý lại sản phẩm:** Gợi ý lại các sản phẩm khách hàng từng mua hoặc các sản phẩm tương tự dựa trên lịch sử giao dịch trước đó.

## 5. Ứng dụng chiến lược vào hệ thống Demo
Hệ thống Web Demo hỗ trợ minh họa việc ứng dụng các chiến lược Marketing thông qua các chức năng:
- Hiển thị nhãn phân khúc (VIP, Trung thành, Mới, Nguy cơ rời bỏ) của khách hàng khi tra cứu mã ID tại trang **Khách Hàng**.
- Hiển thị thông tin tổng quan về các nhóm và đề xuất chiến dịch tương ứng tại trang **Phân Cụm (Overview)**.
- Cá nhân hóa danh sách sản phẩm gợi ý phù hợp với từng nhóm khi người dùng tương tác tại trang **Gợi Ý Cá Nhân**.
