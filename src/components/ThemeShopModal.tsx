import React, { useRef } from 'react';
import { X, Check, Palette, ImagePlus, Trash2 } from 'lucide-react';

export const APP_THEMES = [
  {
    id: 'emerald',
    name: 'ภูเขาเขียว',
    subtitle: 'Forest Hills',
    color: '#059669',
    previewBg: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
  },
  {
    id: 'ocean',
    name: 'คลื่นทะเล',
    subtitle: 'Ocean Waves',
    color: '#0284c7',
    previewBg: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)',
  },
  {
    id: 'violet',
    name: 'แสงเหนือ',
    subtitle: 'Aurora Night',
    color: '#6d28d9',
    previewBg: 'linear-gradient(135deg, #6d28d9 0%, #312e81 100%)',
  },
  {
    id: 'rose',
    name: 'ซากุระ',
    subtitle: 'Sakura Breeze',
    color: '#e11d48',
    previewBg: 'linear-gradient(135deg, #fb7185 0%, #be123c 100%)',
  },
  {
    id: 'sunset',
    name: 'อาทิตย์ตก',
    subtitle: 'Sunset Dunes',
    color: '#ea580c',
    previewBg: 'linear-gradient(135deg, #f97316 0%, #9a3412 100%)',
  },
  {
    id: 'latte',
    name: 'คาเฟ่ลาเต้',
    subtitle: 'Warm Latte',
    color: '#92400e',
    previewBg: 'linear-gradient(135deg, #b45309 0%, #78350f 100%)',
  },
  {
    id: 'mint',
    name: 'มินต์พาสเทล',
    subtitle: 'Fresh Mint',
    color: '#0d9488',
    previewBg: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 100%)',
  },
  {
    id: 'midnight',
    name: 'ราตรีดาว',
    subtitle: 'Midnight Moon',
    color: '#334155',
    previewBg: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
  },
] as const;

export type ThemeId = (typeof APP_THEMES)[number]['id'] | 'custom';

function resizeBannerImage(file: File, maxWidth = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

interface ThemeShopModalProps {
  currentTheme: ThemeId;
  customBg: string;
  onSelectTheme: (id: ThemeId) => void;
  onUploadCustomBg: (dataUrl: string) => void;
  onClearCustomBg: () => void;
  onClose: () => void;
}

export const ThemeShopModal: React.FC<ThemeShopModalProps> = ({
  currentTheme,
  customBg,
  onSelectTheme,
  onUploadCustomBg,
  onClearCustomBg,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeBannerImage(file, 1000);
      onUploadCustomBg(dataUrl);
    } finally {
      e.target.value = '';
    }
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <div>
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
              <Palette size={18} />
              คลังธีม (Theme Shop)
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
              แตะเลือกธีมที่ชอบเพื่อเปลี่ยนสไตล์ทั้งแอปทันที
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Custom Photo Theme Upload */}
        <div
          className={`theme-shop-card ${currentTheme === 'custom' && customBg ? 'active' : ''}`}
          style={{ marginBottom: 14, width: '100%' }}
        >
          {customBg && (
            <div
              className="theme-preview-banner"
              onClick={() => onSelectTheme('custom')}
              style={{
                height: 96,
                backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.45), rgba(15,23,42,0.6)), url(${customBg})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 600 }}>ธีมรูปภาพของฉัน</span>
                {currentTheme === 'custom' && (
                  <span
                    style={{
                      background: 'rgba(255,255,255,0.25)',
                      borderRadius: 999,
                      padding: '2px 8px',
                      fontSize: 10,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <Check size={10} />
                    ใช้อยู่
                  </span>
                )}
              </div>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 700 }}>
                ฿12,500.00
              </div>
            </div>
          )}

          <div className="theme-shop-info" style={{ padding: '12px 14px' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>ใช้รูปภาพของฉันเอง</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                อัปโหลดรูปสวยๆ จากเครื่องมาเป็นภาพพื้นหลังการ์ด
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {customBg && (
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  style={{ padding: 8, minHeight: 36 }}
                  onClick={onClearCustomBg}
                  title="ลบรูป"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '7px 12px', fontSize: 13, minHeight: 36 }}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={15} />
                {customBg ? 'เปลี่ยนรูป' : 'เลือกรูป'}
              </button>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>

        <div className="theme-shop-grid">
          {APP_THEMES.map((t) => {
            const isActive = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`theme-shop-card ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTheme(t.id)}
              >
                <div
                  className="theme-preview-banner"
                  style={{ background: t.previewBg }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 10, opacity: 0.85 }}>TimeWork</span>
                    {isActive && (
                      <span
                        style={{
                          background: 'rgba(255,255,255,0.25)',
                          borderRadius: 999,
                          padding: '2px 7px',
                          fontSize: 10,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <Check size={10} />
                        ใช้อยู่
                      </span>
                    )}
                  </div>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 700 }}>
                    ฿12,500.00
                  </div>
                </div>

                <div className="theme-shop-info">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                      {t.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {t.subtitle}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: isActive ? t.color : 'var(--surface-subtle)',
                      color: isActive ? '#fff' : 'var(--text-muted)',
                    }}
                  >
                    {isActive ? 'ใช้งานอยู่' : 'ใช้ธีมนี้'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
