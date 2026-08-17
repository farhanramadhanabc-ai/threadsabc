# ABC Threads Auto Poster — Full Stack v2

Versi ini bukan UI demo. Frontend terhubung ke backend Node.js dan dapat melakukan:

- Setup Gemini API dari Settings, test koneksi, dan AI Content Generator asli.
- Setup akun Threads menggunakan access token; profil akun dibaca otomatis dari Threads API.
- Post text ke Threads sekarang juga.
- Post image menggunakan public Image URL + caption.
- Multi-account posting dari halaman Create Post.
- Schedule posting yang tetap diproses server saat browser ditutup.
- History status: scheduled, publishing, published, failed.
- Retry otomatis sampai 3 kali untuk scheduled post yang gagal.
- Token Threads dan Gemini API key dienkripsi AES-256-GCM di server.
- Basic Auth opsional untuk melindungi seluruh web saat dipublish.

## Menjalankan lokal

Butuh Node.js 20+.

```bash
cp .env.example .env
# Node tidak otomatis membaca .env pada project zero-dependency ini.
# Set environment variable lewat shell / hosting, lalu:
npm start
```

Buka `http://localhost:3000`.

Contoh Linux/macOS:

```bash
APP_ENCRYPTION_KEY="random-secret-minimal-32-karakter" \
APP_USERNAME="admin" \
APP_PASSWORD="password-kuat" \
node server.js
```

Windows PowerShell:

```powershell
$env:APP_ENCRYPTION_KEY="random-secret-minimal-32-karakter"
$env:APP_USERNAME="admin"
$env:APP_PASSWORD="password-kuat"
node server.js
```

## Setup Gemini

Masuk `Settings > Setup Gemini`, isi API key dari Google AI Studio, pilih model, lalu klik **Test Connection** dan **Simpan Gemini**. Default project menggunakan `gemini-3.6-flash`.

## Setup Threads

1. Siapkan Meta App dengan Threads API.
2. Dapatkan Threads access token yang memiliki izin yang diperlukan untuk membaca profil dan publish content.
3. Masuk `Settings > Setup Threads`.
4. Paste token dan klik **Test Connection**.
5. Klik **Hubungkan Akun**. Username dan Threads User ID diambil otomatis dari API Meta.

Tidak perlu menyimpan token di browser. Token hanya dikirim ke backend dan disimpan terenkripsi.

## Scheduler & persistence

Data default disimpan di `data/store.json`. Untuk Railway/hosting, pakai persistent volume agar schedule, history, dan token tidak hilang setelah redeploy.

Contoh Railway:

- Mount Volume ke `/data`
- Environment: `DATA_DIR=/data`
- Environment: `APP_ENCRYPTION_KEY=<random secret>`
- Environment: `APP_USERNAME=<username>`
- Environment: `APP_PASSWORD=<strong password>`
- Start command: `npm start`

## Penting

- Jangan commit API key/access token ke GitHub.
- Jangan ganti `APP_ENCRYPTION_KEY` setelah sudah menyimpan token, karena token lama tidak akan bisa didekripsi.
- Server harus terus hidup agar scheduler berjalan. Pada Railway, gunakan service yang tidak tidur saat jadwal perlu dieksekusi.
- Threads API tetap tunduk pada permission, rate limit, review, dan kebijakan Meta App milikmu.
