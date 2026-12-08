import React, { useState } from 'react';
import { Clock, Database, AlertCircle, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { AuthResult, loginUser, registerUser } from '../services/api';

interface AuthScreenProps {
  onSuccess: (result: AuthResult) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result =
        tab === 'login'
          ? await loginUser(email, password)
          : await registerUser(email, password, displayName);
      onSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div className="brand-mark">
            <Clock size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>TimeWork</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
              บันทึกเวลาทำงาน & คำนวณเงินเดือน
            </p>
          </div>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'login' ? 'active' : ''}`}
            onClick={() => {
              setTab('login');
              setError('');
            }}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'register' ? 'active' : ''}`}
            onClick={() => {
              setTab('register');
              setError('');
            }}
          >
            สมัครสมาชิก
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {tab === 'register' && (
            <div>
              <label className="label">ชื่อที่แสดง</label>
              <input
                className="input"
                type="text"
                placeholder="เช่น สมชาย"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="label">อีเมล (Email)</label>
            <input
              className="input"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <label className="label">รหัสผ่าน</label>
            <input
              className="input"
              type="password"
              placeholder="อย่างน้อย 6 ตัวอักษร"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ marginTop: 4 }}>
            {loading
              ? 'กำลังดำเนินการ...'
              : tab === 'login'
              ? 'เข้าสู่ระบบ'
              : 'สร้างบัญชีและเริ่มใช้งาน'}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 14,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Database size={14} />
            สถานะฐานข้อมูล
          </span>
          {isSupabaseConfigured ? (
            <span className="badge badge-green">
              <CheckCircle2 size={12} />
              Supabase Connected
            </span>
          ) : (
            <span className="badge badge-slate">Local Mode (ยังไม่ตั้งค่า .env)</span>
          )}
        </div>
      </div>
    </div>
  );
};
