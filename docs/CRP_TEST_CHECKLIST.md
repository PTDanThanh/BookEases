# Checklist nghiệm thu BookEase CRP

| Hạng mục | Trạng thái tại thời điểm bàn giao | Kiểm tra cần làm |
|---|---|---|
| Ma trận nhóm / giai đoạn UI | CODE CHANGED, NOT VERIFIED | 4 tổ hợp A/B × 1/2 |
| Intro gợi ý theo sở thích | CODE CHANGED, NOT VERIFIED | Login có sở thích / guest / rỗng / lỗi |
| Dashboard lọc độc lập | CODE CHANGED, NOT VERIFIED | V1, V2, all; order; set; participant; session |
| Dashboard mô tả paired | CODE CHANGED, NOT VERIFIED | 2 phiên / 1 người; 1 phiên / 1 người; nhiều attempt |
| Tạo attempt cho tác vụ mở rộng | CODE CHANGED, NOT VERIFIED | Schema + MongoDB integration |
| Đo chọn sở thích thực tế | FAIL — NOT WIRED | API update preference + start/complete/event |
| Đo tìm kiếm/lọc/lưu | FAIL — NOT WIRED | Bắt đầu, validation, filter, save xác nhận server |
| Đo mục tiêu đọc | FAIL — NOT WIRED | Tạo goal, xác minh server |
| V1 Standard | NOT VERIFIED | Chưa có code V1 đầy đủ |
| Gán participant xuyên hai giai đoạn | NOT VERIFIED | Test cùng thiết bị và khác thiết bị |
| CSRF | NOT VERIFIED | Origin + x-bookease-request: 1 + JSON |
| Research admin authorization | NOT VERIFIED | Test anonymous / user / admin |
| CSV / XLSX | NOT VERIFIED | So sánh row count, timestamps, filter, metrics |
| Dữ liệu nhạy cảm | NOT VERIFIED | Audit payload và export |
| Build / test | NOT VERIFIED | Thiếu package.json / tsconfig / DB |

Không đánh dấu PASS cho bất kỳ mục nào nếu chưa chạy kiểm thử và lưu bằng chứng.
