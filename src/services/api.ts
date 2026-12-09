import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, DeductionItem, SalarySettings, Session, WorkLog } from '../types';

const KEYS = {
  SESSION: 'timework_session',
  LOCAL_USERS: 'timework_local_users',
  LOCAL_DATA_PREFIX: 'timework_local_data_',
};

// Local fallback helpers (used when .env is not configured yet)
interface LocalUserRecord {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  password: string;
}

interface LocalUserData {
  settings: SalarySettings;
  logs: WorkLog[];
}

function getLocalUsers(): LocalUserRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.LOCAL_USERS) || '[]');
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUserRecord[]): void {
  localStorage.setItem(KEYS.LOCAL_USERS, JSON.stringify(users));
}

function getLocalUserData(userId: string): LocalUserData {
  try {
    const raw = localStorage.getItem(KEYS.LOCAL_DATA_PREFIX + userId);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { settings: DEFAULT_SETTINGS, logs: [] };
}

function saveLocalUserData(userId: string, data: LocalUserData): void {
  localStorage.setItem(KEYS.LOCAL_DATA_PREFIX + userId, JSON.stringify(data));
}

export async function getInitialSession(): Promise<Session | null> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    return {
      mode: 'supabase',
      user: {
        id: u.id,
        email: u.email || '',
        displayName:
          (u.user_metadata?.display_name as string) || (u.email || '').split('@')[0],
        avatarUrl: (u.user_metadata?.avatar_url as string) || undefined,
      },
    };
  }

  try {
    const raw = localStorage.getItem(KEYS.SESSION);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export async function logoutUser(session: Session | null): Promise<void> {
  if (session?.mode === 'supabase' && supabase) {
    await supabase.auth.signOut();
  }
  localStorage.removeItem(KEYS.SESSION);
}

export interface AuthResult {
  session: Session;
  settings: SalarySettings;
  logs: WorkLog[];
}

export async function registerUser(
  email: string,
  password: string,
  displayName: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim() || cleanEmail.split('@')[0];

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { display_name: cleanName } },
    });
    if (error) throw new Error(error.message);
    if (!data.user) {
      throw new Error('สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ');
    }
    if (!data.session) {
      throw new Error(
        'สมัครสมาชิกสำเร็จ กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี (หรือปิด Confirm email ใน Supabase Auth)'
      );
    }

    const session: Session = {
      mode: 'supabase',
      user: { id: data.user.id, email: data.user.email || cleanEmail, displayName: cleanName },
    };
    await persistSettings(session, DEFAULT_SETTINGS);
    return { session, settings: DEFAULT_SETTINGS, logs: [] };
  }

  // Local mode
  if (!cleanEmail.includes('@')) throw new Error('กรุณากรอกอีเมลให้ถูกต้อง');
  if (password.length < 6) throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');

  const users = getLocalUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error('อีเมลนี้มีอยู่ในระบบแล้ว');
  }
  const id = 'local-' + Date.now();
  users.push({ id, email: cleanEmail, displayName: cleanName, password });
  saveLocalUsers(users);
  saveLocalUserData(id, { settings: DEFAULT_SETTINGS, logs: [] });

  const session: Session = {
    mode: 'local',
    user: { id, email: cleanEmail, displayName: cleanName },
  };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
  return { session, settings: DEFAULT_SETTINGS, logs: [] };
}

export async function loginUser(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) throw new Error(error.message);
    const u = data.user;
    const session: Session = {
      mode: 'supabase',
      user: {
        id: u.id,
        email: u.email || cleanEmail,
        displayName:
          (u.user_metadata?.display_name as string) || cleanEmail.split('@')[0],
        avatarUrl: (u.user_metadata?.avatar_url as string) || undefined,
      },
    };
    const userData = await fetchUserData(session);
    return { session, ...userData };
  }

  // Local mode
  const users = getLocalUsers();
  const found = users.find((u) => u.email === cleanEmail);
  if (!found) throw new Error('ไม่พบอีเมลนี้ในระบบ (ลองสมัครสมาชิกใหม่)');
  if (found.password !== password) throw new Error('รหัสผ่านไม่ถูกต้อง');

  const session: Session = {
    mode: 'local',
    user: {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      avatarUrl: found.avatarUrl,
    },
  };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
  const userData = getLocalUserData(found.id);
  return { session, ...userData };
}

