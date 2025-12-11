# 📝 Panduan Konfigurasi Aplikasi

Nama aplikasi dan nama sekolah bisa diubah langsung di Google Sheets tanpa perlu edit kode!

## 🎯 Cara Mengubah Nama Aplikasi & Sekolah

### 1. Buka Google Sheets
- Buka spreadsheet yang digunakan untuk aplikasi ini
- Pastikan ada sheet bernama **"Config"** (akan dibuat otomatis jika belum ada)

### 2. Edit Sheet "Config"
Sheet "Config" memiliki struktur:

| key | value |
|-----|-------|
| appName | Nama Aplikasi Anda |
| schoolName | Nama Sekolah Anda |

### 3. Ubah Nilai
- **appName**: Nama aplikasi (contoh: "Exam Room", "Ujian Online", dll)
- **schoolName**: Nama sekolah (contoh: "SMA Negeri 1 Jakarta", "SMP Islam Terpadu", dll)

### 4. Refresh Aplikasi
- Hard refresh: **Ctrl+Shift+R** (Windows/Linux) atau **Cmd+Shift+R** (Mac)
- Atau logout dan login lagi
- Perubahan akan langsung terlihat

## 📍 Lokasi yang Terpengaruh

Setelah diubah, nama aplikasi dan sekolah akan muncul di:
- ✅ Header aplikasi
- ✅ Halaman login
- ✅ Footer aplikasi

## ⚠️ Catatan Penting

1. **Format**: Pastikan format sheet tetap sama (kolom 1: key, kolom 2: value)
2. **Key**: `appName` dan `schoolName` (case-insensitive)
3. **Value**: Tidak boleh kosong
4. **Default**: Jika sheet tidak ada, akan menggunakan default values

---

**Tips**: Setelah mengubah config, pastikan untuk hard refresh browser agar perubahan terlihat.

