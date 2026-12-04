'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from 'framer-motion';
import {
  X, PawPrint, ScanLine, Link2Off, Loader2, User, Power, ChevronLeft, ChevronRight, Printer, Nfc,
  Stethoscope, ClipboardList, ListChecks, RefreshCw, ExternalLink, Pin, PinOff, Lock, Copy, Check,
  ArrowUpRight, Syringe, ShieldAlert,
} from 'lucide-react';
import { ShelterNfcCard, ShelterNfcDetail, fmtDay, getNfcEventMeta, groupUid, timeAgo, uidBytes } from '@/types/nfcCard';
import { APPLICATION_STATUS_LABEL, getPetAgeLabel } from '@/types/application';
import { getPetStatusMeta } from '@/constants/petStatus';
import { getShelterNfcDetail, setShelterNfcCardState, unlinkShelterNfcCard } from '@/services/nfcShelterService';
import { apiErrorMessage } from '@/services/nfcPermissionService';
import NfcCardVisual from './NfcCardVisual';
import NfcStateBadge from './NfcStateBadge';
import { APPLICATION_STATUS_STYLE, Avatar, EASE_OUT_EXPO, GENDER_LABEL, Pill, accentOf, copyText, toText } from './NfcDetailParts';
import {
  ApplicationSection, CardSection, EventsSection, MedicalSection, OwnerSection, PetSection, ScansSection,
} from './NfcDetailSections';

const escapeHtml = (t: string) => t.replace(/[&<>"']/g, (c) => (
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]
));

