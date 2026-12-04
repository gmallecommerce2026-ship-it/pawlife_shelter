'use client';

import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { motion, type Variants } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, ImageOff, Copy, Check, Info, TriangleAlert, Inbox } from 'lucide-react';
import { Localized, groupUid, uidBytes } from '@/types/nfcCard';

/* ------------------------------------------------------------------ helpers */

/** Chuỗi hiển thị cho mọi kiểu Json mà backend có thể trả (string, {vi,en}, mảng, object) */
export const toText = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('vi' in o || 'en' in o) return toText(o.vi) || toText(o.en);
    return Object.entries(o).map(([k, val]) => `${k}: ${toText(val)}`).join('; ');
  }
  return '';
};

export const toList = (v: unknown): string[] => {
  if (v == null) return [];
  if (Array.isArray(v)) return v.map(toText).filter(Boolean);
  const t = toText(v);
  return t ? [t] : [];
};

/** Giá trị song ngữ: trả về { vi, en } nếu có cả hai, ngược lại null */
export const bilingual = (v: Localized): { vi: string; en: string } | null => {
  if (!v || typeof v === 'string') return null;
  const vi = (v.vi ?? '').trim();
  const en = (v.en ?? '').trim();
  return vi && en && vi !== en ? { vi, en } : null;
};

export const hasValue = (v: unknown) => !(v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0));

export const yesNo = (b?: boolean | null) => (b === undefined || b === null ? '—' : b ? 'Có' : 'Không');

/** Yes / No / Sometimes của form nhận nuôi -> tiếng Việt, giá trị khác giữ nguyên */
export const yn = (v?: string | null) => {
  if (!v) return '—';
  const m: Record<string, string> = { Yes: 'Có', No: 'Không', Sometimes: 'Đôi khi' };
  return m[v] ?? v;
};

export const fmtCoord = (lat?: number | null, lng?: number | null) =>
  lat != null && lng != null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : '—';

export const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

/* --------------------------------------------------------------- enum labels */

