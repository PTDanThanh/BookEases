# Phiếu quan sát BookEase auth v2

Sao chép phiếu cho mỗi attempt. Không ghi họ tên, email, mật khẩu, nội dung input, token hay cookie.

## Định danh và chuẩn bị

- Mã phiếu (ví dụ OBS-P01-01):
- Ngày/giờ và múi giờ:
- Mã người quan sát:
- Study ID: bookease-auth-main-v2 / bookease-auth-pilot-v2
- Cohort: main / pilot
- Protocol: auth-study-v2
- Phiên bản giao diện/commit:
- Participant UUID (chép từ form):
- Attempt ID (chép từ form):
- Tác vụ: đăng ký / đăng nhập
- Lần đo thứ mấy của người này; tập thử hay chính thức:
- Attempt liên quan nếu thử lại:
- Thiết bị, trình duyệt, kích thước màn hình:
- Điều kiện mạng:
- Đồng ý tham gia trước khi bắt đầu: có / không
- Tài khoản/email thử nghiệm đã chuẩn bị đúng: có / không (không ghi credential)
- Người dùng đã xem/thử giao diện trước đó: có / không; mô tả:

## Quan sát

| Mốc tương đối | Hành vi quan sát được | Có trợ giúp? Nội dung trợ giúp | Sự cố hệ thống/ảnh hưởng |
|---|---|---|---|
| 00:00 | Bắt đầu | | |
| | | | |
| | | | |
| | | | |

## Kết quả và đối soát

- Status server: success / abandoned / timeout / chưa xác định
- Thời gian server (giây; lấy báo cáo, không tự điền nếu thiếu):
- Mã lỗi và số lượng trên báo cáo:
- Số lỗi còn chờ đồng bộ trên form:
- Có mất response/network/backend/rate limit/storage không? Mô tả:
- Có đóng tab/reload/đổi trang không? Thời điểm và lý do:
- Thông báo xác thực và trạng thái nghiên cứu có khớp không?
- Có chạm 200 lỗi hoặc thiếu dữ liệu không?
- Người dùng tự bỏ cuộc/hết giờ hay có nguyên nhân hệ thống?
- Đã bấm kiểm tra/đồng bộ và lưu dữ liệu cần thiết trước khi đóng: có / không

## Phản hồi ngắn sau tác vụ (ghi riêng, không cộng vào số lỗi tự động)

- Người dùng thấy bước nào khó hiểu nhất?
- Có chỗ nào không tìm thấy hoặc không biết phải làm gì?
- Người dùng muốn thay đổi điều gì?

## Quyết định mẫu

- Quyết định: pending / include / exclude
- Lý do theo protocol: protocol_complete / system_interruption / data_loss / setup_error / protocol_deviation / duplicate_attempt / test_data
- Bằng chứng/ghi chú giải thích (không thông tin cá nhân):
- Người duyệt, ngày giờ:
- Đã chạy script review và kiểm tra kết quả lệnh: có / không

Không loại chỉ vì chậm/sai/bỏ cuộc. Với dữ liệu thiếu, giữ pending để làm rõ hoặc exclude data_loss; không coi thiếu là 0. Pilot không được chuyển thành main sau khi xem kết quả.
