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
  Database,
  RefreshCw,
  Wallet,
  Percent,
  CalendarDays,
  Smartphone,
  User,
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

const TIME_OPTIONS: string[] = Array.from({ length: 24 * 4 }, (_, i) => {
  const h = String(Math.floor(i / 4)).padStart(2, '0');
  const m = String((i % 4) * 15).padStart(2, '0');
  return `${h}:${m}`;
});

const SHIFT_PRESETS = [
  { label: '08:00 - 17:00', start: '08:00', end: '17:00', breakMin: 60 },
  { label: '09:00 - 18:00', start: '09:00', end: '18:00', breakMin: 60 },
  { label: '10:00 - 19:00', start: '10:00', end: '19:00', breakMin: 60 },
  { label: '13:00 - 22:00', start: '13:00', end: '22:00', breakMin: 60 },
  { label: 'ครึ่งวันเช้า (09:00-13:00)', start: '09:00', end: '13:00', breakMin: 0 },
  { label: 'ครึ่งวันบ่าย (13:00-17:00)', start: '13:00', end: '17:00', breakMin: 0 },
];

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
  const [showMenu, setShowMenu] = useState(false);

  // Month filter
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthKey(getTodayStr()));

  // Quick log form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(getTodayStr);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [extraPayStr, setExtraPayStr] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getInitialSession()
      .then((s) => setSession(s))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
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
      note,
      createdAt: '',
    };
    const pay = calculateLogPay(mockLog, settings);
    return { ...hrs, ...pay };
  }, [startTime, endTime, breakMinutes, extraPayStr, settings, date, note]);

  const filteredLogs = useMemo(() => {
    return logs
      .filter((l) => getMonthKey(l.date) === selectedMonth)
      .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
  }, [logs, selectedMonth]);

  const summary = useMemo(
    () => calculateSalarySummary(filteredLogs, settings),
    [filteredLogs, settings]
  );

  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayStr());
    setStartTime('09:00');
    setEndTime('18:00');
    setBreakMinutes(60);
    setExtraPayStr('');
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
      setSelectedMonth(getMonthKey(date));
      resetForm();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditLog = (log: WorkLog) => {
    setEditingId(log.id);
    setDate(log.date);
    setStartTime(log.startTime);
    setEndTime(log.endTime);
    setBreakMinutes(log.breakMinutes);
    setExtraPayStr(log.extraPay ? String(log.extraPay) : '');
    setNote(log.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            title="ตั้งค่าโปรไฟล์"
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              padding: 0,
              border: '2px solid var(--border)',
              background: session.user.avatarUrl ? 'transparent' : 'var(--primary)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {session.user.avatarUrl ? (
              <img
                src={session.user.avatarUrl}
                alt={session.user.displayName}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <Clock size={20} />
            )}
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>TimeWork</h1>
              <span
                className={`badge ${
                  session.mode === 'supabase' ? 'badge-green' : 'badge-slate'
                }`}
              >
                <Database size={12} />
                {session.mode === 'supabase' ? 'Supabase' : 'Local Mode'}
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              สวัสดี, {session.user.displayName} •{' '}
              {settings.payMode === 'hourly'
                ? `รายชั่วโมง ${formatBaht(settings.hourlyRate)} ฿/ชม.`
                : `รายวัน ${formatBaht(settings.dailyRate)} ฿/วัน`}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          {installPrompt && (
            <button className="btn btn-primary" onClick={handleInstallApp}>
              <Smartphone size={15} />
              ติดตั้งแอป
            </button>
          )}

          <div className="menu-wrap">
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              title={session.user.displayName}
              style={{
                width: 38,
                height: 38,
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
                <User size={18} />
              )}
            </button>

            {showMenu && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 35 }}
                  onClick={() => setShowMenu(false)}
                />
                <div className="menu-dropdown">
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

      {/* Month Filter Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--text-muted)' }}>
          สรุปประจำเดือน
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            className="card"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px 6px',
              borderRadius: 10,
              gap: 4,
            }}
          >
            <button
              className="btn btn-ghost"
              style={{ padding: 6 }}
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              title="เดือนก่อนหน้า"
            >
              <ChevronLeft size={16} />
            </button>
            <span
              className="tabular"
              style={{ fontSize: 14, fontWeight: 600, minWidth: 86, textAlign: 'center' }}
            >
              {formatThaiMonth(selectedMonth)}
            </span>
            <button
              className="btn btn-ghost"
              style={{ padding: 6 }}
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              title="เดือนถัดไป"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            className="btn btn-secondary"
            style={{ padding: '9px 11px' }}
            onClick={handleRefresh}
            disabled={loadingData}
            title="ซิงค์ข้อมูล"
          >
            <RefreshCw size={15} className={loadingData ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <section className="summary-grid">
        <div className="card stat-card hero">
          <div className="stat-label">
            <span>รายรับสุทธิ (หลังหัก)</span>
            <Wallet size={16} />
          </div>
          <div className="stat-value tabular">฿{formatBaht(summary.netPay)}</div>
          <div className="stat-sub">
            {summary.totalDeductionPercent > 0
              ? `หักแล้ว ${summary.totalDeductionPercent}% จากยอดรวม`
              : 'ไม่มีรายการหักเปอร์เซ็นต์'}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">
            <span>รายรับก่อนหัก</span>
          </div>
          <div className="stat-value tabular">฿{formatBaht(summary.grossPay)}</div>
          <div className="stat-sub tabular">
            ปกติ ฿{formatBaht(summary.basePay)} • OT ฿{formatBaht(summary.otPay)}
            {summary.extraPay > 0 ? ` • พิเศษ ฿${formatBaht(summary.extraPay)}` : ''}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">
            <span>รายการหักรวม ({summary.totalDeductionPercent}%)</span>
            <Percent size={15} color="var(--rose)" />
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--rose)' }}>
            -฿{formatBaht(summary.totalDeductionAmount)}
          </div>
          <div className="stat-sub">
            {summary.deductions.length > 0
              ? summary.deductions.map((d) => `${d.name} ${d.percent}%`).join(', ')
              : 'กด "ตั้งค่าค่าจ้าง" เพื่อเพิ่มรายการหัก'}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">
            <span>เวลาทำงานรวม</span>
            <CalendarDays size={15} color="var(--text-muted)" />
          </div>
          <div className="stat-value tabular">{summary.totalHours} ชม.</div>
          <div className="stat-sub tabular">
            {summary.totalDays} วัน • ปกติ {summary.totalRegularHours} ชม. • OT{' '}
            {summary.totalOtHours} ชม.
          </div>
        </div>
      </section>

      {/* Quick Log Form */}
      <section className="card" style={{ padding: 20, marginBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
            {editingId ? 'แก้ไขบันทึกเวลาทำงาน' : 'จดเวลาทำงาน'}
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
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
        </div>

        <div className="preset-row">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center', marginRight: 4 }}>
            เลือกช่วงเวลาด่วน:
          </span>
          {SHIFT_PRESETS.map((p) => {
            const isActive =
              startTime === p.start && endTime === p.end && breakMinutes === p.breakMin;
            return (
              <button
                key={p.label}
                type="button"
                className={`preset-chip tabular ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setStartTime(p.start);
                  setEndTime(p.end);
                  setBreakMinutes(p.breakMin);
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmitLog}>
          <div className="form-grid">
            <div>
              <label className="label">วันที่</label>
              <input
                className="input tabular"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">ตั้งแต่กี่โมง (เข้างาน)</label>
              <select
                className="input tabular"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              >
                {!TIME_OPTIONS.includes(startTime) && (
                  <option value={startTime}>{startTime} น.</option>
                )}
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t} น.
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">ถึงกี่โมง (เลิกงาน)</label>
              <select
                className="input tabular"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              >
                {!TIME_OPTIONS.includes(endTime) && (
                  <option value={endTime}>{endTime} น.</option>
                )}
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t} น.
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">พัก (นาที)</label>
              <select
                className="input tabular"
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(parseInt(e.target.value, 10) || 0)}
              >
                <option value={0}>ไม่พัก (0 น.)</option>
                <option value={30}>30 นาที</option>
                <option value={45}>45 นาที</option>
                <option value={60}>1 ชม. (60 น.)</option>
                <option value={90}>1.5 ชม. (90 น.)</option>
                <option value={120}>2 ชม. (120 น.)</option>
              </select>
            </div>
            <div>
              <label className="label">งานพิเศษ / เงินพิเศษ (บาท)</label>
              <input
                className="input tabular"
                type="text"
                inputMode="decimal"
                placeholder="เช่น 200 (ถ้ามี)"
                value={extraPayStr}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setExtraPayStr(e.target.value.replace(/[^0-9.]/g, ''))}
              />
            </div>
            <div>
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

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              marginTop: 14,
            }}
          >
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                ยกเลิกการแก้ไข
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} />
              {submitting
                ? 'กำลังบันทึก...'
                : editingId
                ? 'อัปเดตเวลาทำงาน'
                : 'บันทึกเวลาทำงาน'}
            </button>
          </div>
        </form>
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
            ยังไม่มีบันทึกเวลาทำงานในเดือนนี้ — กรอกเวลาด้านบนแล้วกดบันทึกได้เลย
          </div>
        ) : (
          <div className="table-wrap">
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
                        {log.date}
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
        )}

        {filteredLogs.length > 0 && (
          <div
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
          onUpdated={(next) => setSession(next)}
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}