export const GENDER_LABEL: Record<string, string> = { MALE: 'Đực', FEMALE: 'Cái', UNKNOWN: 'Chưa rõ' };
export const SIZE_LABEL: Record<string, string> = { SMALL: 'Nhỏ', MEDIUM: 'Vừa', LARGE: 'Lớn' };
export const VACCINATION_LABEL: Record<string, string> = { NOT_VACCINATED: 'Chưa tiêm', IN_PROGRESS: 'Đang tiêm', VACCINATED: 'Đã tiêm đủ' };
export const VERIFICATION_LABEL: Record<string, string> = {
  PENDING: 'Chờ xác minh', VERIFIED: 'Đã xác minh', REJECTED: 'Bị từ chối', DISPUTED: 'Có tranh chấp',
};
export const VERIFICATION_STYLE: Record<string, { bg: string; color: string }> = {
  PENDING: { bg: '#FFF8E5', color: '#B88A00' },
  VERIFIED: { bg: '#E8F9EE', color: '#00963D' },
  REJECTED: { bg: '#FFE9E9', color: '#C23030' },
  DISPUTED: { bg: '#FFEDD4', color: '#A13A17' },
};
export const DOC_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  PENDING_SUBMISSION: { label: 'Chờ nộp', bg: '#F1F1F4', color: '#6B6880' },
  PENDING_REVIEW: { label: 'Chờ duyệt', bg: '#FFF8E5', color: '#B88A00' },
  ACCEPTED: { label: 'Đã chấp nhận', bg: '#E8F9EE', color: '#00963D' },
  REJECTED: { label: 'Bị từ chối', bg: '#FFE9E9', color: '#C23030' },
};
export const DOC_CATEGORY_LABEL: Record<string, string> = {
  SHELTER: 'Trạm', VETERINARY: 'Thú y', APPLICANT: 'Người nhận nuôi', STAFF: 'Nhân viên',
};
export const APPLICATION_STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  SUBMITTED: { bg: '#E0F2FE', color: '#0369A1' },
  PENDING: { bg: '#FFF8E5', color: '#B88A00' },
  NEED_MORE_INFO: { bg: '#FFEDD4', color: '#A13A17' },
  INTERVIEW_SCHEDULED: { bg: '#F4E8FF', color: '#7E22CE' },
  APPROVED: { bg: '#E8F9EE', color: '#00963D' },
  ADOPTION_COMPLETED: { bg: '#DCFCE7', color: '#15803D' },
  CLOSED: { bg: '#FFE9E9', color: '#C23030' },
};
export const APPOINTMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', RESCHEDULED: 'Đổi lịch', CANCELLED: 'Đã huỷ', COMPLETED: 'Đã hoàn thành', REJECTED: 'Bị từ chối',
};
export const HANDOVER_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Đang chờ bàn giao', bg: '#FFF8E5', color: '#B88A00' },
  COMPLETED: { label: 'Đã bàn giao', bg: '#E8F9EE', color: '#00963D' },
  CANCELED: { label: 'Đã huỷ', bg: '#FFE9E9', color: '#C23030' },
};
export const LINK_METHOD_LABEL: Record<string, string> = {
  CONTACT: 'Liên hệ (luồng cũ)', CONTACT_DIRECT: 'Tra cứu email / SĐT', NEARBY: 'Ở gần nhau (nhập mã)',
};
export const LINK_GRANT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Chờ đồng ý', APPROVED: 'Đã đồng ý', DECLINED: 'Từ chối', EXPIRED: 'Hết hạn', CANCELED: 'Đã huỷ',
};
export const PROVIDER_LABEL: Record<string, string> = { local: 'Email / mật khẩu', google: 'Google', apple: 'Apple', facebook: 'Facebook' };
export const ROLE_LABEL: Record<string, string> = { USER: 'Khách hàng', SHELTER: 'Trạm cứu hộ', ADMIN: 'Quản trị' };
export const STAFF_ROLE_LABEL: Record<string, string> = { ADMIN: 'Quản trị trạm', MEMBER: 'Thành viên', VOLUNTEER: 'Tình nguyện viên', VETERINARIAN: 'Bác sĩ thú y' };
export const QR_TAG_STATUS_LABEL: Record<string, string> = { ACTIVE: 'Đang dùng', LOST: 'Báo mất', INACTIVE: 'Chưa kích hoạt' };

/* ------------------------------------------------------------ accent theo tab */

/**
 * Mỗi tab 1 tông màu riêng nhưng cùng "độ sáng" — dùng chung cho ô bento, dock, panel và Section
 * nên khi ô phóng ra thành tab, màu của ô lan sang cả panel (thống nhất mà vẫn dễ phân biệt).
 */
export type TabAccent = { fg: string; bg: string; glow: string };
export const TAB_ACCENT: Record<string, TabAccent> = {
  card: { fg: '#E89B5A', bg: '#FFF4EA', glow: 'rgba(232,155,90,0.34)' },
  pet: { fg: '#F0A862', bg: '#FFF1E2', glow: 'rgba(240,168,98,0.38)' },
  medical: { fg: '#0E9F6E', bg: '#E6F7EF', glow: 'rgba(14,159,110,0.26)' },
  owner: { fg: '#2F7DE1', bg: '#E8F1FD', glow: 'rgba(47,125,225,0.26)' },
  application: { fg: '#8B5CF6', bg: '#F0EAFE', glow: 'rgba(139,92,246,0.28)' },
  scans: { fg: '#4F6BED', bg: '#E9EDFE', glow: 'rgba(79,107,237,0.26)' },
  events: { fg: '#64748B', bg: '#EDF0F4', glow: 'rgba(100,116,139,0.26)' },
};
export const accentOf = (id: string): TabAccent => TAB_ACCENT[id] ?? TAB_ACCENT.card;

/** Easing "bung" dùng chung: nhanh lúc đầu, lướt êm lúc cuối */
export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

