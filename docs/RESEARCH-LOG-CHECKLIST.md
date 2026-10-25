# BookEase — Tổng quan dự án và trạng thái triển khai

> Tài liệu bàn giao mô tả phạm vi và trạng thái có thể xác nhận từ mã nguồn, cấu hình và kiểm thử hiện có. Các nội dung chưa có bằng chứng triển khai được ghi rõ là chưa triển khai hoặc cần xác minh, không mặc định là đã hoàn thành.

## 1. Tổng quan dự án — Project Overview

**Tên:** BookEase  
**Loại sản phẩm:** Ứng dụng web đọc sách có tài khoản người dùng, thư viện sách và công cụ nghiên cứu trải nghiệm.

BookEase hướng tới việc giúp người đọc tìm, mở và đọc sách trực tuyến trong một giao diện đơn giản; người dùng có thể đăng ký/đăng nhập và lưu sách yêu thích. Song song, dự án có một luồng nghiên cứu để đánh giá trải nghiệm đăng nhập/đăng ký giữa các phiên bản giao diện V1/V2.

**Vấn đề cần giải quyết**

- Người đọc cần một nơi tập trung để khám phá sách, xem thông tin và đọc nội dung theo chương.
- Người dùng cần đăng nhập để sử dụng các chức năng gắn với tài khoản như thư viện yêu thích.
- Nhóm nghiên cứu cần dữ liệu có cấu trúc về các lượt thử đăng nhập/đăng ký, lỗi, hoàn thành, trợ giúp và phản hồi usability thay vì chỉ dựa vào ghi chú thủ công.

**Giá trị mang lại**

- Tổ chức hành trình từ duyệt sách tới đọc sách trong cùng ứng dụng.
- Lưu trạng thái yêu thích theo tài khoản.
- Cung cấp dữ liệu nghiên cứu có metadata, sự kiện, bộ lọc, metrics và CSV để hỗ trợ đánh giá quy trình auth.

## 2. Mục tiêu và phạm vi — Objectives & Scope

### Mục tiêu chính

1. Cung cấp trải nghiệm web đọc sách và quản lý sách yêu thích.
2. Hỗ trợ đăng ký, đăng nhập, phiên đăng nhập và vai trò reader/admin.
3. Thu thập, xem xét và phân tích dữ liệu nghiên cứu cho tác vụ đăng nhập/đăng ký.
4. Bảo vệ dữ liệu xác thực và tránh ghi dữ liệu nhạy cảm không cần thiết vào research logs.

### Trong phạm vi hiện tại

- Trang chủ và các trang nội dung sách.
- Đọc sách theo chương, có điều hướng trạng thái trang/chương.
- Đăng ký, đăng nhập, đăng xuất, kiểm tra/refresh phiên.
- Lưu, bỏ lưu và xem danh sách yêu thích.
- Luồng nghiên cứu auth: consent/bắt đầu lượt, theo dõi sự kiện, đối soát trạng thái, đánh giá SUS.
- Dashboard Research Logs có phân quyền, lọc, metrics, timeline, review và tải CSV.
- Script hỗ trợ nhập sách/xử lý nội dung; các script nhập nằm trong `scripts/`.

### Ngoài phạm vi hoặc chưa xác nhận

- Xuất XLSX chưa được triển khai; hiện có CSV.
- Chưa có kiểm thử export end-to-end đối chiếu HTTP download với MongoDB test database.
- Tài liệu/mã nguồn hiện xem xét nghiên cứu usability cho đăng nhập/đăng ký; không nên suy rộng kết quả thành đánh giá usability cho toàn bộ chức năng đọc sách.
- Thanh toán, gói thuê bao, bình luận/xã hội và ứng dụng native không nằm trong phạm vi đã xác nhận của tài liệu này.
- Nguồn bản quyền, quy trình cấp phép và quy mô dữ liệu sách cần được xác nhận riêng trước khi vận hành thương mại.

## 3. Đối tượng sử dụng và vai trò — Users & Roles

