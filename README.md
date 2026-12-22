# marginla domains — Domain Galaxy · Hunter Radar · Buyer Match

Web quảng bá portfolio tên miền của marginla, săn tên miền tiềm năng và tìm buyers.
Giao diện 3D (địa cầu hologram, radar quét, mạng lưới buyer match), song ngữ VI/EN.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Toàn bộ front-end, mở trực tiếp cũng chạy (static) |
| `api/offer.js` | POST nhận đề nghị mua tên miền, lưu Postgres, báo Telegram |
| `api/rdap.js` | GET `?domain=` tra RDAP (trạng thái, ngày hết hạn, registrar), có cache |
| `api/scan.js` | Cron hằng ngày quét watchlist qua RDAP/DNS, chấm điểm, lưu cơ hội |
| `db/schema.sql` | Schema Postgres + seed 19 tên miền hiện tại |
| `vercel.json` | Lịch cron cho `/api/scan` (01:00 UTC mỗi ngày) |
| `.env.example` | Mẫu biến môi trường |

## Chạy ngay không cần backend

Mở `index.html` bằng trình duyệt hoặc deploy static lên Vercel/GitHub Pages.
Portfolio, radar kiểm tra DNS trực tiếp, buyer match, CRM và watchlist (localStorage)
đều hoạt động. Chỉ có form Make Offer là dùng fallback Telegram/email khi chưa có backend.

## Deploy đầy đủ lên Vercel (miễn phí)

1. **Tạo database Postgres miễn phí**: vào [neon.tech](https://neon.tech) hoặc [supabase.com](https://supabase.com),
   tạo project, copy connection string (`postgres://...`).
2. **Tạo bảng**: mở SQL editor của Neon/Supabase, dán toàn bộ `db/schema.sql` và chạy.
3. **Deploy lên Vercel**: import repo này vào [vercel.com](https://vercel.com) (framework: Other,
   không cần build command). Vercel tự nhận `index.html` + thư mục `api/`.
4. **Khai báo biến môi trường** trong Vercel → Settings → Environment Variables
   (xem `.env.example`):
   - `DATABASE_URL` — connection string ở bước 1
   - `CRON_SECRET` — chuỗi bí mật dài ngẫu nhiên (Vercel Cron tự gửi kèm header)
   - `SCAN_WATCHLIST` — danh sách tên miền radar quét mỗi ngày, cách nhau bằng dấu phẩy
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — tuỳ chọn, để nhận báo offer/cơ hội qua Telegram
     (tạo bot qua @BotFather, lấy chat id qua @userinfobot)
5. **Redeploy** sau khi thêm biến môi trường. Kiểm tra:
   - Gửi thử một offer trên trang → xem bảng `offers` trong database.
   - Mở `https://<domain-cua-ban>/api/rdap?domain=marginla.xyz` → thấy JSON trạng thái.
   - Cron `/api/scan` tự chạy 01:00 UTC mỗi ngày; xem kết quả trong bảng `opportunities`
     và Vercel → Logs.

## Bảo mật

- Không bao giờ ghi API key / mật khẩu vào code hay commit lên GitHub. Mọi secret nằm ở
  biến môi trường phía server.
- Bản web cũ từng lộ một Gemini API key trong source public — key đó cần được thu hồi
  và tạo mới, và không dùng lại trong bản này.

## Ghi chú dữ liệu

- Điểm số tên miền và độ nóng TLD là ước tính minh bạch của trang, không phải định giá chính thức.
- Kết quả radar "có thể còn trống" dựa trên DNS/RDAP công khai; luôn kiểm chứng lại ở
  registrar trước khi mua (tên premium hoặc tên đã đăng ký không có DNS có thể bị báo nhầm).
- Email outreach do người dùng tự gửi; mẫu email luôn kèm dòng hủy nhận tin.
