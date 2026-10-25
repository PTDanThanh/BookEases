# BookEase CRP — Implementation status (2026-10-21)

## Phạm vi gói cập nhật

Đây là **bản vá từng phần**, không phải xác nhận hoàn thành checklist. Source người dùng cung cấp chỉ gồm các thư mục `app`, `components`, `hooks`, `lib`, `models`, `services`, `data`; **không có `package.json`, `tsconfig.json`, `.env`**, vì vậy chưa thể chạy `npm run build`/TypeScript check hay E2E trên bản ZIP này.

### Đã sửa trong source

1. `components/auth/auth-form.tsx`: thay ba lựa chọn phiên bản/nhóm/task set bằng **Nhóm A/B + Giai đoạn 1/2**. Phiên bản được suy ra theo ma trận: Group A = V1/Set A → V2/Set B; Group B = V2/Set A → V1/Set B. Người tham gia không phải tự hiểu V1/V2 hoặc Set A/B. Nhóm và giai đoạn vẫn cần người điều phối cung cấp; chưa có cơ chế cấp phát từ server.
2. `app/(main)/home/intro.tsx`: thử `/api/books/recommended` trước, chỉ dùng tiêu đề cá nhân hóa khi có sách thực sự. Nếu không có gợi ý hoặc chưa đăng nhập thì quay về `/api/books`. Không thay carousel.
3. `components/research/dashboard-controls.tsx`: cho phép xem cả V1/V2 và lọc độc lập `uiVersion`, `orderGroup`, `taskSet`, `participantId`, `researchSessionId`; xuất CSV/Excel giữ nguyên bộ lọc hiện hành thay vì ép Set A/B.
4. `components/research/paired-comparison.tsx`, `dashboard.tsx`: thống kê mô tả V1/V2 trên tập người có dữ liệu ở cả hai phiên bản; cảnh báo không coi đây là kiểm định ghép cặp theo từng tác vụ.
5. `app/api/research/tasks/route.ts`, `models/TaskAttempt.ts`: cho phép tạo attempt cho `preferences`, `search_filter_save`, `reading_goal` ngoài `login/register`. Có action `complete` cho 3 tác vụ này; login/register vẫn do backend auth hoàn thành. **Chưa nối các thao tác UI thực tế với action start/complete; không dùng action complete như bằng chứng đã hoàn thành tác vụ nếu chưa có xác minh server.**

### Chưa hoàn thành / cần kiểm tra

- **FAIL / NOT VERIFIED**: Các trang preferences, tìm kiếm/lọc/lưu sách, mục tiêu đọc chưa được nối với tracking cho từng tác vụ. API `complete` mới chỉ xác thực capability và trạng thái; chưa xác minh điều kiện thành công nghiệp vụ. Cần thiết kế server-side task verification trước khi dùng để thu thập mẫu thật.
- **NOT VERIFIED**: Luồng chuyển giai đoạn và ghép participant xuyên thiết bị/trình duyệt. Hook hiện lưu participant trong `sessionStorage` — chỉ bền trong tab/phiên tương ứng, không đảm bảo qua máy khác.
- **NOT VERIFIED**: V1 chưa có code trong bản ZIP; Intro cá nhân hóa chưa có điều kiện V2-only nên không được xem là thử nghiệm V1/V2 hoàn chỉnh. Cần ràng buộc version ở server hoặc phiên nghiên cứu trước khi mở mẫu thật.
- **NOT VERIFIED**: CSRF/`APP_ORIGIN` trên deployment; quyền quản trị tất cả API; tính đầy đủ và tính đúng của CSV/XLSX; dữ liệu log không chứa PII; retry/recovery end-to-end.
- **NOT VERIFIED**: TypeScript build, unit/integration/E2E test vì thiếu cấu hình dự án và database test.
- Dashboard comparison hiện là mô tả số lượt theo người có cặp, không phải so sánh chuẩn hóa theo Set A/B và từng bước. Không diễn giải kết quả cuối cùng.

## Hướng dẫn tích hợp

1. Sao lưu project; chép file từ gói cập nhật đúng đường dẫn tương ứng.
2. Cài dependencies theo project gốc, chạy `npx tsc --noEmit`, linter và build; khắc phục lỗi nếu có.
3. Dùng MongoDB replica set/Atlas trong môi trường test; bật RESEARCH_ENABLED và NEXT_PUBLIC_RESEARCH_ENABLED; cấu hình APP_ORIGIN đúng origin thực tế.
4. Test 4 tổ hợp Group A phase 1/2 và Group B phase 1/2, đối chiếu bản ghi `uiVersion`, `orderGroup`, `taskSet`, `participantId`, `researchSessionId`.
5. Test V2 có 3 thể loại yêu thích, chưa đăng nhập, không có sách khớp, lỗi mạng; Intro phải hiển thị fallback phù hợp.
6. Test export và đối chiếu từng event với DB. Chưa thu thập mẫu thật khi các mục chưa xác minh còn tồn tại.

## Quy tắc nghiên cứu

Set A/B dùng cấu trúc nhiệm vụ tương đương nhưng dữ liệu khác nhau; Group A: V1 + Set A → V2 + Set B, Group B: V2 + Set A → V1 + Set B. Một `participantId` dùng để ghép cùng người tham gia; việc tạo tài khoản mới hai lần cần hai account test khác nhau. Không thu thập email/mật khẩu thật trong log nghiên cứu.