| Nhóm | Vai trò/quyền | Tình trạng |
|---|---|---|
| Khách chưa đăng nhập | Xem các trang công khai và nội dung được mở công khai; được chuyển tới đăng nhập khi cần chức năng yêu cầu tài khoản | Luồng UI/API auth hiện có |
| Reader | Đăng ký/đăng nhập; đọc sách; quản lý danh sách yêu thích | Vai trò mặc định trong model người dùng |
| Admin/người nghiên cứu | Đăng nhập qua lối quản trị không cần bắt đầu lượt nghiên cứu; vào dashboard hiện có tại `/admin/research`; lọc/xuất báo cáo, duyệt lượt và ghi sự kiện quan sát/trợ giúp | API đăng nhập quản trị chỉ cấp phiên nếu tài khoản đã xác thực có role `admin`; dashboard và API nghiên cứu được bảo vệ bằng quyền admin |
| Người tham gia nghiên cứu | Đồng ý tham gia, bắt đầu tác vụ auth, tạo sự kiện theo luồng nghiên cứu và gửi SUS sau lượt | Được xác thực cho lượt nghiên cứu bằng capability; không đồng nghĩa với quyền admin |

Phân quyền API vẫn là điểm cần kiểm thử trên môi trường triển khai thực tế. Không chia sẻ capability, cookie phiên hoặc thông tin xác thực trong phiếu quan sát hay file export.

## 4. Tính năng chính — Key Features

### Trải nghiệm đọc sách

- **Khám phá/trang chủ:** cung cấp các khu vực giới thiệu và truy cập bộ sưu tập.
- **Kho sách và trang chi tiết:** dẫn người dùng đến thông tin sách và nội dung đọc.
- **Trình đọc theo chương:** mở chương bằng slug, hỗ trợ khôi phục trang/vị trí đọc qua tham số điều hướng hiện có.
- **Nhập dữ liệu sách:** có các script riêng trong `scripts/` để import một số đầu sách và xử lý dữ liệu. Đây là công cụ vận hành/dev, không phải bằng chứng về một pipeline đồng bộ tự động đang chạy.

### Tài khoản và yêu thích

- **Đăng ký/đăng nhập/đăng xuất:** API auth quản lý tài khoản và phiên.
- **Làm mới/kiểm tra phiên:** client dùng API auth tương ứng để kiểm tra trạng thái và duy trì phiên.
- **Thư viện yêu thích:** thêm/bỏ sách và xem danh sách tại `/save`; quan hệ yêu thích gắn với user và book, không sao chép nội dung sách.
- **Vai trò:** model user hỗ trợ `reader` và `admin`; reader là vai trò mặc định.

### Research Logs

- **Metadata lượt thử:** participant, research session, phiên bản V1/V2, nhóm thứ tự, Task Set A/B, task, study/cohort.
- **Sự kiện và mốc thời gian:** task start/completion/abandon/timeout, validation, sai thao tác, quay lại, lỗi, phục hồi, retry, trợ giúp moderator và usability response.
- **Survey:** SUS 10 câu, thang 1–5, chấm điểm 0–100 theo công thức SUS.
- **Dashboard:** xem danh sách lượt, event timeline, trạng thái/review và kết quả metrics.
- **Bộ lọc:** phiên bản, nhóm thứ tự, Task Set, participant ID, session ID, task ID và khoảng ngày UTC.
- **Review:** admin duyệt include/exclude và ghi lý do; báo cáo phân biệt dữ liệu raw với mẫu chính thức theo policy hiện có.
- **Export:** tải CSV đã lọc, gồm metadata, timestamps, trạng thái, lỗi, hỗ trợ, SUS và JSON event/error; giới hạn 10.000 lượt mỗi lần xuất.

## 5. Quy trình hoạt động — User Flow / Business Flow

### Hành trình đọc sách

```mermaid
flowchart LR
    A[Trang chủ] --> B[Kho sách / danh sách]
    B --> C[Trang chi tiết sách]
    C --> D[Đọc theo chương]
    C --> E{Đã đăng nhập?}
    E -- Có --> F[Lưu hoặc bỏ lưu yêu thích]
    E -- Chưa --> G[Đăng nhập / đăng ký]
    G --> F
    F --> H[Thư viện yêu thích /save]
```

