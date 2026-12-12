# Hướng Dẫn Deploy Thái Thú Số Online (Miễn Phí · Ping Thấp ~35ms Tại Singapore)

Ứng dụng đã được tối ưu **1 máy chủ duy nhất (Frontend + API + WebSocket `/ws` chung 1 tên miền)** để **không tốn độ trễ CORS**, hỗ trợ WebSocket mượt cho cả 3 mini-game online (`Sa Bàn Rút Gỗ`, `Chiến Thế Lực 2–6 vùng`, `Tam Quốc Địa Kỳ`).

---

## Cách 1 (Khuyên dùng · 24/7 Miễn Phí · Ping ~35–45ms từ Việt Nam)
**GitHub + TiDB Cloud Serverless (MySQL 8 Singapore) + Koyeb / Render (Singapore)**

### Bước 1: Đưa mã nguồn lên GitHub
Mở PowerShell tại `d:\ThaiThu\Websitemain`:
```powershell
git init
git add .
git commit -m "Thai Thu So Online Multiplayer + Deploy Ready"
git branch -M main
git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/thai-thu-so.git
git push -u origin main
```

### Bước 2: Tạo Database MySQL 8 Miễn Phí (Singapore — 5 GB Free vĩnh viễn)
1. Vào **[TiDB Cloud](https://tidbcloud.com/)** → Đăng nhập bằng GitHub → Chọn **Create Cluster → Serverless (Free)** → Region: **Singapore (`ap-southeast-1`)**.
2. Bấm **Connect → Prisma** để lấy chuỗi `DATABASE_URL` dạng:
   ```
   mysql://<user>:<pass>@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/thai_thu_so?sslaccept=strict
   ```
3. Đẩy cấu trúc 53 bảng & dữ liệu mẫu lên TiDB từ máy bạn (chỉ làm 1 lần):
   ```powershell
   $env:DATABASE_URL="CHUOI_DATABASE_URL_CUA_BAN"
   npm run db:push --prefix backend
   npm run db:seed --prefix backend
   ```

### Bước 3: Deploy Web + WebSocket Miễn Phí Tại Singapore
- **Lựa chọn A — Render.com (1-Click từ `render.yaml`):**
  1. Vào **[Render.com](https://dashboard.render.com/)** → Đăng nhập bằng GitHub → **New + → Blueprint** → Chọn repo `thai-thu-so`.
  2. Render tự đọc sẵn file `render.yaml` (Region **Singapore**, Free Plan, tự sinh `JWT_SECRET`).
  3. Dán `DATABASE_URL` ở Bước 2 vào rồi bấm **Apply** → Sau ~3 phút có link `https://thai-thu-so-online.onrender.com` cho bạn bè vào chơi chung!
- **Lựa chọn B — Koyeb.com (Free Singapore, dùng sẵn `Dockerfile`):**
  1. Vào **[Koyeb](https://app.koyeb.com/)** → **Create Service → GitHub** → Chọn repo → Builder: **Dockerfile** → Region: **Singapore (sin)** → Port `3000`.
  2. Thêm biến môi trường: `NODE_ENV=production`, `FRONTEND_URL=*`, `JWT_SECRET=<chuỗi bất kỳ ≥32 ký tự>`, `DATABASE_URL=<chuỗi TiDB>`.
  3. Bấm **Deploy** → Xong!

> **Mẹo giữ Render Free không ngủ:** Tạo 1 monitor miễn phí tại [UptimeRobot](https://uptimerobot.com/) ping `https://<domain>/api/health` mỗi 10 phút — server luôn nóng, vào trận online tức thì!

---

## Cách 2 (Chơi Chung Ngay Trong 30 Giây Từ Máy Bạn — Không Cần Tạo DB Mới!)
Dùng **Cloudflare Quick Tunnel** xuất trực tiếp server chạy tại máy bạn (dùng sẵn MySQL local hiện tại!) ra link HTTPS + WebSocket bảo mật:
1. Build frontend 1 lần: `npm run build`
2. Chạy server gộp (cả web + API + WebSocket trên port `3000`):
   ```powershell
   node backend\src\server.js
   ```
3. Chạy Cloudflare Tunnel (tải `cloudflared` miễn phí từ Cloudflare hoặc `winget install Cloudflare.cloudflared`):
   ```powershell
   cloudflared tunnel --url http://localhost:3000
   ```
4. Gửi link `https://xxxx.trycloudflare.com` cho bạn bè trên máy khác → đăng nhập tài khoản Thái Thú của họ → mời đánh trong mục **🌐 Đấu Online**!