/* Nội dung panel hiện dần theo tầng: Section -> từng khối FieldGrid -> từng Field */
const SECTION_V: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE_OUT_EXPO, delay: 0.14, delayChildren: 0.24, staggerChildren: 0.06 } },
};
const GRID_V: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.022 } } };
const FIELD_V: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.34, ease: EASE_OUT_EXPO } },
};

/* ------------------------------------------------------------------ primitives */

export const Section = ({
  id, icon: Icon, title, hint, children,
}: { id: string; icon: React.ElementType; title: string; hint?: React.ReactNode; children: React.ReactNode }) => {
  const a = accentOf(id);
  return (
    <motion.section
      id={`nfc-sec-${id}`} variants={SECTION_V} initial="hidden" animate="show"
      style={{ '--nfc-accent': a.fg, '--nfc-accent-bg': a.bg } as React.CSSProperties}
      className="scroll-mt-4 overflow-hidden rounded-[22px] border border-gray-100 bg-white shadow-[0_2px_14px_rgba(13,6,45,0.04)]"
    >
      <div className="relative flex flex-wrap items-center gap-3 overflow-hidden border-b border-gray-100 px-5 py-4 sm:px-6" style={{ background: `linear-gradient(100deg, ${a.bg} 0%, #fff 70%)` }}>
        <motion.div
          initial={{ scale: 0.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.2 }}
          className="flex h-10 w-10 items-center justify-center rounded-2xl ring-1 ring-black/5" style={{ background: '#fff', color: a.fg, boxShadow: `0 6px 16px ${a.glow}` }}
        ><Icon size={18} /></motion.div>
        <h3 className="text-[17px] font-semibold tracking-tight text-[#0D062D]">{title}</h3>
        {hint && <span className="ml-auto rounded-full bg-white/80 px-3 py-1 text-[12px] font-medium text-gray-500 ring-1 ring-black/5">{hint}</span>}
        {/* vệt sáng quét qua tiêu đề mỗi lần tab mở */}
        <motion.span
          aria-hidden initial={{ x: '-120%', opacity: 0.9 }} animate={{ x: '320%', opacity: 0 }} transition={{ duration: 1.1, ease: 'easeOut', delay: 0.25 }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 -skew-x-12" style={{ background: `linear-gradient(90deg, transparent, ${a.glow}, transparent)` }}
        />
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </motion.section>
  );
};

export const SubTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-3 mt-8 flex items-center gap-3 first:mt-0">
    <p className="shrink-0 text-[11px] font-bold uppercase tracking-[0.14em] text-[color:var(--nfc-accent,#E89B5A)]">{children}</p>
    <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent" />
  </div>
);

export const FieldGrid = ({ children, cols = 3 }: { children: React.ReactNode; cols?: 2 | 3 | 4 }) => (
  <motion.dl variants={GRID_V} className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${cols === 3 ? 'xl:grid-cols-3' : cols === 4 ? 'xl:grid-cols-4' : ''}`}>{children}</motion.dl>
);

/** Trường rỗng vẫn hiện "—" để người xem biết trường đó tồn tại nhưng chưa có dữ liệu */
export const Field = ({
  label, value, mono, wide,
}: { label: string; value?: React.ReactNode; mono?: boolean; wide?: boolean }) => {
  const empty = !hasValue(value) || value === '—';
  return (
    <motion.div variants={FIELD_V} className={`min-w-0 rounded-2xl bg-[#F9F9FB] px-4 py-3 ${wide ? 'sm:col-span-2 xl:col-span-3' : ''}`}>
      <dt className="text-[11.5px] font-medium text-gray-400">{label}</dt>
      <dd className={`mt-1 break-words text-[14px] leading-snug ${empty ? 'text-gray-300' : 'font-semibold text-[#0D062D]'} ${mono ? 'break-all font-mono text-[13px] tracking-wide' : ''}`}>
        {empty ? '—' : value}
      </dd>
    </motion.div>
  );
};

export const Pill = ({ children, bg = '#F1F1F4', color = '#6B6880' }: { children: React.ReactNode; bg?: string; color?: string }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ background: bg, color }}>{children}</span>
);

