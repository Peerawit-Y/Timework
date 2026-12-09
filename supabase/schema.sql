-- TimeWork — Supabase Database Schema
-- นำไปรันใน Supabase Dashboard -> SQL Editor

-- 1. ตารางตั้งค่าค่าจ้างและการหักเปอร์เซ็นต์ (1 แถวต่อ 1 ผู้ใช้)
create table if not exists public.salary_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pay_mode text not null default 'hourly' check (pay_mode in ('hourly', 'daily')),
  hourly_rate numeric not null default 100,
  daily_rate numeric not null default 500,
  standard_hours_per_day numeric not null default 8,
  ot_multiplier numeric not null default 1.5,
  deductions jsonb not null default '[{"id":"tax-3","name":"ภาษีหัก ณ ที่จ่าย","percent":3,"enabled":true}]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. ตารางบันทึกเวลาทำงาน
create table if not exists public.work_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  start_time text not null,
  end_time text not null,
  break_minutes integer not null default 60,
  hours numeric not null default 0,
  ot_hours numeric not null default 0,
  extra_pay numeric not null default 0,
  is_double_pay boolean not null default false,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_work_logs_user_date
  on public.work_logs (user_id, date desc);

-- 3. เปิดใช้งาน Row Level Security (RLS)
alter table public.salary_settings enable row level security;
alter table public.work_logs enable row level security;

-- นโยบายความปลอดภัย: ผู้ใช้เข้าถึงได้เฉพาะข้อมูลของตัวเองเท่านั้น
create policy "Users manage own salary_settings"
  on public.salary_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own work_logs"
  on public.work_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
