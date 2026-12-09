import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Settings,
  LogOut,
  Plus,
  Download,
  Trash2,
  Pencil,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Smartphone,
  User,
  X,
  Sparkles,
  Palette,
} from 'lucide-react';
import { DEFAULT_SETTINGS, SalarySettings, Session, WorkLog } from './types';
import {
  AuthResult,
  fetchUserData,
  getInitialSession,
  logoutUser,
  persistAddLog,
  persistDeleteLog,
  persistSettings,
  persistUpdateLog,
} from './services/api';
import {
  calculateHoursFromTimes,
  calculateLogPay,
  calculateSalarySummary,
  exportLogsToCSV,
  formatBaht,
} from './utils/salary';
import { AuthScreen } from './components/AuthScreen';
import { SettingsModal } from './components/SettingsModal';
import { ProfileModal } from './components/ProfileModal';
import { APP_THEMES, ThemeId, ThemeShopModal } from './components/ThemeShopModal';

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

function formatThaiMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${months[(m || 1) - 1]} ${y + 543}`;
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = ['00', '15', '30', '45'];

function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [h = '09', m = '00'] = (value || '09:00').split(':');
  return (
    <div
      className="input tabular"
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '0 6px',
        gap: 2,
      }}
    >
      <select
        aria-label="ชั่วโมง"
        value={h}
        onChange={(e) => onChange(`${e.target.value}:${m}`)}
        style={{
          flex: 1,
          border: 'none',
          background: 'transparent',
          fontSize: 'inherit',
          color: 'inherit',
          padding: '8px 2px',
          outline: 'none',
          textAlign: 'center',
          cursor: 'pointer',
        }}
      >
        {HOUR_OPTIONS.map((hr) => (
          <option key={hr} value={hr}>
            {hr}
          </option>
        ))}
      </select>
      <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>:</span>
      <select
        aria-label="นาที"
        value={MINUTE_OPTIONS.includes(m) ? m : '00'}
        onChange={(e) => onChange(`${h}:${e.target.value}`)}
        style={{
          flex: 1,
          border: 'none',
          background: 'transparent',
          fontSize: 'inherit',
          color: 'inherit',
          padding: '8px 2px',
          outline: 'none',
          textAlign: 'center',
          cursor: 'pointer',
        }}
      >
        {MINUTE_OPTIONS.map((min) => (
          <option key={min} value={min}>
            {min}
          </option>
        ))}
      </select>
    </div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [settings, setSettings] = useState<SalarySettings>(DEFAULT_SETTINGS);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showThemeShop, setShowThemeShop] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(
    () => (localStorage.getItem('timework_color_theme') as ThemeId) || 'emerald'
  );
  const [customThemeBg, setCustomThemeBg] = useState(
    () => localStorage.getItem('timework_custom_bg') || ''
  );
  const [toastMsg, setToastMsg] = useState('');
  const [animatedNetPay, setAnimatedNetPay] = useState(0);

  // Month filter
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthKey(getTodayStr()));

  // Quick log form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(getTodayStr);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [extraPayStr, setExtraPayStr] = useState('');
  const [isDoublePay, setIsDoublePay] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('timework_color_theme', theme);
  }, [theme]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? '' : cur));
    }, 2600);
  };

  useEffect(() => {
    getInitialSession()
      .then((s) => setSession(s))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowInstallGuide(true);
  };

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoadingData(true);
    setSyncError('');
    fetchUserData(session)
      .then((data) => {
        if (!active) return;
        setSettings(data.settings);
        setLogs(data.logs);
      })
      .catch((err) => {
        if (!active) return;
        setSyncError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const handleAuthSuccess = (result: AuthResult) => {
    setSession(result.session);
    setSettings(result.settings);
    setLogs(result.logs);
  };

  const handleLogout = async () => {
    await logoutUser(session);
    setSession(null);
    setLogs([]);
    setSettings(DEFAULT_SETTINGS);
  };

  const handleRefresh = async () => {
    if (!session) return;
    setLoadingData(true);
    setSyncError('');
    try {
      const data = await fetchUserData(session);
      setSettings(data.settings);
      setLogs(data.logs);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'รีเฟรชข้อมูลไม่สำเร็จ');
    } finally {
      setLoadingData(false);
    }
  };

  const previewCalc = useMemo(() => {
    const hrs = calculateHoursFromTimes(
      startTime,
      endTime,
      breakMinutes,
      settings.standardHoursPerDay
    );
    const mockLog: WorkLog = {
      id: 'preview',
      date,
      startTime,
      endTime,
      breakMinutes,
      hours: hrs.regularHours,
      otHours: hrs.otHours,
      extraPay: Math.max(0, parseFloat(extraPayStr) || 0),
      isDoublePay,
      note,
      createdAt: '',
    };
    const pay = calculateLogPay(mockLog, settings);
    return { ...hrs, ...pay };
  }, [startTime, endTime, breakMinutes, extraPayStr, isDoublePay, settings, date, note]);

  const filteredLogs = useMemo(() => {
    return logs
      .filter((l) => getMonthKey(l.date) === selectedMonth)
      .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
  }, [logs, selectedMonth]);

  const summary = useMemo(
    () => calculateSalarySummary(filteredLogs, settings),
    [filteredLogs, settings]
  );

  // Smooth number roll animation for hero netPay
  useEffect(() => {
    const startVal = animatedNetPay;
    const endVal = summary.netPay;
    if (Math.abs(endVal - startVal) < 0.01) {
      setAnimatedNetPay(endVal);
      return;
    }
    const duration = 380;
    const startTimeMs = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTimeMs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedNetPay(startVal + (endVal - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [summary.netPay]);

  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayStr());
    setStartTime('09:00');
    setEndTime('18:00');
    setBreakMinutes(60);
    setExtraPayStr('');
    setIsDoublePay(false);
    setNote('');
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setSyncError('');

    const hrs = calculateHoursFromTimes(
      startTime,
      endTime,
      breakMinutes,
      settings.standardHoursPerDay
    );

    const logItem: WorkLog = {
      id: editingId || 'log-' + Date.now(),
      date,
      startTime,
      endTime,
      breakMinutes: Number(breakMinutes) || 0,
      hours: hrs.regularHours,
      otHours: hrs.otHours,
      extraPay: Math.max(0, parseFloat(extraPayStr) || 0),
      isDoublePay,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      if (editingId) {
        await persistUpdateLog(session, logItem);
        setLogs((prev) => prev.map((l) => (l.id === editingId ? logItem : l)));
      } else {
        await persistAddLog(session, logItem);
        setLogs((prev) => [logItem, ...prev]);
      }
      const savedPay = calculateLogPay(logItem, settings).totalPay;
      setSelectedMonth(getMonthKey(date));
      resetForm();
      setShowLogModal(false);
      showToast(
        editingId
          ? `อัปเดตเวลาแล้ว • ฿${formatBaht(savedPay)}`
          : `บันทึกแล้ว +฿${formatBaht(savedPay)}${logItem.isDoublePay ? ' (2 แรง!)' : ''}`
      );
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenNewLog = () => {
    resetForm();
    setShowLogModal(true);
  };

  const handleEditLog = (log: WorkLog) => {
    setEditingId(log.id);
    setDate(log.date);
    setStartTime(log.startTime);
    setEndTime(log.endTime);
    setBreakMinutes(log.breakMinutes);
    setExtraPayStr(log.extraPay ? String(log.extraPay) : '');
    setIsDoublePay(Boolean(log.isDoublePay));
    setNote(log.note);
    setShowLogModal(true);
  };

  const handleDeleteLog = async (id: string) => {
    if (!session) return;
    if (!window.confirm('ต้องการลบรายการเวลานี้ใช่ไหม?')) return;
    setSyncError('');
    try {
      await persistDeleteLog(session, id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
      if (editingId === id) resetForm();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ');
    }
  };

  const handleSaveSettings = async (next: SalarySettings) => {
    if (!session) return;
    await persistSettings(session, next);
    setSettings(next);
  };

  if (checkingAuth) {
    return (
      <div className="auth-wrapper">
        <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>กำลังตรวจสอบเซสชัน...</span>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="app-container">
      {/* Top Bar */}
      <header className="topbar" style={{ marginBottom: 14 }}>
        <div className="topbar-left" style={{ gap: 10 }}>
          <div
            className="brand-mark"
            style={{ width: 34, height: 34, borderRadius: 10 }}
          >
            <Clock size={18} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '-0.01em' }}>
                TimeWork
              </h1>
              <span className="badge badge-slate tabular" style={{ fontSize: 11, padding: '2px 8px' }}>
                {settings.payMode === 'hourly'
                  ? `${formatBaht(settings.hourlyRate)} ฿/ชม.`
                  : `${formatBaht(settings.dailyRate)} ฿/วัน`}
              </span>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {session.user.displayName}
            </span>
          </div>
        </div>

        <div className="topbar-actions" style={{ gap: 6 }}>
          {installPrompt && (
            <button
              className="btn btn-primary"
              style={{ padding: '7px 12px', fontSize: 13, minHeight: 36 }}
              onClick={handleInstallApp}
            >
              <Smartphone size={14} />
              ติดตั้งแอป
            </button>
          )}

          <button
            className="btn btn-ghost"
            style={{ padding: 8, minHeight: 36 }}
            onClick={handleRefresh}
            disabled={loadingData}
            title="ซิงค์ข้อมูล"
          >
            <RefreshCw size={16} className={loadingData ? 'spin' : ''} />
          </button>

          <div className="menu-wrap">
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              title={session.user.displayName}
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                padding: 0,
                border: '2px solid var(--border)',
                background: session.user.avatarUrl ? 'transparent' : 'var(--surface)',
                color: 'var(--text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                cursor: 'pointer',
              }}
            >
              {session.user.avatarUrl ? (
                <img
                  src={session.user.avatarUrl}
                  alt={session.user.displayName}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <User size={17} />
              )}
            </button>

            {showMenu && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 35 }}
                  onClick={() => setShowMenu(false)}
                />
                <div className="menu-dropdown">
                  <div style={{ padding: '8px 12px 6px' }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{session.user.displayName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {session.user.email}
                    </div>
                  </div>
                  <div className="menu-divider" />
                  <button
                    className="menu-item"
                    onClick={() => {
                      setShowMenu(false);
                      setShowProfile(true);
                    }}
                  >
                    <User size={15} />
                    ตั้งค่าโปรไฟล์
                  </button>
                  <button
                    className="menu-item"
                    onClick={() => {
                      setShowMenu(false);
                      setShowThemeShop(true);
                    }}
                  >
                    <Palette size={15} />
                    คลังธีม ({APP_THEMES.length})
                  </button>
                  <button
                    className="menu-item"
                    onClick={() => {
                      setShowMenu(false);
                      setShowSettings(true);
                    }}
                  >
                    <Settings size={15} />
                    ตั้งค่าค่าจ้าง & หัก %
                  </button>
                  <button
                    className="menu-item"
                    disabled={filteredLogs.length === 0}
                    onClick={() => {
                      setShowMenu(false);
                      exportLogsToCSV(filteredLogs, settings, selectedMonth);
                    }}
                  >
                    <Download size={15} />
                    ส่งออก CSV
                  </button>
                  {!isStandalone && (
                    <button
                      className="menu-item"
                      onClick={() => {
                        setShowMenu(false);
                        handleInstallApp();
                      }}
                    >
                      <Smartphone size={15} />
                      ติดตั้งเป็นแอป
                    </button>
                  )}
                  <div className="menu-divider" />
                  <button
                    className="menu-item danger"
                    onClick={() => {
                      setShowMenu(false);
                      handleLogout();
                    }}
                  >
                    <LogOut size={15} />
                    ออกจากระบบ
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {syncError && <div className="alert alert-error">{syncError}</div>}

      {/* Mobile Month Selector Bar */}
      <div className="card mobile-month-bar">
        <button
          className="btn btn-ghost"
          style={{ padding: '6px 10px', minHeight: 36 }}
          onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
          title="เดือนก่อนหน้า"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="tabular" style={{ fontSize: 15, fontWeight: 600 }}>
          {formatThaiMonth(selectedMonth)}
        </span>
        <button
          className="btn btn-ghost"
          style={{ padding: '6px 10px', minHeight: 36 }}
          onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
          title="เดือนถัดไป"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Unified Summary Card */}
      <section className="card summary-unified">
        <div
          className="summary-hero"
          style={
            theme === 'custom' && customThemeBg
              ? {
                  backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.48), rgba(15,23,42,0.62)), url(${customThemeBg})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : undefined
          }
        >
          <div>
            <div className="summary-hero-label">รายรับสุทธิ (หลังหัก)</div>
            <div className="summary-hero-value tabular">฿{formatBaht(animatedNetPay)}</div>
            <div className="summary-hero-sub">
              {summary.totalDeductionPercent > 0
                ? `หักแล้ว ${summary.totalDeductionPercent}% จากยอดรวม`
                : 'ไม่มีรายการหักเปอร์เซ็นต์'}
            </div>
          </div>

          <div className="month-pill desktop-month-pill">
            <button
              type="button"
              className="month-pill-btn"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              title="เดือนก่อนหน้า"
            >
              <ChevronLeft size={16} />
            </button>
            <span
              className="tabular"
              style={{ fontSize: 14, fontWeight: 600, minWidth: 82, textAlign: 'center' }}
            >
              {formatThaiMonth(selectedMonth)}
            </span>
            <button
              type="button"
              className="month-pill-btn"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              title="เดือนถัดไป"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="summary-metrics">
          <div className="summary-metric">
            <div className="summary-metric-label">รายรับก่อนหัก</div>
            <div className="summary-metric-value tabular">฿{formatBaht(summary.grossPay)}</div>
            <div className="summary-metric-sub tabular">
              ปกติ {formatBaht(summary.basePay)}
              {summary.otPay > 0 ? ` • OT ${formatBaht(summary.otPay)}` : ''}
              {summary.extraPay > 0 ? ` • พิเศษ ${formatBaht(summary.extraPay)}` : ''}
            </div>
          </div>

          <div className="summary-metric">
            <div className="summary-metric-label">
              หักรวม ({summary.totalDeductionPercent}%)
            </div>
            <div className="summary-metric-value tabular" style={{ color: 'var(--rose)' }}>
              -฿{formatBaht(summary.totalDeductionAmount)}
            </div>
            <div className="summary-metric-sub">
              {summary.deductions.length > 0
                ? summary.deductions.map((d) => `${d.name} ${d.percent}%`).join(', ')
                : 'ไม่มีรายการหัก'}
            </div>
          </div>

          <div className="summary-metric">
            <div className="summary-metric-label">เวลาทำงานรวม</div>
            <div className="summary-metric-value tabular">{summary.totalHours} ชม.</div>
            <div className="summary-metric-sub tabular">
              {summary.totalDays} วัน • OT {summary.totalOtHours} ชม.
            </div>
          </div>
        </div>
      </section>

      {/* Logs Table */}
      <section className="card">
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
            รายการเวลาทำงาน ({formatThaiMonth(selectedMonth)})
          </h2>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {filteredLogs.length} รายการ
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <div
            style={{
              padding: '48px 20px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: 14,
            }}
          >
            ยังไม่มีบันทึกเวลาทำงานในเดือนนี้ — กดปุ่ม &ldquo;+ จดเวลา&rdquo; มุมขวาล่างได้เลย
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="table-wrap desktop-table">
              <table>
              <thead>
                <tr>
                  <th>วันที่</th>
                  <th>เวลาเข้า - ออก</th>
                  <th className="text-right">พัก</th>
                  <th className="text-right">ชม. ปกติ</th>
                  <th className="text-right">OT</th>
                  <th className="text-right">เงินพิเศษ</th>
                  <th className="text-right">รายรับ (ก่อนหัก)</th>
                  <th>หมายเหตุ</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const pay = calculateLogPay(log, settings);
                  return (
                    <tr key={log.id}>
                      <td className="tabular" style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{log.date}</span>
                          {log.isDoublePay && (
                            <span className="badge badge-amber" style={{ fontSize: 11, padding: '2px 7px' }}>
                              2 แรง
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                        {log.startTime} - {log.endTime}
                      </td>
                      <td className="text-right tabular" style={{ color: 'var(--text-muted)' }}>
                        {log.breakMinutes} น.
                      </td>
                      <td className="text-right tabular">{log.hours} ชม.</td>
                      <td className="text-right tabular">
                        {log.otHours > 0 ? (
                          <span className="badge badge-amber">{log.otHours} ชม.</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td className="text-right tabular">
                        {log.extraPay > 0 ? (
                          <span className="badge badge-green">+฿{formatBaht(log.extraPay)}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td
                        className="text-right tabular"
                        style={{ fontWeight: 600, color: 'var(--primary)' }}
                      >
                        ฿{formatBaht(pay.totalPay)}
                      </td>
                      <td style={{ color: 'var(--text-muted)', maxWidth: 200 }}>
                        {log.note || '-'}
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: 6 }}
                          onClick={() => handleEditLog(log)}
                          title="แก้ไข"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn btn-danger-ghost"
                          onClick={() => handleDeleteLog(log.id)}
                          title="ลบ"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            {/* Mobile Cards */}
            <div className="mobile-log-list">
              {filteredLogs.map((log) => {
                const pay = calculateLogPay(log, settings);
                return (
                  <div key={log.id} className="mobile-log-card">
                    <div className="mobile-log-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="tabular" style={{ fontWeight: 600, fontSize: 15 }}>
                          {log.date}
                        </span>
                        {log.isDoublePay && (
                          <span className="badge badge-amber" style={{ fontSize: 11, padding: '2px 7px' }}>
                            2 แรง
                          </span>
                        )}
                      </div>
                      <span
                        className="tabular"
                        style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)' }}
                      >
                        ฿{formatBaht(pay.totalPay)}
                      </span>
                    </div>

                    <div className="mobile-log-meta tabular">
                      <span>
                        {log.startTime} - {log.endTime}
                      </span>
                      <span>•</span>
                      <span>พัก {log.breakMinutes} น.</span>
                      <span>•</span>
                      <span>ปกติ {log.hours} ชม.</span>
                      {log.otHours > 0 && (
                        <span className="badge badge-amber" style={{ fontSize: 11, padding: '2px 7px' }}>
                          OT {log.otHours} ชม.
                        </span>
                      )}
                      {log.extraPay > 0 && (
                        <span className="badge badge-green" style={{ fontSize: 11, padding: '2px 7px' }}>
                          +฿{formatBaht(log.extraPay)} พิเศษ
                        </span>
                      )}
                    </div>

                    <div className="mobile-log-footer">
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {log.note || 'ไม่มีหมายเหตุ'}
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '6px 10px', minHeight: 34 }}
                          onClick={() => handleEditLog(log)}
                          title="แก้ไข"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn btn-danger-ghost"
                          style={{ padding: '6px 10px', minHeight: 34 }}
                          onClick={() => handleDeleteLog(log.id)}
                          title="ลบ"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {filteredLogs.length > 0 && (
          <div
            className="summary-footer-box"
            style={{
              padding: '16px 20px',
              borderTop: '1px solid var(--border)',
              background: '#fafafa',
              borderBottomLeftRadius: 'var(--radius)',
              borderBottomRightRadius: 'var(--radius)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: 'var(--text-muted)' }}>
                ยอดรวมก่อนหัก ({summary.totalDays} วัน • {summary.totalHours} ชม.)
              </span>
              <span className="tabular" style={{ fontWeight: 600 }}>
                ฿{formatBaht(summary.grossPay)}
              </span>
            </div>

            {summary.deductions.map((d) => (
              <div
                key={d.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 14,
                  color: 'var(--rose)',
                }}
              >
                <span>
                  หัก {d.name} ({d.percent}% จากยอดรวม)
                </span>
                <span className="tabular">-฿{formatBaht(d.amount)}</span>
              </div>
            ))}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: 10,
                marginTop: 4,
                borderTop: '1px dashed var(--border)',
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              <span>ยอดรับสุทธิหลังหัก</span>
              <span className="tabular" style={{ color: 'var(--primary)', fontSize: 20 }}>
                ฿{formatBaht(summary.netPay)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="toast tabular">
          <Sparkles size={15} color="var(--primary)" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Floating Action Button */}
      <button type="button" className="fab" onClick={handleOpenNewLog}>
        <Plus size={20} />
        จดเวลา
      </button>

      {/* Log Entry Modal / Bottom Sheet */}
      {showLogModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowLogModal(false);
            resetForm();
          }}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                {editingId ? 'แก้ไขเวลาทำงาน' : 'จดเวลาทำงาน'}
              </h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setShowLogModal(false);
                  resetForm();
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <span className="badge badge-slate tabular">
                ปกติ {previewCalc.regularHours} ชม.
              </span>
              {previewCalc.otHours > 0 && (
                <span className="badge badge-amber tabular">
                  OT {previewCalc.otHours} ชม.
                </span>
              )}
              <span className="badge badge-green tabular">
                ประมาณ ฿{formatBaht(previewCalc.totalPay)}
              </span>
            </div>

            <form onSubmit={handleSubmitLog}>
              <div className="log-form-grid">
                <div className="log-field-date">
                  <label className="label">วันที่</label>
                  <input
                    className="input tabular"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="log-field-start">
                  <label className="label">เข้างาน (ชม. : นาที)</label>
                  <TimePicker value={startTime} onChange={setStartTime} />
                </div>
                <div className="log-field-end">
                  <label className="label">เลิกงาน (ชม. : นาที)</label>
                  <TimePicker value={endTime} onChange={setEndTime} />
                </div>
                <div className="log-field-break">
                  <label className="label">พัก</label>
                  <select
                    className="input tabular"
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(parseInt(e.target.value, 10) || 0)}
                  >
                    <option value={0}>ไม่พัก</option>
                    <option value={30}>30 น.</option>
                    <option value={45}>45 น.</option>
                    <option value={60}>1 ชม.</option>
                    <option value={90}>1.5 ชม.</option>
                    <option value={120}>2 ชม.</option>
                  </select>
                </div>
                <div className="log-field-extra">
                  <label className="label">เงินพิเศษ (฿)</label>
                  <input
                    className="input tabular"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={extraPayStr}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setExtraPayStr(e.target.value.replace(/[^0-9.]/g, ''))}
                  />
                </div>
                <div className="log-field-note">
                  <label className="label">หมายเหตุ (ไม่บังคับ)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="เช่น กะเช้า, งานพิเศษ"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </div>

              <div className="log-actions">
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    padding: '9px 14px',
                    borderRadius: 10,
                    border: `1px solid ${isDoublePay ? 'var(--amber)' : 'var(--border)'}`,
                    background: isDoublePay ? 'var(--amber-soft)' : 'var(--surface)',
                    color: isDoublePay ? 'var(--amber)' : 'var(--text)',
                    fontSize: 13,
                    fontWeight: 600,
                    userSelect: 'none',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isDoublePay}
                    onChange={(e) => setIsDoublePay(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--amber)' }}
                  />
                  <span>2 แรง (×2 ค่าแรงปกติ)</span>
                </label>

                <div className="log-actions-btns" style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowLogModal(false);
                      resetForm();
                    }}
                  >
                    ยกเลิก
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    <Plus size={16} />
                    {submitting
                      ? 'กำลังบันทึก...'
                      : editingId
                      ? 'อัปเดตเวลาทำงาน'
                      : 'บันทึกเวลาทำงาน'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showProfile && (
        <ProfileModal
          session={session}
          theme={theme}
          onOpenThemeShop={() => setShowThemeShop(true)}
          onUpdated={(next) => setSession(next)}
          onClose={() => setShowProfile(false)}
        />
      )}

      {showThemeShop && (
        <ThemeShopModal
          currentTheme={theme}
          customBg={customThemeBg}
          onSelectTheme={(next) => {
            setTheme(next);
            if (next === 'custom') {
              showToast('ใช้ธีมรูปภาพของฉันแล้ว ✨');
            } else {
              const found = APP_THEMES.find((t) => t.id === next);
              if (found) showToast(`เปลี่ยนเป็นธีม${found.name}แล้ว ✨`);
            }
          }}
          onUploadCustomBg={(dataUrl) => {
            setCustomThemeBg(dataUrl);
            localStorage.setItem('timework_custom_bg', dataUrl);
            setTheme('custom');
            showToast('ตั้งค่ารูปภาพธีมเรียบร้อย ✨');
          }}
          onClearCustomBg={() => {
            setCustomThemeBg('');
            localStorage.removeItem('timework_custom_bg');
            if (theme === 'custom') setTheme('emerald');
            showToast('ลบรูปภาพธีมแล้ว');
          }}
          onClose={() => setShowThemeShop(false)}
        />
      )}

      {showInstallGuide && (
        <div className="modal-backdrop" onClick={() => setShowInstallGuide(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Smartphone size={18} />
                วิธีติดตั้งเป็นแอป
              </h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowInstallGuide(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--text)' }}>
              <p style={{ margin: '0 0 10px' }}>
                <strong>iPhone / iPad (Safari):</strong>
                <br />
                1. กดปุ่ม <strong>แชร์ (Share)</strong> ด้านล่างหน้าจอ
                <br />
                2. เลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
              </p>
              <p style={{ margin: 0 }}>
                <strong>Android / Chrome:</strong>
                <br />
                กดเมนูจุด 3 จุด (⋮) มุมขวาบน → เลือก <strong>ติดตั้งแอป (Install app)</strong>
              </p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowInstallGuide(false)}
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
