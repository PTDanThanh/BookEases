# Thay đổi v2

- studyConfig kiểm tra cặp cohort/main-pilot và studyId v2; mặc định main-v2.
- TaskAttempt thêm cohort, protocolVersion, startRequestId, review và reviewHistory; index startRequestId unique sparse, giữ tương thích dữ liệu cũ.
- Start request có ID/token tạo trước khi gửi, lưu tab để retry cùng tác vụ; server upsert và xác nhận lại cùng ID.
- Error queue lưu sessionStorage trước khi gửi, retry giữ eventId, server xác nhận sự kiện trùng kể cả sau kết thúc.
- Khóa submit ngay trước validation/flush; không cho xác thực tiếp khi queue chưa đồng bộ.
- Không tự xóa attempt khi deadline hết; status API khôi phục trạng thái sau mất response/reload.
- Auth nghiên cứu dùng MongoDB transaction cho User/Session/success; lỗi ghi research rollback auth. Khác v1: không cho auth nghiên cứu thành công độc lập khi ghi success thất bại.
- Credentials rejection báo researchRecorded=false nếu ghi lỗi thất bại; UI ghi sự cố hệ thống và báo đối chiếu.
- Có mã participant/attempt trên form, nút người mới, nút đối soát và đóng cục bộ. Không có dashboard.
- Report phân biệt rawByTask và byTask chính thức; pending, pilot, legacy, excluded, có system error/chạm 200 sự kiện không vào byTask.
- Script review có admin check, lý do cố định, mã phiếu ẩn danh và lịch sử quyết định.
- Phiếu quan sát và policy loại sự cố hệ thống có sẵn trong docs.

## File code thay đổi/thêm

src/components/auth/auth-form.tsx
src/hooks/use-task-study.ts
src/lib/auth/handlers.ts
src/services/auth.service.ts
src/lib/research/server.ts
src/lib/research/config.ts (mới)
src/lib/research/analysis.ts (mới)
src/app/api/research/tasks/route.ts
src/app/api/research/report/route.ts
src/models/TaskAttempt.ts
src/types/auth.ts
scripts/create-indexes.mjs
scripts/review-attempt.mjs (mới)
tests/core.test.ts
tests/integration.test.ts
.env.example
README.md / VALIDATION.md / docs/*

Không thêm dependency ứng dụng. Các hạn chế chưa giải quyết tuyệt đối: mất tab/storage trước khi flush, dữ liệu client có thể bị sửa, lỗi chưa ghi được khi mất kết nối hoàn toàn. Pending + đối soát bắt buộc tránh tự đưa mẫu đó vào phân tích; không khẳng định mọi sự kiện luôn được cứu.
