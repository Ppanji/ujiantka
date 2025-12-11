# 🔐 Informasi Password Hashing

## ❓ Pertanyaan: Password sudah di-hash, pakai password apa untuk login?

**Jawaban: Tetap pakai password biasa (plain text) yang sama!**

## 🔄 Cara Kerja Password Hashing

### 1. **Login dengan Password Biasa**
User tetap login dengan password biasa seperti biasa:
- Username: `admin`
- Password: `admin123` ← **Ini yang diinput, bukan hash!**

### 2. **Proses di Backend**
Ketika user login, sistem akan:
1. Menerima password dari user (plain text): `admin123`
2. Hash password tersebut: `admin123` → `a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3`
3. Bandingkan hash tersebut dengan hash yang tersimpan di database
4. Jika cocok → Login berhasil ✅

### 3. **Auto-Migration (Migrasi Otomatis)**
Jika password di database masih **plain text** (belum di-hash):
- Sistem akan tetap bisa login (backward compatibility)
- Setelah login berhasil, sistem **otomatis hash** password tersebut
- Simpan hash ke database
- Login berikutnya sudah pakai hash

## 📝 Contoh

### **Skenario 1: Password Baru (Sudah di-hash)**
```
Database: a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3 (hash)
User input: admin123 (plain text)
Sistem: hash(admin123) → cocok! → Login berhasil ✅
```

### **Skenario 2: Password Lama (Belum di-hash)**
```
Database: admin123 (plain text)
User input: admin123 (plain text)
Sistem: 
  1. Bandingkan plain text → cocok! → Login berhasil ✅
  2. Auto-hash: admin123 → hash
  3. Simpan hash ke database
  4. Login berikutnya sudah pakai hash
```

## ✅ Kesimpulan

**User TIDAK perlu tahu hash-nya!**

- Login tetap dengan password biasa: `admin123`
- Sistem yang handle hashing secara otomatis
- User tidak perlu mengubah cara login
- Password di database aman (sudah di-hash)

## 🔒 Default Passwords

Setelah setup pertama kali, default passwords:

**Guru:**
- Username: `admin`
- Password: `admin123` ← **Sudah di-hash otomatis di database**

**Siswa:**
- Username: `siswa1`
- Password: `siswa123` ← **Sudah di-hash otomatis di database**

⚠️ **PENTING:** Ganti password default setelah setup pertama kali!

## 🛠️ Cara Ganti Password (untuk Admin)

Jika ingin ganti password di database:

1. Buka Google Sheets (database)
2. Buka sheet "Users" atau "Students"
3. Cari user yang ingin diganti password-nya
4. Di kolom password, masukkan password baru (plain text)
5. Saat user login pertama kali dengan password baru, sistem akan otomatis hash password tersebut

**Atau** (lebih aman):
1. Login dengan password lama
2. Buat fitur "Ganti Password" di aplikasi (jika diperlukan)
3. Sistem akan hash password baru secara otomatis

---

**TL;DR:** Login tetap pakai password biasa. Sistem yang handle hashing. User tidak perlu tahu hash-nya! 🎯

