import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

export function getInitials(name: string): string {
  const parts = String(name || 'R')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (parts[0] || 'R').slice(0, 2).toUpperCase();
}

/**
 * Compresses & optionally center-crops an uploaded image file on a canvas
 * so smartphone photos always fit cleanly under the 2.5MB upload limit.
 */
export function compressImageFileToDataUrl(
  file: File,
  options: { maxSide?: number; squareCrop?: boolean; quality?: number } = {}
): Promise<string> {
  const { maxSide = 640, squareCrop = false, quality = 0.86 } = options;
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('INVALID_TYPE'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('TOO_LARGE'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_ERROR'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_DECODE'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        let dw = img.width;
        let dh = img.height;

        if (squareCrop) {
          const side = Math.min(img.width, img.height);
          sx = Math.floor((img.width - side) / 2);
          sy = Math.floor((img.height - side) / 2);
          sw = side;
          sh = side;
          const outSide = Math.min(maxSide, side);
          dw = outSide;
          dh = outSide;
        } else {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          dw = Math.max(1, Math.round(img.width * scale));
          dh = Math.max(1, Math.round(img.height * scale));
        }

        canvas.width = dw;
        canvas.height = dh;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
        const outType = file.type === 'image/png' && !squareCrop ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

interface MemberAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: () => void;
  title?: string;
}

const SIZE_MAP: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  className = '',
  onClick,
  title,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const showImage = Boolean(avatarUrl && avatarUrl.trim() && !imgErr);
  const sizeCls = SIZE_MAP[size];

  const inner = showImage ? (
    <img
      src={avatarUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgErr(true)}
      className="w-full h-full object-cover"
    />
  ) : (
    <span className="font-bold tracking-wide select-none">{getInitials(name)}</span>
  );

  const baseCls = `${sizeCls} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#00552B] text-[#E6C987] border border-[#C6A667]/35 ${
    onClick ? 'cursor-pointer hover:ring-2 hover:ring-[#C6A667] transition-all' : ''
  } ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={title || name} className={baseCls}>
        {inner}
      </button>
    );
  }

  return (
    <span title={title || name} className={baseCls}>
      {inner}
    </span>
  );
};

interface MemberAvatarUploaderProps {
  compact?: boolean;
  onUpdated?: (nextUrl: string) => void;
}

export const MemberAvatarUploader: React.FC<MemberAvatarUploaderProps> = ({ compact = false, onUpdated }) => {
  const { t } = useI18n();
  const { user, apiFetch, refreshUser, showToast } = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxSide: 512,
        squareCrop: true,
        quality: 0.88,
      });
      const res = await apiFetch('/api/account/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể tải ảnh đại diện lên.', 'Could not upload avatar.'));
        return;
      }
      await refreshUser();
      onUpdated?.(data.avatarUrl || '');
      showToast(t('Đã cập nhật ảnh đại diện thành viên thành công!', 'Member avatar updated!'));
    } catch (err: any) {
      const code = err?.message;
      if (code === 'INVALID_TYPE') {
        showToast(t('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.', 'Only JPG, PNG, or WebP images are supported.'));
      } else if (code === 'TOO_LARGE') {
        showToast(t('Ảnh gốc tối đa 12MB.', 'Source image must be under 12MB.'));
      } else {
        showToast(t('Không thể xử lý tệp ảnh này.', 'Unable to process this image file.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!user.avatarUrl || busy) return;
    setBusy(true);
    try {
      const res = await apiFetch('/api/account/avatar', { method: 'DELETE' });
      if (res.ok) {
        await refreshUser();
        onUpdated?.('');
        showToast(t('Đã gỡ ảnh đại diện về chữ cái mặc định.', 'Reverted avatar to initials.'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{user.avatarUrl ? t('Đổi ảnh đại diện', 'Change Avatar') : t('Tải ảnh đại diện', 'Upload Avatar')}</span>
        </button>
        {user.avatarUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={handleRemove}
            className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-red-600 cursor-pointer"
            title={t('Xóa ảnh đại diện', 'Remove avatar')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
      <div className="relative shrink-0 self-start sm:self-center">
        <MemberAvatar name={user.fullName} avatarUrl={user.avatarUrl} size="xl" />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          aria-label={t('Thay ảnh đại diện', 'Change avatar')}
          className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#00552B] hover:bg-[#003D25] text-white border-2 border-white dark:border-[#0E1512] flex items-center justify-center shadow cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="space-y-1.5 min-w-0 flex-1">
        <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
          {t('Ảnh đại diện thành viên ROAR', 'ROAR Member Avatar')}
        </p>
        <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed">
          {t(
            'Hiển thị đồng bộ trên thanh điều hướng, thẻ thành viên VIP, Cộng đồng Khoe Ly Sáng, Hỏi Đáp & Bảng Xếp Hạng. Tự động căn vuông chuẩn đẹp (JPG, PNG, WebP).',
            'Synced across navigation, VIP Digital Pass, Brew Community Feed, Q&A & Leaderboards. Auto square-cropped (JPG, PNG, WebP).'
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{user.avatarUrl ? t('Chọn ảnh khác', 'Replace Photo') : t('Tải ảnh lên từ máy', 'Upload Photo')}</span>
          </button>
          {user.avatarUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-red-400 hover:text-red-600 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Gỡ ảnh', 'Remove')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