### Luồng nghiên cứu đăng nhập/đăng ký

```mermaid
flowchart TD
    A[Admin chuẩn bị study và participant] --> B[Người tham gia đồng ý]
    B --> C[Bắt đầu task: server tạo attempt]
    C --> D[Thực hiện đăng nhập hoặc đăng ký]
    D --> E[Client/server ghi event và lỗi]
    E --> F{Task kết thúc?}
    F -- Chưa / mất phản hồi --> G[Kiểm tra trạng thái và đồng bộ queue]
    G --> D
    F -- Thành công, bỏ dở hoặc timeout --> H[Gửi SUS]
    H --> I[Admin xem timeline, lọc và review]
    I --> J[Dashboard metrics / tải CSV]
```

**Quy trình vận hành nghiên cứu:** chốt study/cohort và protocol trước khi thu mẫu; dùng mã participant ẩn danh; chuẩn bị tài khoản test ngoài thời gian đo; ghi lại hỗ trợ/sự cố; đối soát attempt và phiếu quan sát; review include/exclude theo protocol; xuất và lưu dữ liệu trước thời hạn lưu trữ. Chi tiết thao tác nằm trong [RESEARCH-PROTOCOL-v2.md](./RESEARCH-PROTOCOL-v2.md) và [OBSERVATION-FORM-v2.md](./OBSERVATION-FORM-v2.md).

## 6. Công nghệ và kiến trúc — Tech Stack & Architecture

### Công nghệ đã xác nhận

- **Web framework:** Next.js 16.3.5, App Router.
- **UI:** React 19.2.8, TypeScript, Tailwind CSS 4, Lucide icons.
- **Backend:** Next.js Route Handlers chạy trên Node.js; một số route auth/favorites hiện là JavaScript.
- **Database/ODM:** MongoDB với Mongoose 9.
- **Auth/security libraries:** `jose` cho token; API auth quản lý cookie/refresh session; validation có dùng Zod.
- **HTTP client:** Axios.
- **Nội dung/media:** các package `epub2`, `pdf-parse`, `cheerio`, cùng thư viện page flip. README mô tả tích hợp TTSforFree.
- **Kiểm thử Research Logs:** Node test runner với test `.mjs`.

### Sơ đồ thành phần

```mermaid
flowchart LR
    U[Browser / React UI] -->|Pages, server rendering| N[Next.js App Router]
    U -->|HTTP API| R[Route Handlers]
    R --> A[Auth, validation, authorization]
    R --> M[Mongoose models]
    M --> DB[(MongoDB)]
    N --> M
    N -. optional TTS request .-> T[TTSforFree]
    S[Import / extraction scripts] --> DB
    R --> RL[Research attempts, events, reports]
    RL --> DB
```

### Data flow and boundaries

- Browser UI calls Route Handlers for auth, books, favorites and research actions.
- Server-side route handlers validate input and permissions, then read/write MongoDB through Mongoose or the existing MongoDB helper.
- Research attempt/event data is stored separately from auth credentials. Error events should contain codes/field names, not raw passwords or form values.
- TTSforFree credentials are server-side environment variables per README; do not expose them with a `NEXT_PUBLIC_` prefix.

## 7. Tích hợp và phụ thuộc — Integrations & Dependencies

| Dịch vụ/phụ thuộc | Vai trò/dữ liệu trao đổi | Cấu hình/yêu cầu |
|---|---|---|
| MongoDB | Lưu user, session, books, favorites và TaskAttempt/research events | `MONGODB_URI`; cấu hình mạng/quyền DB phù hợp. Một số flow nghiên cứu dùng transaction nên môi trường cần hỗ trợ transaction/replica set theo research protocol |
| TTSforFree | Dịch vụ text-to-speech của trình đọc theo README | `TTSFORFREE_API_KEY`, `TTSFORFREE_VOICE`; giữ ở server, không công khai ra client |
| Nguồn/import sách | Script import, parse EPUB/PDF/HTML tùy script | Kiểm tra điều khoản nguồn, tính toàn vẹn và quyền sử dụng nội dung trước khi import/phát hành |
| Next.js/Node runtime | Render UI và chạy API routes | Dùng phiên bản Node tương thích với Next.js và các package trong lockfile |

