import React, { useState } from 'react';
import { X, Plus, Trash2, Save } from 'lucide-react';
import { DeductionItem, PayMode, SalarySettings } from '../types';

interface SettingsModalProps {
  settings: SalarySettings;
  onSave: (next: SalarySettings) => Promise<void>;
  onClose: () => void;
}

interface DraftDeduction {
  id: string;
  name: string;
  percentStr: string;
  enabled: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onSave,
  onClose,
}) => {
  const [payMode, setPayMode] = useState<PayMode>(settings.payMode);
  const [hourlyRateStr, setHourlyRateStr] = useState(String(settings.hourlyRate));
  const [dailyRateStr, setDailyRateStr] = useState(String(settings.dailyRate));
  const [standardHoursStr, setStandardHoursStr] = useState(
    String(settings.standardHoursPerDay)
  );
  const [otMultiplierStr, setOtMultiplierStr] = useState(String(settings.otMultiplier));
  const [deductions, setDeductions] = useState<DraftDeduction[]>(() =>
    settings.deductions.map((d) => ({
      id: d.id,
      name: d.name,
      percentStr: String(d.percent),
      enabled: d.enabled,
    }))
  );

  const [newName, setNewName] = useState('');
  const [newPercent, setNewPercent] = useState('');
  const [saving, setSaving] = useState(false);

  const sanitizeDecimal = (val: string) => val.replace(/[^0-9.]/g, '');

  const handleAddDeduction = () => {
    const name = newName.trim();
    const percent = parseFloat(newPercent);
    if (!name || Number.isNaN(percent) || percent <= 0) return;

    setDeductions((prev) => [
      ...prev,
      {
        id: 'ded-' + Date.now(),
        name,
        percentStr: String(percent),
        enabled: true,
      },
    ]);
    setNewName('');
    setNewPercent('');
  };

  const handleToggleDeduction = (id: string) => {
    setDeductions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d))
    );
  };

  const handleUpdateDeduction = (
    id: string,
    field: 'name' | 'percentStr',
    val: string
  ) => {
    setDeductions((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, [field]: field === 'percentStr' ? sanitizeDecimal(val) : val }
          : d
      )
    );
  };

  const handleRemoveDeduction = (id: string) => {
    setDeductions((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextDeductions: DeductionItem[] = deductions.map((d) => ({
        id: d.id,
        name: d.name.trim() || 'รายการหัก',
        percent: Math.max(0, Math.min(100, parseFloat(d.percentStr) || 0)),
        enabled: d.enabled,
      }));

      const next: SalarySettings = {
        payMode,
        hourlyRate: Math.max(0, parseFloat(hourlyRateStr) || 0),
        dailyRate: Math.max(0, parseFloat(dailyRateStr) || 0),
        standardHoursPerDay: Math.max(1, Math.min(24, parseFloat(standardHoursStr) || 8)),
        otMultiplier: Math.max(1, Math.min(5, parseFloat(otMultiplierStr) || 1.5)),
        deductions: nextDeductions,
      };

      await onSave(next);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            ตั้งค่าค่าจ้าง & การหักเปอร์เซ็นต์
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label className="label">รูปแบบการคิดค่าจ้าง</label>
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`tab-btn ${payMode === 'hourly' ? 'active' : ''}`}
                onClick={() => setPayMode('hourly')}
              >
                รายชั่วโมง (Hourly)
              </button>
              <button
                type="button"
                className={`tab-btn ${payMode === 'daily' ? 'active' : ''}`}
                onClick={() => setPayMode('daily')}
              >
                รายวัน (Daily)
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {payMode === 'hourly' ? (
              <div>
                <label className="label">ค่าจ้างต่อชั่วโมง (บาท)</label>
                <input
                  className="input tabular"
                  type="text"
                  inputMode="decimal"
                  placeholder="เช่น 45 หรือ 100"
                  value={hourlyRateStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setHourlyRateStr(sanitizeDecimal(e.target.value))}
                />
              </div>
            ) : (
              <div>
                <label className="label">ค่าจ้างต่อวัน (บาท)</label>
                <input
                  className="input tabular"
                  type="text"
                  inputMode="decimal"
                  placeholder="เช่น 400 หรือ 500"
                  value={dailyRateStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setDailyRateStr(sanitizeDecimal(e.target.value))}
                />
              </div>
            )}

            <div>
              <label className="label">ชั่วโมงทำงานปกติ / วัน</label>
              <input
                className="input tabular"
                type="text"
                inputMode="decimal"
                placeholder="เช่น 8"
                value={standardHoursStr}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setStandardHoursStr(sanitizeDecimal(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="label">ตัวคูณค่าล่วงเวลา (OT Multiplier)</label>
            <input
              className="input tabular"
              type="text"
              inputMode="decimal"
              placeholder="เช่น 1.5"
              value={otMultiplierStr}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setOtMultiplierStr(sanitizeDecimal(e.target.value))}
            />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              เช่น 1.5 เท่าของค่าแรงต่อชั่วโมง (ส่วนที่เกิน {standardHoursStr || '8'} ชม./วัน)
            </span>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <label className="label" style={{ marginBottom: 10 }}>
              รายการหักเปอร์เซ็นต์ (% จากยอดรวมทั้งเดือน)
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              {deductions.length === 0 && (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                  ยังไม่มีรายการหัก เพิ่มได้ด้านล่าง
                </p>
              )}

              {deductions.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '24px 1fr 90px 32px',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() => handleToggleDeduction(item.id)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
                  />
                  <input
                    className="input"
                    value={item.name}
                    onChange={(e) => handleUpdateDeduction(item.id, 'name', e.target.value)}
                    style={{ padding: '7px 10px' }}
                  />
                  <div style={{ position: 'relative' }}>
                    <input
                      className="input tabular"
                      type="text"
                      inputMode="decimal"
                      value={item.percentStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        handleUpdateDeduction(item.id, 'percentStr', e.target.value)
                      }
                      style={{ padding: '7px 26px 7px 10px' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        fontSize: 12,
                        color: 'var(--text-muted)',
                      }}
                    >
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    onClick={() => handleRemoveDeduction(item.id)}
                    title="ลบรายการนี้"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 90px auto',
                gap: 8,
                alignItems: 'center',
              }}
            >
              <input
                className="input"
                placeholder="ชื่อรายการหัก เช่น ค่าคอม 5%"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={{ padding: '8px 10px' }}
              />
              <input
                className="input tabular"
                type="text"
                inputMode="decimal"
                placeholder="%"
                value={newPercent}
                onChange={(e) => setNewPercent(sanitizeDecimal(e.target.value))}
                style={{ padding: '8px 10px' }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleAddDeduction}
                style={{ padding: '8px 12px' }}
              >
                <Plus size={15} />
                เพิ่ม
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} />
              {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
