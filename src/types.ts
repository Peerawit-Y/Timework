export type PayMode = 'hourly' | 'daily';

export interface DeductionItem {
  id: string;
  name: string;
  percent: number;
  enabled: boolean;
}

export interface SalarySettings {
  payMode: PayMode;
  hourlyRate: number;
  dailyRate: number;
  standardHoursPerDay: number;
  otMultiplier: number;
  deductions: DeductionItem[];
}

export interface WorkLog {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakMinutes: number;
  hours: number; // regular hours
  otHours: number; // OT hours
  extraPay: number; // งานพิเศษ / เงินพิเศษ (บาท)
  isDoublePay?: boolean; // 2 แรง (×2)
  note: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}

export interface Session {
  user: UserProfile;
  mode: 'supabase' | 'local';
}

export const DEFAULT_SETTINGS: SalarySettings = {
  payMode: 'hourly',
  hourlyRate: 100,
  dailyRate: 500,
  standardHoursPerDay: 8,
  otMultiplier: 1.5,
  deductions: [
    { id: 'tax-3', name: 'ภาษีหัก ณ ที่จ่าย', percent: 3, enabled: true },
    { id: 'sso-5', name: 'ประกันสังคม', percent: 5, enabled: false },
  ],
};
