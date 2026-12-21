# Java Interview Studio

Site tĩnh để học và ôn phỏng vấn Senior Java Backend. Nội dung sinh từ `content/source/interview.md`; tiến độ lưu trong IndexedDB của trình duyệt (hồ sơ, xuất/nhập JSON ở nút ⚙).

## Chạy local (bản đầy đủ)
    node scripts/build-content.mjs
    node scripts/dev-server.mjs        # http://127.0.0.1:3100
    node --test web/data/              # test SM-2

## Bản công khai (GitHub Pages)
1. `npm run build:public` lọc nội dung cá nhân và ghi `content-public/` (thư mục này được commit; nguồn `content/source` thì không).
2. CI chỉ chạy `node scripts/build.mjs --public` từ `content-public/`, nên repo công khai không chứa tài liệu gốc.
3. Thử dưới đường dẫn project page: `node scripts/dev-server.mjs --dir=dist --base=/java-interview-studio --port=3101` (Git Bash cần `MSYS_NO_PATHCONV=1`, hoặc dùng PowerShell).
4. Bật Settings → Pages → Source: GitHub Actions.
Mỗi lần sửa tài liệu nguồn: chạy lại `npm run build:public` rồi commit `content-public/`.