**Các biến môi trường quan trọng được tài liệu hóa:** `MONGODB_URI`, `AUTH_ACCESS_TOKEN_SECRET`, `TTSFORFREE_API_KEY`, `TTSFORFREE_VOICE`; tùy URL triển khai có thể cần `NEXT_PUBLIC_SITE_URL`. Không ghi giá trị bí mật vào repo hoặc tài liệu bàn giao.

**API nội bộ chính**

| Nhóm | Route |
|---|---|
| Auth | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/refresh` |
| Books | `/api/books` |
| Favorites | `/api/favorites`, `/api/favorites/[bookId]` |
| Research | `/api/research/tasks`, `/api/research/events`, `/api/research/usability`, `/api/research/report`, `/api/research/export`, `/api/research/review` |

Định dạng request/response chi tiết cần được đối chiếu trực tiếp với Route Handlers tương ứng trước khi tích hợp hệ thống bên ngoài. Hiện tài liệu này không khẳng định có API public/stable cho đối tác.

## 8. Tiến độ và kế hoạch — Status & Roadmap

### Trạng thái hiện tại

- [x] Ứng dụng BookEase có các trang đọc sách, auth, yêu thích và các API tương ứng trong repository.
- [x] Research attempt ghi metadata nghiên cứu, lifecycle/event và kết quả.
- [x] Có SUS 10 câu gắn với lượt đã kết thúc.
- [x] Có dashboard admin, filters, event timeline, review và metrics.
- [x] Có CSV export cùng bộ lọc dashboard và giới hạn số bản ghi.
- [x] Production build đã chạy thành công sau các sửa lỗi TypeScript.
- [x] `npm run test:research-flow`: 9/9 test thành công tại lần xác minh gần nhất.
- [x] `git diff --check` thành công.
- [ ] XLSX export.
- [ ] Integration test tải CSV qua HTTP và đối chiếu với MongoDB test database.
- [ ] Kiểm thử thủ công toàn bộ luồng trên trình duyệt thực với cấu hình DB/TTS của môi trường đích.
- [ ] Rà soát quyền truy cập, TTL/lưu trữ, backup, giám sát và quy trình vận hành production.

### Roadmap đề xuất

1. **Hoàn thiện kiểm chứng Research Logs:** thêm test API/database integration, đối chiếu file tải về với nguồn; kiểm thử filter UTC và quyền admin.
2. **Hoàn thiện format bàn giao:** nếu đối tác cần workbook, triển khai XLSX và kiểm thử nội dung/escaping; nếu không, giữ CSV làm format chính thức và cập nhật yêu cầu.
3. **Pilot có kiểm soát:** xác nhận study ID, protocol, replica set/index, thiết bị/trình duyệt và quy trình xử lý sự cố trước khi thu mẫu main.
4. **Production readiness:** kiểm tra secrets, quyền DB, backup/restore, logging/monitoring, retention, nội dung sách và khả năng phục hồi lỗi tích hợp.
5. **Đánh giá sau pilot:** rà soát dữ liệu legacy/pending/excluded và chỉ đưa mẫu vào phân tích theo protocol đã chốt trước khi xem kết quả.

### Checklist Research Logs chi tiết

#### Log cần thu thập

- [x] Gắn `participant_id`, `session_id`, V1/V2, nhóm thứ tự, Task Set A/B và `task_id` cho mỗi lượt thử.
- [x] Ghi `task_started`, `task_completed`, `task_abandoned` và timestamps.
- [x] Ghi `validation_failed`, `wrong_action`, `navigation_back` và quy tắc đếm lỗi.
- [x] Ghi `error_detected`, `error_recovered`, `retry_action`, thời gian sửa lỗi và ID lỗi liên kết.
- [x] Ghi `moderator_help` và trạng thái có/không cần hỗ trợ.
- [x] Thu usability response dùng SUS cùng thang đo sau mỗi lượt nghiên cứu đã kết thúc.
- [x] Không ghi mật khẩu hoặc giá trị nhạy cảm từ form vào event log.

#### Xem và xuất log

- [x] Có trang Research Logs được bảo vệ bằng phân quyền admin.
- [x] Xem sự kiện theo participant/session/task và hiển thị event timeline.
- [x] Lọc theo V1/V2, nhóm thứ tự, Task Set A/B, participant/session/task ID và ngày UTC.
- [x] Hiển thị error rate, completion rate/time, recovery rate/time, SUS và số lượt có trợ giúp.
- [x] Hiển thị hoặc mô tả cách tính các metrics; chỉ số sử dụng lượt terminal theo policy hiện tại.
- [x] Xuất CSV gồm định danh nghiên cứu, phiên bản, task, timestamps, sự kiện và kết quả.
- [x] Kiểm thử serializer CSV bằng dữ liệu nguồn mẫu, gồm event/error JSON, SUS, timestamps và formula injection.
- [ ] Xuất XLSX.
- [ ] Kiểm thử download end-to-end bằng cách so sánh response file với dữ liệu MongoDB thực tế.

### Quy ước tính metrics

- `eventCount` là tổng số sự kiện; `errorCount` là số lỗi được đếm.
- Tỷ lệ lỗi = số lượt terminal có ít nhất một lỗi được đếm / tổng số lượt terminal.
- Completion rate = số lượt success / tổng số lượt terminal.
- Thời gian hoàn thành trung bình chỉ tính lượt success.
- Recovery rate = số lỗi phát hiện đã phục hồi có liên kết / tổng số lỗi phát hiện.
- Thời gian phục hồi là chênh lệch server timestamp giữa `error_detected` và `error_recovered` có cùng `relatedErrorId`.
- SUS là trung bình điểm của các phản hồi đã gửi; mỗi lượt thử là một đơn vị phản hồi.
- Lượt đang chạy chưa hết hạn không thuộc mẫu số terminal; lượt quá hạn được tính timeout.
- `wrong_action` được tính là lỗi; `navigation_back` được ghi nhận nhưng không tự động tính là lỗi. `validation_failed` không cộng trùng nếu đã liên kết với lỗi tương ứng.

### Giới hạn và lưu ý

- CSV export bị giới hạn 10.000 lượt mỗi lần.
- Serializer CSV đã được kiểm thử với dữ liệu mẫu; chưa có xác minh end-to-end trên MongoDB đang chạy.
- Không có XLSX ở trạng thái hiện tại.
- Dữ liệu legacy có thể thiếu metadata/event mới; cần phân loại thay vì coi dữ liệu thiếu là 0.
- Không thể đảm bảo client event luôn được lưu nếu mất tab/storage hoặc mất kết nối trước khi đồng bộ; attempt pending và quy trình đối soát là cần thiết.
- ESLint lần kiểm tra liên quan trước đây không có lỗi nhưng còn cảnh báo React Hook dependency tại `components/auth/study-sync.tsx`.

### Các lệnh xác minh gần nhất

```bash
npm run build
npm run test:research-flow
npx eslint components/auth/study-sync.tsx lib/research/filters.ts app/api/research/report/route.ts app/api/research/export/route.ts
git diff --check
```

Các kết quả trên phản ánh lần chạy trong môi trường phát triển tại thời điểm cập nhật; cần chạy lại trong CI/môi trường bàn giao nếu code hoặc cấu hình thay đổi.

## Tài liệu liên quan

- [Quy trình nghiên cứu auth v2](./RESEARCH-PROTOCOL-v2.md)
- [Phiếu quan sát auth v2](./OBSERVATION-FORM-v2.md)
- [Các thay đổi research v2](./CHANGES-v2.md)
- [Các khoảng trống research logs](./RESEARCH-LOG-GAPS-v2.md)
- [Luồng yêu thích](./favorites-flow.md)
- [README cấu hình và chạy dự án](../README.md)
