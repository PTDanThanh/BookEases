# Luồng lưu sách yêu thích

Chức năng yêu thích lưu quan hệ giữa tài khoản hiện tại và một cuốn sách. Dữ
liệu nội dung sách và audio vẫn được lấy từ các nguồn hiện có; bộ sưu tập yêu
thích không tạo bản sao của chúng.

## Các thành phần

- `components/ui/favorite-book-button.tsx`: tải trạng thái yêu thích, hiển thị
  nút lưu/bỏ lưu và gọi API.
- `app/api/favorites/[bookId]/route.js`: đọc trạng thái, thêm hoặc xóa quan hệ
  yêu thích của một cuốn sách.
- `app/api/favorites/route.js`: lấy các sách đã lưu của tài khoản.
- `components/ui/favorites-library.tsx`: hiển thị danh sách trên trang `/save`
  và cho phép bỏ lưu.
- `components/auth/auth-form.tsx`: xử lý tham số quay lại sau đăng nhập hoặc
  đăng ký.
- `lib/bookease/auth.js`: lấy tài khoản hiện tại từ cookie phiên đã xác thực.
- `lib/bookease/db.js`: tạo chỉ mục MongoDB bảo đảm mỗi tài khoản chỉ lưu một
  lần cho mỗi cuốn sách.

## Lưu hoặc bỏ lưu từ trang sách

1. Nút yêu thích nhận `bookId` của sách và gửi `GET /api/favorites/:bookId` để
   tải trạng thái hiện tại.
2. API yêu cầu phiên đăng nhập bằng `requireUser()`. Khi có phiên hợp lệ, nó
   dùng ID của tài khoản trong phiên cùng `bookId` để tra cứu.
3. Nếu API trả về `401`, nút trở thành liên kết đăng nhập với tham số `next`,
   ví dụ `/login?next=%2Fbooks%2Fmac-ke-thien-ha`.
4. Sau khi xác thực thành công, form kiểm tra `next` là đường dẫn tương đối
   cùng nguồn trước khi điều hướng. Nếu không có đường dẫn hợp lệ, hành vi quay
   về mặc định theo vai trò tài khoản được giữ nguyên.
5. Với tài khoản đã đăng nhập, nút hiển thị **“Lưu sách”** hoặc **“Đã lưu”**.
   Bấm nút sẽ gửi:
   - `POST /api/favorites/:bookId` để thêm quan hệ.
   - `DELETE /api/favorites/:bookId` để xóa quan hệ.
6. Khi thao tác thành công, trạng thái nút được cập nhật. Nếu phiên hết hạn,
   Axios client thử làm mới phiên theo cơ chế xác thực hiện có.

## Dữ liệu MongoDB

Quan hệ được lưu trong collection `bookease_favorites`, gồm hai trường tham
chiếu:

```js
{
  userId: ObjectId, // ID tài khoản lấy từ phiên đăng nhập
  bookId: ObjectId, // ID sách
}
```

Không ghi bản sao tiêu đề, mô tả, ảnh bìa, chương hay audio vào collection
này. API kiểm tra sách tồn tại trước khi thêm quan hệ. Chỉ mục duy nhất
`{ userId: 1, bookId: 1 }` ngăn bản ghi trùng khi gửi nhiều yêu cầu cùng lúc.

`POST` dùng thao tác upsert để lời gọi lặp lại vẫn an toàn; `DELETE` xóa quan
hệ tương ứng và không tác động đến sách hoặc dữ liệu audio.

## Trang `/save`

Trang chờ `AuthProvider` kiểm tra phiên đăng nhập trước khi tải danh sách. Nếu
đã xác thực, giao diện gửi `GET /api/favorites`; API lọc quan hệ theo tài khoản
trong phiên, sau đó join với collection `books` để lấy thông tin cần hiển thị.
Phản hồi chỉ gồm các trường sách cần cho giao diện; nội dung chương và audio
không được sao chép vào quan hệ yêu thích. Danh sách được tạo lại theo ID người
dùng hiện tại, nhờ đó trạng thái trang được làm mới khi chuyển từ khách sang
tài khoản đã đăng nhập hoặc khi đổi tài khoản.

Nếu chưa đăng nhập, trang hiển thị lời nhắc đăng nhập với
`/login?next=%2Fsave`. Sau khi đăng nhập hoặc đăng ký, người dùng quay lại
`/save`. Nếu danh sách có sách, người dùng có thể mở trang chi tiết hoặc bỏ lưu
sách ngay trên danh sách.

## Bảo mật và xử lý lỗi

- API không đọc `userId` từ body, query string hay tham số do trình duyệt gửi;
  danh tính luôn lấy bằng `requireUser()` từ phiên đăng nhập.
- API thao tác ghi kiểm tra nguồn request bằng `checkOrigin()`.
- `bookId` phải có định dạng MongoDB ObjectId; mã sai trả về lỗi yêu cầu và
  sách không tồn tại trả về `404`.
- Đường dẫn `next` chỉ được dùng nếu là đường dẫn cùng nguồn, tránh chuyển
  hướng đến website bên ngoài.
- Lỗi API được trả về theo định dạng chung của `lib/bookease/auth.js`; giao
  diện hiển thị lỗi thay vì giả định thao tác đã thành công.
