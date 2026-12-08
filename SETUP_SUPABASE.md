# วิธีเชื่อมต่อ Supabase (Auth + Postgres Database)

โปรเจกต์นี้เชื่อมต่อกับ **Supabase** โดยตรงจาก Frontend ผ่าน `@supabase/supabase-js` ไม่ต้องมีเซิร์ฟเวอร์ Backend แยก

## ขั้นตอนการตั้งค่า (ใช้เวลาประมาณ 2 นาที)

### 1. สร้างโปรเจกต์ใน Supabase
1. ไปที่ [supabase.com](https://supabase.com) แล้วสร้างโปรเจกต์ใหม่
2. รอให้ฐานข้อมูลพร้อมใช้งาน

### 2. สร้างตารางและตั้งค่าความปลอดภัย (RLS)
1. ไปที่เมนู **SQL Editor** ใน Supabase Dashboard
2. คัดลอกโค้ดทั้งหมดจากไฟล์ `supabase/schema.sql` ไปวางแล้วกด **Run**
   - ระบบจะสร้างตาราง `salary_settings` และ `work_logs` พร้อม Row Level Security (ให้แต่ละคนเห็นและแก้ไขได้เฉพาะข้อมูลของตัวเอง)

### 3. (แนะนำสำหรับทดสอบ) ปิด Confirm Email ชั่วคราว
- ไปที่ **Authentication** → **Providers** → **Email** → ปิด **Confirm email** เพื่อให้สมัครสมาชิกแล้วเข้าใช้งานได้ทันทีโดยไม่ต้องกดลิงก์ยืนยันในอีเมล

### 4. นำค่า URL และ Anon Key มาใส่ใน `.env`
1. ไปที่ **Project Settings** → **API**
2. คัดลอก **Project URL** และ **anon public key**
3. สร้างไฟล์ `.env` จากไฟล์ตัวอย่าง:
   ```bash
   cp .env.example .env
   ```
4. วางค่าลงใน `.env`:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

### 5. รันโปรเจกต์
```bash
npm run dev
```
เปิดเบราว์เซอร์ที่ `http://localhost:5173` จะเห็นสถานะ **Supabase Connected** ในหน้า Login พร้อมใช้งานทันทีครับ