export async function fetchUserData(
  session: Session
): Promise<{ settings: SalarySettings; logs: WorkLog[] }> {
  if (session.mode === 'supabase' && supabase) {
    const [settingsRes, logsRes] = await Promise.all([
      supabase
        .from('salary_settings')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle(),
      supabase
        .from('work_logs')
        .select('*')
        .eq('user_id', session.user.id)
        .order('date', { ascending: false }),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (logsRes.error) throw new Error(logsRes.error.message);

    const s = settingsRes.data;
    const settings: SalarySettings = s
      ? {
          payMode: s.pay_mode === 'daily' ? 'daily' : 'hourly',
          hourlyRate: Number(s.hourly_rate) || 0,
          dailyRate: Number(s.daily_rate) || 0,
          standardHoursPerDay: Number(s.standard_hours_per_day) || 8,
          otMultiplier: Number(s.ot_multiplier) || 1.5,
          deductions: Array.isArray(s.deductions)
            ? (s.deductions as DeductionItem[])
            : DEFAULT_SETTINGS.deductions,
        }
      : DEFAULT_SETTINGS;

    const logs: WorkLog[] = (logsRes.data || []).map((row) => ({
      id: String(row.id),
      date: String(row.date),
      startTime: String(row.start_time || ''),
      endTime: String(row.end_time || ''),
      breakMinutes: Number(row.break_minutes) || 0,
      hours: Number(row.hours) || 0,
      otHours: Number(row.ot_hours) || 0,
      extraPay: Number(row.extra_pay) || 0,
      isDoublePay: Boolean(row.is_double_pay),
      note: String(row.note || ''),
      createdAt: String(row.created_at || ''),
    }));

    return { settings, logs };
  }

  return getLocalUserData(session.user.id);
}

export async function persistSettings(
  session: Session,
  settings: SalarySettings
): Promise<void> {
  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase.from('salary_settings').upsert({
      user_id: session.user.id,
      pay_mode: settings.payMode,
      hourly_rate: settings.hourlyRate,
      daily_rate: settings.dailyRate,
      standard_hours_per_day: settings.standardHoursPerDay,
      ot_multiplier: settings.otMultiplier,
      deductions: settings.deductions,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return;
  }

  const data = getLocalUserData(session.user.id);
  saveLocalUserData(session.user.id, { ...data, settings });
}

export async function persistAddLog(session: Session, log: WorkLog): Promise<void> {
  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase.from('work_logs').insert({
      id: log.id,
      user_id: session.user.id,
      date: log.date,
      start_time: log.startTime,
      end_time: log.endTime,
      break_minutes: log.breakMinutes,
      hours: log.hours,
      ot_hours: log.otHours,
      extra_pay: log.extraPay || 0,
      is_double_pay: Boolean(log.isDoublePay),
      note: log.note,
      created_at: log.createdAt,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const data = getLocalUserData(session.user.id);
  saveLocalUserData(session.user.id, { ...data, logs: [log, ...data.logs] });
}

export async function persistUpdateLog(session: Session, log: WorkLog): Promise<void> {
  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase
      .from('work_logs')
      .update({
        date: log.date,
        start_time: log.startTime,
        end_time: log.endTime,
        break_minutes: log.breakMinutes,
        hours: log.hours,
        ot_hours: log.otHours,
        extra_pay: log.extraPay || 0,
        is_double_pay: Boolean(log.isDoublePay),
        note: log.note,
      })
      .eq('id', log.id)
      .eq('user_id', session.user.id);
    if (error) throw new Error(error.message);
    return;
  }

  const data = getLocalUserData(session.user.id);
  saveLocalUserData(session.user.id, {
    ...data,
    logs: data.logs.map((l) => (l.id === log.id ? log : l)),
  });
}

export async function persistDeleteLog(session: Session, id: string): Promise<void> {
  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase
      .from('work_logs')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id);
    if (error) throw new Error(error.message);
    return;
  }

  const data = getLocalUserData(session.user.id);
  saveLocalUserData(session.user.id, {
    ...data,
    logs: data.logs.filter((l) => l.id !== id),
  });
}

export async function updateUserProfile(
  session: Session,
  displayName: string,
  avatarUrl?: string
): Promise<Session> {
  const cleanName = displayName.trim();
  if (!cleanName) throw new Error('กรุณากรอกชื่อที่แสดง');

  const nextAvatar = avatarUrl || '';

  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase.auth.updateUser({
      data: { display_name: cleanName, avatar_url: nextAvatar },
    });
    if (error) throw new Error(error.message);
    return {
      ...session,
      user: {
        ...session.user,
        displayName: cleanName,
        avatarUrl: nextAvatar || undefined,
      },
    };
  }

  const users = getLocalUsers();
  const updated = users.map((u) =>
    u.id === session.user.id
      ? { ...u, displayName: cleanName, avatarUrl: nextAvatar || undefined }
      : u
  );
  saveLocalUsers(updated);
  const nextSession: Session = {
    ...session,
    user: {
      ...session.user,
      displayName: cleanName,
      avatarUrl: nextAvatar || undefined,
    },
  };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(nextSession));
  return nextSession;
}

export async function updateUserPassword(
  session: Session,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
  }

  if (session.mode === 'supabase' && supabase) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    return;
  }

  const users = getLocalUsers();
  const updated = users.map((u) =>
    u.id === session.user.id ? { ...u, password: newPassword } : u
  );
  saveLocalUsers(updated);
}
