# Quy trình nghiên cứu BookEase auth v2

## Mục tiêu và đơn vị

Đánh giá đăng ký và đăng nhập, không suy rộng sang mọi chức năng đọc sách. Một attempt là một lần bắt đầu tác vụ; nhiều submit vẫn cùng attempt. Tính riêng hai loại tác vụ. Một participant UUID không tự chứng minh một người duy nhất.

Đợt pilot: bookease-auth-pilot-v2, cohort pilot. Đợt chính thức: bookease-auth-main-v2, cohort main. Không đổi nhãn mẫu sau khi thấy kết quả. Không gộp pilot/main hoặc v1/v2.

## Cập nhật SUS trong V2

Đây là cải tiến quy trình đo trong V2, không phải V3. Mã study, protocol và nhãn giao diện V1/V2 giữ nguyên. Sau khi đăng nhập/đăng ký thành công, người tham gia tiếp tục vào BookEase; không mở bảng SUS ngay trong luồng auth. Hệ thống chỉ giữ lời mời khảo sát chờ trong phiên trình duyệt.

Prompt SUS nổi chỉ được kích hoạt sau một trong các hành vi: mở trang đọc chương, vào thư viện đã lưu, lưu sách thành công hoặc duyệt trang đang hiển thị liên tục đủ 120 giây. Phản hồi lưu trigger tương ứng (`reading`, `favorites`, `active_2m`) để có thể kiểm tra ngữ cảnh kích hoạt. Không ghi câu trả lời trước khi người tham gia gửi khảo sát.

Các phản hồi V2 cũ không có trigger được thu theo quy trình SUS ngay sau auth; không gộp chúng vào trung bình SUS của quy trình mới. Dashboard và metrics chỉ tính phản hồi có trigger hợp lệ cho điểm usability hiện hành; export vẫn giữ phản hồi cũ và để trống trigger nhằm bảo toàn dữ liệu nguồn. Khi so sánh, báo cáo riêng các nhóm thu theo quy trình khác nhau và ghi rõ thay đổi này là cập nhật đo lường trong V2.

## Trước buổi thử

1. Chạy pilot, xác nhận form, server, DB replica set, index và endpoint report hoạt động. Test cả mất mạng/khôi phục.
2. Chốt phiên bản giao diện, thiết bị/trình duyệt, hướng dẫn, giới hạn 5 phút và quy tắc hỗ trợ. Ghi version/commit vào phiếu.
3. Chuẩn bị tài khoản đăng nhập và email chưa dùng cho đăng ký. Mọi công việc chuẩn bị nằm ngoài thời gian đo. Không lưu mật khẩu trên phiếu.
4. Chọn tiêu chí người tham gia và số lần đo trước khi thu mẫu. Dùng mã phiếu ẩn danh, không email/tên.
5. Giải thích consent: ghi mã lỗi, thời gian, kết quả; dữ liệu tác vụ giữ 90 ngày; tài khoản là dữ liệu riêng của chức năng auth.
6. Đổi env main-v2, khởi động/build lại, xác nhận bằng report và studyId trên form. Kết thúc các attempt pilot trước khi đổi.
7. Bấm Người tham gia mới khi đổi người; không dùng cùng tab cho hai người mà giữ ID cũ. Không dùng nhiều tab cùng lúc. Logout tài khoản trước tác vụ đăng nhập/đăng ký mới.

## Trong một tác vụ

- Tích consent, bấm Bắt đầu. Form xóa input cũ; server tạo attempt trước khi trả hướng dẫn. Form có thể đã được nhìn thấy trước lúc đo — ghi rõ giới hạn này trong phương pháp.
- Ghi participantId, attemptId, studyId, task lên phiếu. Không ghi token/capability/cookie.
- Không chỉ cách làm trong tác vụ chính thức nếu protocol không cho phép; ghi mọi trợ giúp. Không tự sửa input hộ người tham gia.
- Ghi quan sát có mốc thời gian tương đối: tìm nút lâu, đọc nhãn nhầm, hỏi trợ giúp, dừng suy nghĩ.
- Khi kết thúc, ghi status và lỗi hiển thị. Bấm Kiểm tra/đồng bộ nếu request mất phản hồi. Không gửi lại xác thực khi kết quả chưa rõ.
- Khi thông báo success đã lưu: giữ mã tác vụ, đối chiếu phiếu. Nếu cookie chưa tới vì mất response, kết quả nghiên cứu vẫn là success ở server; đăng nhập ngoài tác vụ nếu muốn dùng website.
- Đóng tác vụ cục bộ sau khi ghi phiếu. Mọi thao tác dọn queue không được hiểu là dữ liệu đã lưu thành công.

## Xử lý sự cố — policy auth-study-v2

