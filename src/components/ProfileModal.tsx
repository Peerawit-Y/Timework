import React, { useRef, useState } from 'react';
import {
  X,
  Save,
  User,
  Lock,
  CheckCircle2,
  AlertCircle,
  Camera,
  Trash2,
  Palette,
} from 'lucide-react';
import { Session } from '../types';
import { updateUserPassword, updateUserProfile } from '../services/api';
import { APP_THEMES, ThemeId } from './ThemeShopModal';

interface ProfileModalProps {
  session: Session;
  theme: ThemeId;
  onOpenThemeShop: () => void;
  onUpdated: (nextSession: Session) => void;
  onClose: () => void;
}

function resizeImageToDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  session,
  theme,
  onOpenThemeShop,
  onUpdated,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState(session.user.displayName);
  const [avatarUrl, setAvatarUrl] = useState(session.user.avatarUrl || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    try {
      const dataUrl = await resizeImageToDataUrl(file, 160);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingProfile(true);
    try {
      const next = await updateUserProfile(session, displayName, avatarUrl);
      onUpdated(next);
      setSuccess('บันทึกโปรไฟล์เรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < 6) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setSavingPassword(true);
    try {
      await updateUserPassword(session, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    } finally {
      setSavingPassword(false);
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
          <h2
            style={{
              margin: 0,
              fontSize: 18,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <User size={18} />
            ตั้งค่าโปรไฟล์
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert alert-success" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Avatar Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'var(--primary-soft)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                cursor: 'pointer',
                border: '2px solid var(--border)',
                flexShrink: 0,
              }}
              title="คลิกเพื่อเลือกรูปโปรไฟล์"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <User size={30} />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '7px 12px', fontSize: 13 }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera size={14} />
                  {avatarUrl ? 'เปลี่ยนรูปโปรไฟล์' : 'เพิ่มรูปโปรไฟล์'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    style={{ padding: '7px 10px', fontSize: 13 }}
                    onClick={() => setAvatarUrl('')}
                  >
                    <Trash2 size={14} />
                    ลบรูป
                  </button>
                )}
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                รองรับ JPG / PNG ระบบย่อขนาดให้อัตโนมัติ
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePickFile}
              style={{ display: 'none' }}
            />
          </div>

          <div>
            <label className="label">อีเมลบัญชี</label>
            <input
              className="input"
              type="email"
              value={session.user.email}
              disabled
              style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
            />
          </div>

          <div>
            <label className="label">ชื่อที่แสดง</label>
            <input
              className="input"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="กรอกชื่อที่ต้องการแสดง"
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              <Save size={15} />
              {savingProfile ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
            </button>
          </div>
        </form>

        {/* Theme Shop Entry (LINE-style) */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Palette size={15} />
              ธีมของฉัน
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              กำลังใช้: {APP_THEMES.find((t) => t.id === theme)?.name || 'ภูเขาเขียว'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: 13 }}
            onClick={() => {
              onClose();
              onOpenThemeShop();
            }}
          >
            เปลี่ยนธีม ({APP_THEMES.length})
          </button>
        </div>

        <form
          onSubmit={handleChangePassword}
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Lock size={15} />
            เปลี่ยนรหัสผ่าน
          </h3>

          <div>
            <label className="label">รหัสผ่านใหม่</label>
            <input
              className="input"
              type="password"
              placeholder="อย่างน้อย 6 ตัวอักษร"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div>
            <label className="label">ยืนยันรหัสผ่านใหม่</label>
            <input
              className="input"
              type="password"
              placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
              {savingPassword ? 'กำลังอัปเดต...' : 'อัปเดตรหัสผ่าน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
