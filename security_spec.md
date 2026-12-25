# Security Specification — Smart School Management System (SSMS)

## 1. Data Invariants
- Seluruh akses baca/tulis mewajibkan autentikasi Google dengan `email_verified == true`.
- Administrator utama (`yaldinhamini7@gmail.com` terverifikasi) atau akun dengan dokumen `users/{uid}` berstatus `active` dan peran `kepala_sekolah`/`operator` dapat mengelola data pengguna dan konfigurasi sekolah.
- Pengguna biasa tidak dapat menaikkan peran (`role`) mereka sendiri pada dokumen `users/{uid}`.
- Transaksi keuangan (`transactions`) yang sudah disahkan (`locked == true` dan `status == 'verified'`) tidak dapat diubah oleh pengguna non-admin (terminal state locking).
- Wali kelas (`wali_kelas`) hanya boleh memperbarui absensi, catatan wali kelas, dan nilai siswa untuk kelas yang ditugaskan (`assignedClassId`).
- Setiap dokumen yang ditulis wajib melalui validasi tipe, batas ukuran string, dan validasi ID dokumen `isValidId()`.
- Semua dokumen yang tidak terdaftar di koleksi eksplisit otomatis ditolak oleh catch-all deny rule.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/students`
2. Unverified email write on `/students`
3. Self-escalation: user updating own `/users/{uid}` with `role: 'kepala_sekolah'`
4. Forged admin email with `email_verified: false`
5. Modify locked verified financial transaction (`/transactions/{id}` where `existing().locked == true`) as `bendahara`
6. Cross-class grade mutation: `wali_kelas` of `classA` writing grade with `classId: 'classB'`
7. Malicious 150KB string injected into `/students/{id}.nis`
8. Invalid path ID containing special chars (`/students/bad$id`)
9. Shadow field injection on `/school_config/profile` (e.g. `isAdmin: true`)
10. Delete audit log entry as non-admin staff
11. Unauthenticated write to `/letters`
12. `pending` user reading `/students` or `/transactions`