export const Chips = ({ items, empty = '—', bg, color }: { items: string[]; empty?: string; bg?: string; color?: string }) =>
  items.length === 0 ? (
    <span className="text-[14px] text-gray-300">{empty}</span>
  ) : (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t, i) => <Pill key={`${t}-${i}`} bg={bg} color={color}>{t}</Pill>)}
    </div>
  );

export const TextBlock = ({ label, text }: { label: string; text?: React.ReactNode }) => (
  <div>
    <p className="text-[11.5px] font-medium text-gray-400">{label}</p>
    {hasValue(text) ? (
      <p className="mt-1.5 whitespace-pre-wrap break-words rounded-2xl bg-[#F9F9FB] px-4 py-3 text-[14px] leading-relaxed text-gray-700">{text}</p>
    ) : (
      <p className="mt-1 text-[14px] text-gray-300">—</p>
    )}
  </div>
);

/** Văn bản song ngữ: hiện cả tiếng Việt và tiếng Anh khi khác nhau */
export const BilingualBlock = ({ label, value }: { label: string; value: Localized }) => {
  const b = bilingual(value);
  if (!b) return <TextBlock label={label} text={toText(value)} />;
  return (
    <div>
      <p className="text-[11.5px] font-medium text-gray-400">{label}</p>
      <div className="mt-1.5 space-y-2">
        {([['VI', b.vi], ['EN', b.en]] as const).map(([k, t]) => (
          <div key={k} className="flex gap-3 rounded-2xl bg-[#F9F9FB] px-4 py-3">
            <span className="mt-0.5 h-fit rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-gray-400 ring-1 ring-gray-100">{k}</span>
            <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-gray-700">{t}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-dashed border-gray-200 bg-[#FCFCFD] px-4 py-4 text-[13px] text-gray-500">
    <Inbox size={18} className="shrink-0 text-gray-300" />
    <p>{children}</p>
  </div>
);

export const Notice = ({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: React.ReactNode }) => (
  <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${tone === 'warn' ? 'bg-[#FFF8E5] text-[#8A6A00]' : 'bg-[#F4F4F8] text-gray-600'}`}>
    {tone === 'warn' ? <TriangleAlert size={16} className="mt-0.5 shrink-0" /> : <Info size={16} className="mt-0.5 shrink-0 text-gray-400" />}
    <p>{children}</p>
  </div>
);

/* ---------------------------------------------------------- bảng dùng chung */

export const TableShell = ({ children, minWidth = 560, maxHeight }: { children: React.ReactNode; minWidth?: number; maxHeight?: number }) => (
  <div className="overflow-auto rounded-2xl border border-gray-100" style={maxHeight ? { maxHeight } : undefined}>
    <table className="w-full text-left text-[13px]" style={{ minWidth }}>{children}</table>
  </div>
);

export const THead = ({ cols }: { cols: string[] }) => (
  <thead className="sticky top-0 z-[1] bg-[#FAFAFC] text-[11px] uppercase tracking-wider text-gray-400">
    <tr>{cols.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
  </thead>
);

export const TBODY_CLS = 'divide-y divide-gray-100 [&>tr:hover]:bg-[#FFF9F3]';
export const TD = 'px-4 py-3';

/* ------------------------------------------------------- copy & mã dài (UID) */

export const copyText = async (text: string, okMsg = 'Đã sao chép') => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(okMsg);
  } catch {
    toast.error('Không sao chép được');
  }
};

export const CopyButton = ({ text, label = 'Sao chép', okMsg, className = '' }: { text: string; label?: string; okMsg?: string; className?: string }) => {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.stopPropagation();
        await copyText(text, okMsg);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-gray-600 ring-1 ring-gray-200 transition-colors hover:text-[#E89B5A] hover:ring-[#E89B5A]/50 ${className}`}
    >
      {done ? <Check size={13} className="text-[#00AC47]" /> : <Copy size={13} />} {done ? 'Đã chép' : label}
    </button>
  );
};

/**
 * Hiển thị UID chip: chuỗi liền (copy được, giống app) và dạng nhóm byte cho dễ đọc.
 * Chuỗi liền chính là dòng mã dài hiện trên màn NFC Reader của app khi chạm thẻ.
 */
export const CodeBlock = ({ code, compact = false }: { code: string; compact?: boolean }) => (
  <div className="rounded-2xl border border-[#E89B5A]/25 bg-gradient-to-br from-[#FFF9F3] to-white p-4">
    <div className="flex items-center justify-between gap-2">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E89B5A]">Mã thẻ · UID</p>
      <CopyButton text={code} label="Sao chép" okMsg="Đã sao chép mã thẻ" />
    </div>
    <p className={`mt-2 select-all break-all font-mono font-semibold leading-snug tracking-[0.06em] text-[#0D062D] ${compact ? 'text-[15px]' : 'text-[18px] sm:text-[20px]'}`}>{code || '—'}</p>
    {!compact && code && (
      <p className="mt-1.5 break-words font-mono text-[11.5px] text-gray-400">{groupUid(code)} · {uidBytes(code)} byte</p>
    )}
  </div>
);

export const StatTile = ({ label, value, sub, icon: Icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: React.ElementType }) => (
  <motion.div variants={FIELD_V} className="min-w-0 rounded-2xl bg-[#F9F9FB] px-4 py-3">
    <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-gray-400">{Icon && <Icon size={12} />}{label}</div>
    <p className="mt-1 truncate text-[20px] font-semibold leading-none text-[#0D062D]">{value}</p>
    {sub && <p className="mt-1 truncate text-[11.5px] text-gray-400">{sub}</p>}
  </motion.div>
);

export const Avatar = ({ src, name, size = 48 }: { src?: string | null; name?: string | null; size?: number }) => {
  const initials = (name ?? '?').trim().split(/\s+/).slice(-2).map((p) => p[0]).join('').toUpperCase() || '?';
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ''} style={{ width: size, height: size }} className="shrink-0 rounded-full border border-gray-100 object-cover" />
  ) : (
    <div style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full bg-[#FFF4EA] text-[13px] font-semibold text-[#E89B5A]">{initials}</div>
  );
};

