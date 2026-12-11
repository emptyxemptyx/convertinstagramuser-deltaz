# Instagram UID Converter

Website sederhana untuk mencoba menemukan numeric UID dari username Instagram publik.

## Menjalankan secara lokal

Persyaratan: Node.js 18 atau lebih baru.

```bash
npm start
```

Buka `http://localhost:3000`.

## Deploy

Aplikasi ini membutuhkan backend Node.js. GitHub Pages saja tidak dapat menjalankan `server.js`.

Pilihan yang disarankan:
1. Upload seluruh isi project ke repository GitHub.
2. Buat Web Service di Render (atau hosting Node.js lain) yang terhubung ke repository.
3. Build command: kosongkan.
4. Start command: `npm start`.

## Batasan penting

Instagram tidak menyediakan endpoint publik resmi yang menjamin konversi username ke UID. Endpoint pada project ini mencoba membaca HTML profil publik dan mengekstrak UID dengan pola yang mungkin berubah. Instagram dapat membatasi atau memblokir permintaan, mengubah struktur halaman, atau meminta verifikasi. Karena itu hasil tidak dijamin selalu tersedia.

Project ini tidak meminta password, cookie, atau akses login Instagram, dan tidak dapat membaca akun privat.