/** Mở cửa sổ in thẻ với cùng bố cục thẻ mẫu của app */
const printCard = (card: ShelterNfcCard) => {
  const w = window.open('', '_blank', 'width=460,height=700');
  if (!w) { toast.error('Trình duyệt đang chặn cửa sổ in'); return; }
  const off = card.state === 'DISABLED';
  const petImg = `${window.location.origin}/images/nfc/nfc-pet.png`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(card.code)}</title><style>
    @page { size: auto; margin: 14mm; }
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; margin: 0; padding: 28px; display: flex; flex-direction: column; align-items: center; gap: 14px; color: #0D062D; }
    .card { width: 200px; height: 319px; border-radius: 24px; position: relative; overflow: hidden; background: linear-gradient(160deg, #F0A862 0%, #F3B873 50%, #F6C78C 100%); box-shadow: 0 12px 20px rgba(195,102,22,.35), inset 0 0 0 .6px #fff; }
    .off .card { background: linear-gradient(160deg, #A3A1AD 0%, #8E8C99 50%, #B9B7C4 100%); box-shadow: none; }
    .halo { position: absolute; left: 50%; top: 45%; width: 106px; height: 106px; margin: -53px 0 0 -53px; border-radius: 50%; background: rgba(255,236,205,.3); box-shadow: 0 0 36px 10px rgba(255,236,205,.45); }
    .pet { position: absolute; left: 50%; top: 45%; width: 106px; height: 106px; margin: -53px 0 0 -53px; object-fit: contain; }
    .brand { position: absolute; left: 0; right: 0; bottom: 44px; text-align: center; color: rgba(255,246,230,.96); letter-spacing: .27em; font-weight: 300; font-size: 16px; }
    .line { position: absolute; left: 50%; bottom: 36px; width: 20px; height: 1px; margin-left: -10px; background: rgba(255,246,230,.75); }
    .meta { text-align: center; }
    .name { font-size: 18px; font-weight: 600; }
    .code { margin-top: 6px; max-width: 280px; word-break: break-all; font-family: ui-monospace, Menlo, monospace; letter-spacing: .06em; font-size: 13px; font-weight: 600; line-height: 1.4; }
    .bytes { margin-top: 2px; font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: #8A879A; word-break: break-word; max-width: 280px; }
    .state { margin-top: 6px; font-size: 12px; color: #6B6880; }
  </style></head><body class="${off ? 'off' : ''}">
    <div class="card"><div class="halo"></div><img class="pet" src="${petImg}" alt="" /><div class="brand">PawLife</div><div class="line"></div></div>
    <div class="meta"><div class="name">${escapeHtml(card.petName ?? 'Chưa gán pet')}</div><div class="code">${escapeHtml(card.code)}</div><div class="bytes">${escapeHtml(groupUid(card.code))}</div>
    <div class="state">${off ? 'Thẻ đã vô hiệu hoá' : 'Thẻ đang hoạt động'}</div></div>
  </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
};


type SecId = 'card' | 'pet' | 'medical' | 'owner' | 'application' | 'scans' | 'events';

const SECTIONS: { id: SecId; label: string; icon: React.ElementType }[] = [
  { id: 'card', label: 'Thẻ NFC', icon: Nfc },
  { id: 'pet', label: 'Pet', icon: PawPrint },
  { id: 'medical', label: 'Y tế', icon: Stethoscope },
  { id: 'owner', label: 'Chủ pet', icon: User },
  { id: 'application', label: 'Đơn nhận nuôi', icon: ClipboardList },
  { id: 'scans', label: 'Lịch sử quét', icon: ScanLine },
  { id: 'events', label: 'Lịch sử thao tác', icon: ListChecks },
];

const renderSection = (id: SecId, d: ShelterNfcDetail) => {
  switch (id) {
    case 'card': return <CardSection d={d} />;
    case 'pet': return <PetSection d={d} />;
    case 'medical': return <MedicalSection d={d} />;
    case 'owner': return <OwnerSection d={d} />;
    case 'application': return <ApplicationSection d={d} />;
    case 'scans': return <ScansSection d={d} />;
    case 'events': return <EventsSection d={d} />;
  }
};

/* ------------------------------------------------------------ sân khấu thẻ */

/** Thẻ nghiêng 3D theo chuột, sóng NFC lan ra phía sau */
const CardStage = ({ card, scale }: { card: ShelterNfcCard; scale: number }) => {
  const [t, setT] = useState({ x: 0, y: 0 });
  const disabled = card.state === 'DISABLED';
  return (
    <div
      className="relative flex flex-1 items-center justify-center"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setT({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 });
      }}
      onMouseLeave={() => setT({ x: 0, y: 0 })}
    >
      {!disabled && [0, 1, 2].map((i) => (
        <span key={i} className="pointer-events-none absolute rounded-full border border-[#F0A862]/30 animate-ping"
          style={{ width: 150 + i * 90, height: 150 + i * 90, animationDuration: '3.6s', animationDelay: `${i * 0.9}s` }} />
      ))}
      <div style={{ width: 200 * scale, height: 319 * scale, transform: `perspective(900px) rotateY(${t.x * 22}deg) rotateX(${-t.y * 22}deg)`, transition: 'transform .15s ease-out' }}>
        <div style={{ width: 200, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <NfcCardVisual code={card.code} state={card.state} petName={card.petName} petImage={card.petImage} />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------- animation "phóng ra" */

/** Khung cắt (px, tính từ mép host của panel) trùng khít với ô được rê vào + tâm ô để zoom/lan màu từ đó */
type Origin = { top: number; right: number; bottom: number; left: number; cx: number; cy: number; r: number };
const FULL_ORIGIN: Origin = { top: 0, right: 0, bottom: 0, left: 0, cx: 0, cy: 0, r: 26 };
const clipOf = (o: Origin) => `inset(${o.top}px ${o.right}px ${o.bottom}px ${o.left}px round ${o.r}px)`;

/** Thời gian "nạp" khi rê vào ô trước khi nó bung ra (lướt ngang qua không bị nháy) */
const HOVER_INTENT_MS = 170;

/** Panel: mở = clip-path nở từ ô ra toàn khung; đóng = co ngược về đúng ô vừa xem */
const PANEL_V: Variants = {
  closed: (o: Origin) => ({ clipPath: clipOf(o), transition: { duration: 0.42, ease: [0.64, 0, 0.78, 0] } }),
  open: { clipPath: 'inset(0px 0px 0px 0px round 28px)', transition: { duration: 0.66, ease: EASE_OUT_EXPO } },
};
/** Nội dung zoom nhẹ từ tâm ô -> cảm giác ô "phóng to" chứ không chỉ mở khung */
const ZOOM_V: Variants = {
  closed: { scale: 0.78, opacity: 0, transition: { duration: 0.3, ease: [0.64, 0, 0.78, 0] } },
  open: { scale: 1, opacity: 1, transition: { duration: 0.64, ease: EASE_OUT_EXPO, delay: 0.03 } },
};
/** Màu của ô lan ra rồi nhạt dần; lúc co lại thì phủ ngược lên */
const WASH_V: Variants = {
  closed: { opacity: 1, transition: { duration: 0.28 } },
  open: { opacity: 0, transition: { duration: 0.95, ease: 'easeOut', delay: 0.06 } },
};
const DIM_V: Variants = { closed: { opacity: 0 }, open: { opacity: 1 } };
/** Đổi mục khi panel đang mở: trượt theo hướng của mục (trên/dưới trong dock) */
const SWAP_V: Variants = {
  enter: (d: number) => ({ opacity: 0, x: d * 40, scale: 0.975 }),
  center: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.44, ease: EASE_OUT_EXPO } },
};

/* -------------------------------------------------------------- ô bento */

const Tile = ({
  id, label, icon: Icon, index, className = '', photo = false, backdrop, charging, reg, onEnter, onLeave, onPick, children,
}: {
  id: SecId; label: string; icon: React.ElementType; index: number; className?: string; photo?: boolean; backdrop?: React.ReactNode;
  charging: boolean; reg: (id: SecId, el: HTMLElement | null) => void;
  onEnter: (id: SecId) => void; onLeave: () => void; onPick: (id: SecId) => void; children: React.ReactNode;
}) => {
  const a = accentOf(id);
  return (
    <motion.div
      ref={(el) => { reg(id, el); }}
      role="button" tabIndex={0} aria-label={`Mở ${label}`}
      onMouseEnter={() => onEnter(id)} onMouseLeave={onLeave} onFocus={() => onEnter(id)}
      onClick={() => onPick(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(id); } }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: EASE_OUT_EXPO, delay: 0.05 * index } }}
      whileHover={{ y: -5, scale: 1.02, boxShadow: `0 22px 46px ${a.glow}`, transition: { type: 'spring', stiffness: 380, damping: 24 } }}
      whileTap={{ scale: 0.985 }}
      style={{ boxShadow: '0 2px 14px rgba(13,6,45,0.06)' }}
      className={`group relative flex min-h-[150px] min-w-0 cursor-pointer flex-col overflow-hidden rounded-[26px] p-4 text-left outline-none lg:min-h-0 ${photo ? 'bg-[#0D062D]' : 'bg-white'} focus-visible:ring-2 focus-visible:ring-[#E89B5A] ${className}`}
    >
      {backdrop}
      {/* đốm sáng bám theo con trỏ */}
      <span aria-hidden className="pointer-events-none absolute inset-0 z-[1] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(240px circle at var(--mx, 50%) var(--my, 0%), ${photo ? 'rgba(255,255,255,0.2)' : a.glow}, transparent 66%)` }} />
      <div className="relative z-10 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
          style={photo ? { background: 'rgba(255,255,255,0.2)', color: '#fff', backdropFilter: 'blur(8px)' } : { background: a.bg, color: a.fg }}><Icon size={14} /></span>
        <span className={`text-[11.5px] font-bold uppercase tracking-[0.14em] ${photo ? 'text-white/80' : 'text-gray-400'}`}>{label}</span>
        <ArrowUpRight size={16} style={{ color: photo ? '#fff' : a.fg }} className="ml-auto -translate-x-1 translate-y-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100" />
      </div>
      <div className="relative z-10 mt-3 min-h-0 flex-1">{children}</div>
      {/* thanh "nạp" — đầy là ô phóng ra */}
      {charging && (
        <motion.span aria-hidden className="absolute inset-x-0 bottom-0 z-20 h-[3px] origin-left" style={{ background: a.fg }}
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: HOVER_INTENT_MS / 1000, ease: 'linear' }} />
      )}
    </motion.div>
  );
};