/* -------------------------------------------------------------------- gallery */

/** Lưới ảnh + xem phóng to (← → để chuyển, Esc để đóng) */
export const Gallery = ({ urls, emptyLabel = 'Chưa có ảnh' }: { urls: string[]; emptyLabel?: string }) => {
  const [open, setOpen] = useState<number | null>(null);

  if (urls.length === 0) {
    return (
      <div className="flex h-28 items-center justify-center gap-2 rounded-xl bg-[#F7F7FA] text-[13px] text-gray-400"><ImageOff size={16} /> {emptyLabel}</div>
    );
  }

  const go = (d: number) => setOpen((i) => (i === null ? i : (i + d + urls.length) % urls.length));

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {urls.map((u, i) => (
          <button key={`${u}-${i}`} type="button" onClick={() => setOpen(i)}
            className="group relative aspect-square overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Ảnh ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true"
          onClick={() => setOpen(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.stopPropagation(); setOpen(null); }
            if (e.key === 'ArrowLeft') { e.stopPropagation(); go(-1); }
            if (e.key === 'ArrowRight') { e.stopPropagation(); go(1); }
          }}
          tabIndex={-1} ref={(el) => el?.focus()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[open]} alt="" className="max-h-full max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
          <button type="button" aria-label="Đóng ảnh" onClick={() => setOpen(null)} className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><X size={20} /></button>
          {urls.length > 1 && (
            <>
              <button type="button" aria-label="Ảnh trước" onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronLeft size={22} /></button>
              <button type="button" aria-label="Ảnh sau" onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronRight size={22} /></button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-[12px] text-white">{open + 1} / {urls.length}</span>
            </>
          )}
        </div>
      )}
    </>
  );
};