| Tình huống | Hành động | Quyết định phân tích chính thức |
|---|---|---|
| Sai email định dạng, mật khẩu, nhập lại nhiều lần | Để người dùng tiếp tục; ghi quan sát | Include nếu quy trình và dữ liệu đầy đủ |
| Sai credential/email trùng vì người dùng tự nhập sai | Ghi nguyên nhân đã quan sát | Include, không tự suy ra người dùng sai chỉ từ mã lỗi |
| Tài khoản chuẩn bị sai/email chuẩn bị đã tồn tại | Dừng, ghi mã phiếu; chuẩn bị lại ngoài tác vụ | Exclude setup_error |
| Người dùng tự bỏ cuộc hoặc hết 5 phút, mạng/thiết bị bình thường | Giữ kết quả abandoned/timeout | Include, vẫn nằm trong mẫu số |
| Mất mạng, lỗi backend, rate limit, request bị hệ thống từ chối | Giữ tab, thử đồng bộ; ghi sự cố và ảnh hưởng | Exclude system_interruption, dù đã phục hồi |
| Không lưu được sự kiện hoặc thiếu dữ liệu/đóng tab bất ngờ không xác định nguyên nhân | Ghi mã tác vụ và dữ liệu còn có | Exclude data_loss; không điền 0 |
| Vi phạm hướng dẫn/được trợ giúp ngoài quy định | Ghi hành vi cụ thể | Exclude protocol_deviation |
| Bắt đầu trùng ngoài quy trình | Giữ dữ liệu, xác định attempt trùng bằng ghi chép | Exclude duplicate_attempt |
| Thao tác kiểm tra của người phát triển lọt vào main | Không xóa lịch sử | Exclude test_data và báo cáo số lượng |

Policy v2 chọn bảo thủ: mọi mẫu có mã lỗi hệ thống hoặc chạm giới hạn 200 sự kiện không được include. Mẫu bị ảnh hưởng nhưng lỗi không ghi vào DB vẫn phải exclude theo quan sát. Không đổi tiêu chí để làm số liệu đẹp hơn. Nếu thay tiêu chí, tạo protocol/đợt mới.

Nếu thử lại sau sự cố, tạo attempt mới sau khi kết thúc/đối chiếu attempt cũ, ghi quan hệ hai mã trong phiếu. Quy định trước thử lại có được tính hay chỉ dùng bổ sung vì hiệu ứng học; không tự chọn lần tốt nhất.

## Duyệt sau buổi thử

1. Lấy JSON, đối chiếu toàn bộ attempts và phiếu, không chỉ success.
2. Chờ ongoing kết thúc/hết hạn. Mẫu mới pending không vào byTask.
3. Dùng review-attempt.mjs include protocol_complete hoặc exclude với lý do và mã phiếu. Script lưu reviewer ID/thời gian/lịch sử, không sửa kết quả gốc.
4. Pilot chỉ dùng rawByTask để đánh giá quy trình. Báo cáo chính thức dùng byTask của main-v2.
5. Báo cáo cả tổng bắt đầu, pending, số loại và lý do; không giấu lỗi hệ thống. Tránh kết luận từ dữ liệu nếu tỷ lệ loại cao.
6. Xuất JSON cùng phiếu trước TTL 90 ngày, lưu theo quy định nghiên cứu của bạn. Bảo vệ file xuất vì vẫn chứa mã định danh nghiên cứu.

## Công thức

Trên mẫu main-v2 đã include, không có sự cố hệ thống, đã kết thúc:
- Completion rate = success / (success + abandoned + timeout) * 100.
- Mean errors/task = tổng sáu mã lỗi tác vụ / số attempts hợp lệ.
- Mean/median successful time chỉ tính success: (endedAt - startedAt)/1000.
- 0 mẫu => null. 0 lỗi chỉ có ý nghĩa khi biết dữ liệu đầy đủ.
- endedAt là mốc server ghi success trong transaction, trước commit/response/render trang chủ; không phải thời gian frontend render xong. Độ trễ và xử lý server nằm trong phép đo.

## Checklist kiểm tra trình duyệt trước main

[ ] Main/pilot hiển thị đúng ID; mismatch env bị từ chối.
[ ] Submit ba trường sai ghi đúng ba lỗi; nhấp nhanh không tạo lượt đồng thời.
[ ] Tắt mạng sau validation, reload cùng tab, bật mạng: queue còn nguyên; eventId không đổi, không đếm lại.
[ ] Mất response bắt đầu rồi bấm lại: chỉ một attempt.
[ ] Mất response auth sau commit: nút kiểm tra xác nhận success; không đăng ký lại.
[ ] DB ghi nghiên cứu lỗi: user/session rollback; mẫu chờ đối chiếu.
[ ] Timeout/dừng: không tự xóa dữ liệu cục bộ; mã tác vụ vẫn nhìn thấy.
[ ] Người mới có mã mới; chưa đóng attempt thì không đổi người được.
[ ] Pending/pilot/system error không vào byTask; include timeout hợp lệ vẫn vào mẫu số.
[ ] Kiểm tra bố cục, bàn phím, aria và trình đọc màn hình trên UI BookEase ghép thực tế.