const Locked = ({ children = 'Pet của khách — shelter không xem được' }: { children?: React.ReactNode }) => (
  <div className="flex h-full items-center gap-2 text-[13px] text-gray-400"><Lock size={16} className="shrink-0" /> {children}</div>
);

const Skeleton = () => <div className="h-full min-h-[48px] animate-pulse rounded-2xl bg-gray-100" />;

const APP_STEPS = ['Đã nộp', 'Phỏng vấn', 'Duyệt', 'Bàn giao'];
const appStep = (status: string) => (
  status === 'ADOPTION_COMPLETED' ? 3 : status === 'APPROVED' ? 2 : status === 'INTERVIEW_SCHEDULED' ? 1 : status === 'CLOSED' ? -1 : 0
);

const lastDays = (n: number) => Array.from({ length: n }, (_, i) => {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (n - 1 - i)); return d.getTime();
});

/**
 * Chi tiết thẻ NFC, 1 màn hình không cuộn:
 *  - trái: sân khấu thẻ 3D + mã UID + thao tác
 *  - phải: ô bento xem trước từng mục; RÊ CHUỘT vào ô để mở chi tiết đầy đủ dạng panel nổi
 *    (chạm / bấm để ghim panel; điện thoại thì mở toàn màn hình).
 */
export const NfcCardDetailModal = ({
  card, onClose, onChanged, canLink = false, canUnlink = false, onPrev, onNext, position,
}: {
  card: ShelterNfcCard | null;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
  canLink?: boolean;
  canUnlink?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  position?: string;
}) => {
  const [loaded, setLoaded] = useState<{ id: string; data: ShelterNfcDetail } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [open, setOpen] = useState<SecId | null>(null);
  const [pinned, setPinned] = useState(false);
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState({ h: 900, desktop: true });
  const [origin, setOrigin] = useState<Origin>(FULL_ORIGIN);
  const [dir, setDir] = useState(0);
  const [charging, setCharging] = useState<SecId | null>(null);
  const reduceMotion = useReducedMotion();
  const paneRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const tileRefs = useRef<Partial<Record<SecId, HTMLElement>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lockUntil = useRef(0);

  const cardId = card?.id;

  useEffect(() => {
    const on = () => setView({ h: window.innerHeight, desktop: window.innerWidth >= 1024 });
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Đổi thẻ: bỏ dữ liệu cũ, đóng panel
  useEffect(() => {
    setLoaded(null); setError(null); setConfirming(false); setOpen(null); setPinned(false);
  }, [cardId]);
  useEffect(() => { paneRef.current?.scrollTo({ top: 0 }); }, [open]);

  useEffect(() => {
    if (!cardId) return;
    let alive = true;
    getShelterNfcDetail(cardId)
      .then((data) => { if (alive) { setLoaded({ id: cardId, data }); setError(null); } })
      .catch((e) => { if (alive) setError(apiErrorMessage(e, 'Không tải được thông tin thẻ')); });
    return () => { alive = false; };
  }, [cardId, card?.state, card?.scanCount, card?.linkedAt, reloadKey]);

  const closePanel = () => { clearTimeout(timer.current); lockUntil.current = Date.now() + 650; setCharging(null); setOpen(null); setPinned(false); };

  const reg = (id: SecId, el: HTMLElement | null) => { if (el) tileRefs.current[id] = el; else delete tileRefs.current[id]; };

  /** Đo ô -> khung cắt tính theo host của panel (desktop: vùng bento; mobile: cả màn hình) */
  const measure = (id: SecId): Origin => {
    const tile = tileRefs.current[id];
    const desktop = window.innerWidth >= 1024;
    const host = desktop ? sectionRef.current?.getBoundingClientRect() : null;
    if (!tile || reduceMotion || (desktop && !host)) return FULL_ORIGIN;
    const t = tile.getBoundingClientRect();
    const hl = host?.left ?? 0, ht = host?.top ?? 0;
    const hw = host?.width ?? window.innerWidth, hh = host?.height ?? window.innerHeight;
    const left = Math.max(0, t.left - hl), top = Math.max(0, t.top - ht);
    const right = Math.max(0, hw - (t.right - hl)), bottom = Math.max(0, hh - (t.bottom - ht));
    return {
      left: Math.min(left, hw - 48), top: Math.min(top, hh - 48), right: Math.min(right, hw - 48), bottom: Math.min(bottom, hh - 48),
      cx: Math.min(hw, Math.max(0, (t.left + t.right) / 2 - hl)), cy: Math.min(hh, Math.max(0, (t.top + t.bottom) / 2 - ht)), r: 26,
    };
  };

  /** Mở / đổi mục: ghi lại ô gốc (để bung ra & co về đúng ô) và hướng trượt khi đang đổi mục */
  const openTab = (id: SecId) => {
    clearTimeout(timer.current);
    setCharging(null);
    setOrigin(measure(id));
    setDir(open && open !== id ? Math.sign(SECTIONS.findIndex((x) => x.id === id) - SECTIONS.findIndex((x) => x.id === open)) : 0);
    setOpen(id);
  };

  // Esc: huỷ xác nhận -> đóng panel -> đóng modal; ← → đổi thẻ; ↑ ↓ đổi mục khi panel đang mở
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === 'Escape') {
        if (confirming) { if (!unlinking) setConfirming(false); return; }
        if (open) { closePanel(); return; }
        if (!unlinking) onClose();
        return;
      }
      if (confirming) return;
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
      if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const i = SECTIONS.findIndex((x) => x.id === open);
        openTab(SECTIONS[(i + (e.key === 'ArrowDown' ? 1 : -1) + SECTIONS.length) % SECTIONS.length].id);
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [card, onClose, onPrev, onNext, unlinking, confirming, open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!card || typeof document === 'undefined') return null;

  const detail = loaded && loaded.id === card.id ? loaded.data : null;
  const disabled = card.state === 'DISABLED';
  const restricted = !!detail?.restricted;
  const pet = detail?.pet ?? null;
  const owner = detail?.owner ?? null;
  const app = detail?.application ?? null;
  const scale = view.desktop ? Math.min(1.2, Math.max(0.62, (view.h - 500) / 319)) : 0.72;

  // Rê chuột có độ trễ nhỏ (thanh nạp ở đáy ô) để lướt ngang qua không bị nháy
  const hoverIn = (id: SecId, delay = HOVER_INTENT_MS) => {
    clearTimeout(timer.current);
    if (Date.now() < lockUntil.current) return;
    if (!open) setCharging(id);
    timer.current = setTimeout(() => openTab(id), delay);
  };
  const hoverOut = () => { clearTimeout(timer.current); setCharging(null); };
  const pick = (id: SecId) => { openTab(id); setPinned(true); };
  const leaveArea = () => {
    clearTimeout(timer.current);
    if (!pinned && open) timer.current = setTimeout(() => setOpen(null), 300);
  };
  const enterArea = () => { if (open) clearTimeout(timer.current); };

  const doUnlink = async () => {
    setUnlinking(true);
    try {
      await unlinkShelterNfcCard(card.id);
      toast.success('Đã gỡ thẻ khỏi pet');
      await onChanged();
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Không gỡ được thẻ'));
    } finally {
      setUnlinking(false);
      setConfirming(false);
    }
  };

  const doToggle = async () => {
    const next = disabled ? 'ACTIVE' : 'DISABLED';
    setToggling(true);
    try {
      await setShelterNfcCardState(card.id, next);
      toast.success(next === 'DISABLED' ? 'Đã vô hiệu hoá thẻ' : 'Đã kích hoạt lại thẻ');
      await onChanged();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Không đổi được trạng thái thẻ'));
    } finally {
      setToggling(false);
    }
  };

  const copyUid = async () => {
    await copyText(card.code, 'Đã sao chép mã thẻ');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const act = 'flex h-10 items-center justify-center gap-1.5 rounded-2xl px-2 text-[12.5px] font-semibold transition-colors disabled:opacity-60';
  const tp = { onEnter: (id: SecId) => hoverIn(id), onLeave: hoverOut, onPick: pick, reg };

  /* --------------------------------------------------------------- nội dung các ô */
  const petStatus = getPetStatusMeta(pet?.status ?? card.petStatus);
  const photo = pet?.images?.[0]?.url ?? card.petImage ?? null;
  const counts = detail ? lastDays(7).map((d) => detail.scans.filter((x) => { const t = new Date(x.createdAt); t.setHours(0, 0, 0, 0); return t.getTime() === d; }).length) : [];
  const maxCount = Math.max(1, ...counts);
  const meds = [...(pet?.medicalRecords ?? [])].sort((a, b) => +new Date(b.recordDate) - +new Date(a.recordDate));
  const step = app ? appStep(app.status) : 0;
  const appA = accentOf('application');
  const scanA = accentOf('scans');
  const medA = accentOf('medical');

  const tiles = (
    <div className="grid grid-cols-2 gap-3 lg:h-full lg:grid-cols-12 lg:grid-rows-[1.2fr_1fr_1fr]">
      {/* PET — ảnh làm nền */}
      <Tile
        id="pet" index={0} charging={charging === 'pet'} label="Pet" icon={PawPrint} photo className="col-span-2 min-h-[240px] lg:col-span-5 lg:row-span-2" {...tp}
        backdrop={(
          <>
            {photo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              : <div className="absolute inset-0 bg-gradient-to-br from-[#F0A862] to-[#F6C78C]"><PawPrint className="absolute -bottom-6 -right-6 text-white/25" size={190} /></div>}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D062D]/90 via-[#0D062D]/20 to-transparent" />
          </>
        )}
      >
        <div className="flex h-full flex-col justify-end">
          {!detail ? <Skeleton /> : !pet ? (
            <p className="text-[18px] font-semibold text-white">Chưa gán pet</p>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap gap-1.5">
                <Pill bg={petStatus.bg} color={petStatus.color}>{petStatus.label}</Pill>
                {pet.gender && <Pill bg="rgba(255,255,255,0.2)" color="#fff">{GENDER_LABEL[pet.gender] ?? pet.gender}</Pill>}
                {(pet.dob || pet.ageText) && <Pill bg="rgba(255,255,255,0.2)" color="#fff">{pet.dob ? getPetAgeLabel(pet.dob) : pet.ageText}</Pill>}
                {pet.weight != null && <Pill bg="rgba(255,255,255,0.2)" color="#fff">{pet.weight} kg</Pill>}
              </div>
              <p className="truncate text-[28px] font-semibold leading-tight text-white">{pet.name}</p>
              <p className="truncate text-[14px] text-white/80">{toText(pet.species) || '—'} · {toText(pet.breed) || '—'}</p>
            </>
          )}
        </div>
      </Tile>

      {/* THẺ */}
      <Tile id="card" index={1} charging={charging === 'card'} label="Thẻ NFC" icon={Nfc} className="lg:col-span-4" {...tp}>
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-end gap-5">
            <div><p className="text-[36px] font-semibold leading-none text-[#0D062D]">{card.scanCount.toLocaleString('vi-VN')}</p><p className="mt-1 text-[12px] text-gray-400">lượt quét</p></div>
            {detail && <div><p className="text-[22px] font-semibold leading-none text-[#0D062D]">{detail.card.linkCount}</p><p className="mt-1 text-[12px] text-gray-400">lần được gán</p></div>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Pill>{card.chipType}</Pill>
            <Pill bg="#FFF4EA" color="#E89B5A">{card.lastScannedAt ? `Quét ${timeAgo(card.lastScannedAt)}` : 'Chưa từng quét'}</Pill>
          </div>
        </div>
      </Tile>

      {/* CHỦ PET */}
      <Tile id="owner" index={2} charging={charging === 'owner'} label="Chủ pet" icon={User} className="lg:col-span-3" {...tp}>
        {!detail ? <Skeleton /> : restricted ? <Locked /> : !owner ? (
          <p className="text-[13px] text-gray-400">Chưa có chủ — chưa hoàn tất bàn giao.</p>
        ) : (
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center gap-3">
              <Avatar src={owner.avatarUrl} name={owner.name ?? owner.email} size={44} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-[#0D062D]">{owner.name ?? '—'}</p>
                <p className="truncate text-[12px] text-gray-500">{owner.phone ?? owner.email}</p>
              </div>
            </div>
            {detail.applicantFlag && <Pill bg="#FFE9E9" color="#C23030"><ShieldAlert size={12} /> Đang bị gắn cờ</Pill>}
          </div>
        )}
      </Tile>

      {/* ĐƠN NHẬN NUÔI — stepper */}
      <Tile id="application" index={3} charging={charging === 'application'} label="Đơn nhận nuôi" icon={ClipboardList} className="lg:col-span-4" {...tp}>
        {!detail ? <Skeleton /> : restricted ? <Locked /> : !app ? (
          <p className="text-[13px] text-gray-400">Pet chưa có đơn nhận nuôi.</p>
        ) : (
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <Pill {...(APPLICATION_STATUS_STYLE[app.status] ?? {})}>{(APPLICATION_STATUS_LABEL as Record<string, string>)[app.status] ?? app.status}</Pill>
              <span className="truncate text-[12px] text-gray-400">{app.fullName} · {fmtDay(app.createdAt)}</span>
            </div>
            <div className="flex items-start">
              {APP_STEPS.map((l, i) => (
                <div key={l} className="relative flex flex-1 flex-col items-center">
                  {i > 0 && <span className="absolute right-1/2 top-[7px] h-0.5 w-full bg-gray-200"><span className="block h-full origin-left rounded-full transition-transform duration-700" style={{ background: appA.fg, transform: `scaleX(${i <= step ? 1 : 0})`, transitionDelay: `${i * 90}ms` }} /></span>}
                  <span className="relative z-10 h-4 w-4 rounded-full border-2 transition-colors duration-500" style={i <= step ? { borderColor: appA.fg, background: appA.fg, boxShadow: i === step ? `0 0 0 4px ${appA.glow}` : undefined } : { borderColor: '#E5E7EB', background: '#fff' }} />
                  <span className={`mt-1.5 text-[10.5px] ${i <= step ? 'font-semibold text-[#0D062D]' : 'text-gray-400'}`}>{l}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Tile>

      {/* LỊCH SỬ QUÉT — biểu đồ 7 ngày */}
      <Tile id="scans" index={4} charging={charging === 'scans'} label="Lịch sử quét" icon={ScanLine} className="lg:col-span-3" {...tp}>
        {!detail ? <Skeleton /> : (
          <div className="flex h-full flex-col justify-between">
            <p className="text-[12px] text-gray-400"><b className="text-[22px] font-semibold text-[#0D062D]">{counts.reduce((a, b) => a + b, 0)}</b> lượt / 7 ngày</p>
            <div className="flex h-12 items-end gap-1.5">
              {counts.map((c, i) => (
                <motion.span key={i} title={`${c} lượt`} className="flex-1 origin-bottom rounded-md" style={{ background: i === counts.length - 1 ? scanA.fg : scanA.glow, height: `${Math.max(8, (c / maxCount) * 100)}%` }}
                  initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.5, ease: EASE_OUT_EXPO, delay: 0.35 + i * 0.05 }} />
              ))}
            </div>
          </div>
        )}
      </Tile>

      {/* Y TẾ */}
      <Tile id="medical" index={5} charging={charging === 'medical'} label="Y tế" icon={Stethoscope} className="lg:col-span-4" {...tp}>
        {!detail ? <Skeleton /> : restricted ? <Locked>Hồ sơ y tế không hiển thị</Locked> : (
          <div className="flex h-full items-center gap-4">
            <p className="text-[36px] font-semibold leading-none text-[#0D062D]">{meds.length}</p>
            <div className="min-w-0">
              <p className="text-[12px] text-gray-400">bản ghi y tế</p>
              {meds[0] && <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] font-medium text-gray-700"><Syringe size={13} className="shrink-0" style={{ color: medA.fg }} /> {toText(meds[0].recordName) || meds[0].type} · {fmtDay(meds[0].recordDate)}</p>}
            </div>
          </div>
        )}
      </Tile>

      {/* LỊCH SỬ THAO TÁC — 3 sự kiện gần nhất */}
      <Tile id="events" index={6} charging={charging === 'events'} label="Lịch sử thao tác" icon={ListChecks} className="col-span-2 lg:col-span-8" {...tp}>
        {!detail ? <Skeleton /> : detail.events.length === 0 ? <p className="text-[13px] text-gray-400">Chưa có thao tác nào.</p> : (
          <div className="grid h-full grid-cols-1 gap-2 sm:grid-cols-3">
            {detail.events.slice(0, 3).map((e, i) => {
              const m = getNfcEventMeta(e.type);
              return (
                <div key={i} className="min-w-0 rounded-2xl bg-[#F9F9FB] px-3 py-2.5">
                  <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold" style={{ color: m.color }}><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: m.dot }} />{m.label}</p>
                  <p className="mt-0.5 truncate text-[12px] text-gray-500">{e.actorName ?? 'Hệ thống'}</p>
                  <p className="text-[11.5px] text-gray-400">{timeAgo(e.createdAt)}</p>
                </div>
              );
            })}
          </div>
        )}
      </Tile>
    </div>
  );

  /* ------------------------------------------------------------ panel chi tiết "phóng ra" từ ô */
  const openMeta = SECTIONS.find((x) => x.id === open);
  const oa = accentOf(open ?? 'card');
  const OpenIcon = openMeta?.icon ?? Nfc;
  const panel = (
    <AnimatePresence custom={origin}>
      {open && (
        <motion.div
          key="host" custom={origin} initial="closed" animate="open" exit="closed"
          className="fixed inset-0 z-[110] lg:absolute lg:inset-0 lg:z-20"
        >
          {/* lớp tối nhẹ phía sau: các ô còn lại lùi ra khi một ô bung */}
          <motion.div aria-hidden variants={DIM_V} className="absolute inset-0 bg-[#0D062D]/25 lg:rounded-[28px] lg:backdrop-blur-[2px]" />

          <motion.div
            variants={PANEL_V} custom={origin}
            className="absolute inset-0 flex flex-col overflow-hidden bg-white will-change-[clip-path] lg:rounded-[28px] lg:shadow-[0_30px_80px_rgba(13,6,45,0.28)]"
          >
            {/* màu của ô lan ra từ tâm ô */}
            <motion.div
              aria-hidden variants={WASH_V} className="pointer-events-none absolute inset-0 z-[5]"
              style={{ background: `radial-gradient(circle at ${origin.cx}px ${origin.cy}px, ${oa.fg}66 0%, ${oa.glow} 24%, transparent 64%)` }}
            />

            <motion.div variants={ZOOM_V} style={{ transformOrigin: `${origin.cx}px ${origin.cy}px` }} className="relative flex min-h-0 flex-1 flex-col">
              {/* header: tên mục + dock — rê vào icon để đổi mục */}
              <div className="relative z-10 flex shrink-0 items-center gap-2 border-b border-gray-100 bg-white px-3 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] lg:pt-2.5">
                <motion.div
                  key={open} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: EASE_OUT_EXPO, delay: 0.1 }}
                  className="hidden w-[200px] shrink-0 items-center gap-2.5 pl-1 sm:flex"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: oa.bg, color: oa.fg }}><OpenIcon size={17} /></span>
                  <span className="truncate text-[15px] font-semibold text-[#0D062D]">{openMeta?.label}</span>
                </motion.div>

                <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5 overflow-x-auto sm:justify-start">
                  {SECTIONS.map(({ id, label, icon: Icon }) => {
                    const on = open === id;
                    const a = accentOf(id);
                    return (
                      <button
                        key={id} type="button" title={label} aria-label={label} aria-pressed={on}
                        onMouseEnter={() => hoverIn(id, 90)} onMouseLeave={hoverOut} onClick={() => openTab(id)}
                        className={`relative flex h-9 w-10 shrink-0 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#E89B5A] ${on ? '' : 'hover:bg-gray-100'}`}
                      >
                        {/* kích thước nút cố định: đổi mục khi rê chuột không làm các nút xô lệch dưới con trỏ */}
                        {on && (
                          <motion.span
                            layoutId="nfc-dock-pill" transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                            className="absolute inset-0 rounded-full" style={{ background: a.fg, boxShadow: `0 6px 16px ${a.glow}` }}
                          />
                        )}
                        <motion.span
                          animate={{ scale: on ? 1.12 : 1 }} whileHover={{ scale: 1.2, rotate: on ? 0 : -8 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                          className="relative z-10 flex" style={{ color: on ? '#fff' : a.fg }}
                        ><Icon size={16} /></motion.span>
                      </button>
                    );
                  })}
                </div>

                <button type="button" onClick={() => setPinned((p) => !p)} title={pinned ? 'Bỏ ghim (tự đóng khi rời chuột)' : 'Ghim panel'}
                  className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors lg:flex ${pinned ? 'bg-[#FFF4EA] text-[#E89B5A]' : 'text-gray-400 hover:bg-gray-100'}`}>
                  {pinned ? <Pin size={15} /> : <PinOff size={15} />}
                </button>
                <button type="button" onClick={closePanel} aria-label="Đóng chi tiết" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100"><X size={16} /></button>
              </div>

              <div ref={paneRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F5F5F7] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" aria-label={openMeta?.label}>
                {error && !detail && (
                  <div className="flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-red-600">
                    <span>{error}</span>
                    <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Thử lại</button>
                  </div>
                )}
                {!detail && !error && <div className="h-72 animate-pulse rounded-[22px] bg-white" />}
                {detail && (
                  <motion.div key={open} custom={dir} variants={SWAP_V} initial="enter" animate="center" className="space-y-4">
                    {restricted && open !== 'card' && (
                      <div className="rounded-2xl bg-[#FFF8E5] px-4 py-3 text-[13px] leading-relaxed text-[#8A6A00]">
                        Thẻ gắn với pet của khách hàng. Shelter chỉ xem được thông tin thẻ và lịch sử của thẻ.
                      </div>
                    )}
                    {renderSection(open, detail)}
                  </motion.div>
                )}
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(
    <MotionConfig reducedMotion="user">
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#F5F5F7] animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-label="Chi tiết thẻ NFC">
      {/* ---------------------------------------------------------------- header */}
      <header className="shrink-0 border-b border-gray-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6">
          <button type="button" onClick={onClose} disabled={unlinking} aria-label="Đóng"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-gray-600 hover:bg-gray-200 disabled:opacity-40"><X size={18} /></button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[17px] font-semibold text-[#0D062D] sm:text-[19px]">{card.petName ?? 'Thẻ chưa gán pet'}</h3>
              <span className="hidden sm:inline-flex"><NfcStateBadge state={card.state} /></span>
            </div>
            <p title={card.code} className="truncate font-mono text-[12px] tracking-wide text-gray-400">UID · {card.code}</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            {position && <span className="mr-1 hidden text-[12px] text-gray-400 sm:inline">{position}</span>}
            <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Thẻ trước" className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ChevronLeft size={18} /></button>
            <button type="button" onClick={onNext} disabled={!onNext} aria-label="Thẻ sau" className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ChevronRight size={18} /></button>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Tải lại" className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"><RefreshCw size={16} /></button>
          </div>
        </div>
      </header>

      {/* ----------------------------------------------------------------- body */}
      <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)] lg:overflow-hidden">
        <div className="grid h-full gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(320px,26%)_minmax(0,1fr)]">

          {/* -------- trái: sân khấu tối */}
          <aside className="relative flex min-h-0 flex-col overflow-hidden rounded-[28px] bg-[#0D062D] p-5 text-white shadow-[0_20px_50px_rgba(13,6,45,0.35)]">
            <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 38%, rgba(240,168,98,0.42), transparent 58%), radial-gradient(circle at 15% 100%, rgba(120,80,255,0.22), transparent 50%)' }} />
            <div className="relative z-10 flex items-center justify-between">
              <NfcStateBadge state={card.state} />
              <span className="font-mono text-[11px] text-white/50">{card.chipType}</span>
            </div>

            <CardStage card={card} scale={scale} />

            <div className="relative z-10 space-y-3">
              <button type="button" onClick={copyUid} title="Bấm để sao chép"
                className="group block w-full rounded-2xl bg-white/10 px-4 py-3 text-left ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/15">
                <span className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#F0A862]">
                  Mã thẻ · UID
                  <span className="flex items-center gap-1 text-white/60 group-hover:text-white">{copied ? <Check size={12} className="text-[#4ADE80]" /> : <Copy size={12} />}{copied ? 'Đã chép' : 'Sao chép'}</span>
                </span>
                <span className="mt-1.5 block break-all font-mono text-[17px] font-semibold leading-snug tracking-[0.06em]">{card.code}</span>
                <span className="mt-1 block break-words font-mono text-[11px] text-white/45">{groupUid(card.code)} · {uidBytes(card.code)} byte</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                {card.petId && card.isShelterPet && (
                  <Link href={`/shelter/pets/${card.petId}`} className={`${act} col-span-2 bg-[#E89B5A] text-white shadow-[0_8px_20px_rgba(232,155,90,0.4)] hover:bg-[#D98744]`}>
                    <ExternalLink size={14} /> Mở hồ sơ pet
                  </Link>
                )}
                <button type="button" onClick={() => printCard(card)} className={`${act} ${card.petId && canLink && card.state !== 'UNASSIGNED' ? '' : 'col-span-2'} bg-white/10 text-white hover:bg-white/20`}>
                  <Printer size={14} /> In thẻ
                </button>
                {card.petId && canLink && card.state !== 'UNASSIGNED' && (
                  <button type="button" disabled={toggling} onClick={doToggle} title={disabled ? undefined : 'Vô hiệu hoá khi thẻ bị mất hoặc nghi bị sao chép'}
                    className={`${act} ${disabled ? 'bg-[#4ADE80]/20 text-[#86EFAC] hover:bg-[#4ADE80]/30' : 'bg-[#F87171]/20 text-[#FCA5A5] hover:bg-[#F87171]/30'}`}>
                    {toggling ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}{disabled ? 'Kích hoạt' : 'Vô hiệu hoá'}
                  </button>
                )}
                {card.petId && canUnlink && (
                  <button type="button" onClick={() => setConfirming(true)} className={`${act} col-span-2 text-white/60 ring-1 ring-white/15 hover:bg-white/10 hover:text-white`}>
                    <Link2Off size={14} /> Gỡ thẻ khỏi pet
                  </button>
                )}
              </div>
            </div>
          </aside>

          {/* -------- phải: bento + panel nổi */}
          <section ref={sectionRef} className="relative min-h-0 min-w-0" onMouseEnter={enterArea} onMouseLeave={leaveArea}>
            {tiles}
            {panel}
          </section>
        </div>
      </div>

      {/* ------------------------------------------------------ xác nhận gỡ thẻ */}
      {confirming && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0D062D]/50 p-4 backdrop-blur-[2px]" onClick={() => !unlinking && setConfirming(false)}>
          <div className="w-full max-w-[400px] rounded-[24px] bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE9E9] text-[#C23030]"><Link2Off size={22} /></div>
            <h4 className="text-[18px] font-semibold text-[#0D062D]">Gỡ thẻ khỏi pet?</h4>
            <p className="mt-2 text-[14px] leading-relaxed text-gray-600">Thẻ sẽ rời khỏi <b>{card.petName}</b>, về kho và có thể gán lại cho pet khác. Lịch sử quét vẫn được giữ.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={unlinking} onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-full bg-[#F5F5F7] text-[14px] font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50">Huỷ</button>
              <button type="button" disabled={unlinking} onClick={doUnlink} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-red-500 text-[14px] font-semibold text-white hover:bg-red-600 disabled:opacity-60">
                {unlinking && <Loader2 size={16} className="animate-spin" />} Gỡ thẻ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>,
    document.body,
  );
};

export default NfcCardDetailModal;