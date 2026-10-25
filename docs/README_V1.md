# BookEase V1 Standard – Mobile-first patch

## Mục tiêu
V1 dùng giao diện tối giản, responsive cho điện thoại, không có carousel/Intro cá nhân hóa. Dùng chung API, cơ sở dữ liệu và các chức năng lưu sách của V2. Set A/B cho phép tự chọn sách; lọc thể loại là tùy chọn.

## Cài đặt
1. Sao lưu hoặc commit source hiện tại trước khi áp dụng.
2. Chép **toàn bộ nội dung** ZIP vào thư mục gốc dự án (nơi có package.json), giữ nguyên cấu trúc thư mục. Các file hiện tại được ghi đè gồm `app/(main)/layout.tsx`, `app/(main)/page.tsx`, `app/(main)/home/page.tsx`, `app/(main)/warehouse/page.tsx`, `app/(main)/preferences/page.tsx`, `components/auth/auth-form.tsx`. File gốc của kho sách và sở thích được sao chép thành `components/v1/original-*.tsx` để V2 tiếp tục sử dụng.
3. `node --test tests/v1-mobile.test.mjs`
4. `npx tsc --noEmit` (nếu dự án đã có tsconfig) và `npm run build`.
5. `npm run dev`, mở bằng điện thoại hoặc DevTools ở độ rộng 320px, 375px, 430px, 768px.

## Kiểm tra luồng
- Group A / giai đoạn 1 → V1 – Set A; Group B / giai đoạn 1 → V2 – Set A.
- Group A / giai đoạn 2 → V2 – Set B; Group B / giai đoạn 2 → V1 – Set B.
- V1 `/home` và `/warehouse`: tìm kiếm, lọc tùy chọn, mở chi tiết sách, lưu, xem `/save`.
- V1 `/preferences`: chọn ít nhất 3 thể loại và lưu, chuyển về `/home`.
- V2: xác nhận home/warehouse/preferences vẫn là UI cũ.
- Kiểm tra đăng nhập/đăng xuất, thử tài khoản riêng cho từng giai đoạn, dữ liệu MongoDB, dashboard và log.

## Giới hạn quan trọng
- Đây là **bản giao diện V1 mobile-first bước đầu**, chưa kiểm chứng build trên máy của bạn, chưa thử với database thật.
- Chế độ V1/V2 hiện lấy từ `sessionStorage` sau khi người điều phối chọn nhóm/giai đoạn ở form nghiên cứu; đây là **điều phối phía trình duyệt, không phải khóa phiên bản đã xác thực từ server**. Không dùng làm nguồn tin cậy cho phân tích chính thức. Cần lưu assignment bất biến ở server gắn với researchSessionId và user, chống tự sửa/chuyển phiên bản và ghi log đúng phiên bản.
- Các trang chi tiết sách, thư viện, mục tiêu đọc và biểu mẫu đăng ký vẫn sử dụng component hiện tại; chưa tách triệt để V1/V2. V2 guidance trong component dùng chung có thể xuất hiện ở V1. Cần audit trước khi nghiên cứu chính thức.
- Không có package.json/tsconfig/env trong source ZIP ban đầu, nên không thể xác nhận TypeScript build tại đây.
- Không có tính năng đặt mục tiêu đọc mới trong patch; nếu tác vụ bắt buộc, cần triển khai đồng đều ở cả V1 và V2.
- Bài test là kiểm tra cấu trúc; không thay thế E2E trên điện thoại và xác minh nghiên cứu.
