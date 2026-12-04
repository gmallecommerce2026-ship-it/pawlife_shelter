'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  X, PawPrint, ScanLine, Link2Off, Loader2, User, Power, ChevronLeft, ChevronRight, Printer, Nfc,
  Stethoscope, ClipboardList, ListChecks, RefreshCw, ExternalLink, Activity, Clock3,
} from 'lucide-react';
import { ShelterNfcCard, ShelterNfcDetail, groupUid, timeAgo } from '@/types/nfcCard';
import { APPLICATION_STATUS_LABEL } from '@/types/application';
import { getPetStatusMeta } from '@/constants/petStatus';
import { getShelterNfcDetail, setShelterNfcCardState, unlinkShelterNfcCard } from '@/services/nfcShelterService';
import { apiErrorMessage } from '@/services/nfcPermissionService';
import NfcCardVisual from './NfcCardVisual';
import NfcStateBadge from './NfcStateBadge';
import { APPLICATION_STATUS_STYLE, CodeBlock, Pill, StatTile, toText } from './NfcDetailParts';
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

/**
 * Chi tiết thẻ NFC gói gọn trong 1 màn hình, không cuộn trang:
 *  - trái: thẻ + mã UID + thao tác
 *  - giữa: danh sách mục kèm tóm tắt — RÊ CHUỘT vào mục nào là chi tiết mục đó mở ở khung phải
 *  - phải: chi tiết đầy đủ (cuộn riêng trong khung). Trên điện thoại: chạm mục để mở dạng sheet.
 * Dữ liệu lấy từ GET /nfc/shelter/tags/:id/detail.
 */
export const NfcCardDetailModal = ({
  card, onClose, onChanged, canLink = false, canUnlink = false, onPrev, onNext, position,
}: {
  card: ShelterNfcCard | null;
  onClose: () => void;
  /** Gọi sau khi gỡ / đổi trạng thái thẻ để trang tải lại danh sách */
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
  const [active, setActive] = useState<SecId>('card');
  const [sheet, setSheet] = useState(false); // điện thoại: mở chi tiết toàn màn hình
  const paneRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>();

  const cardId = card?.id;

  // Đổi thẻ: bỏ dữ liệu cũ, về mục đầu
  useEffect(() => {
    setLoaded(null);
    setError(null);
    setConfirming(false);
    setActive('card');
    setSheet(false);
  }, [cardId]);

  // Đổi mục: khung chi tiết về đầu
  useEffect(() => { paneRef.current?.scrollTo({ top: 0 }); }, [active]);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  // Tải chi tiết; tải lại khi thẻ đổi trạng thái / có lượt quét mới / gán lại (realtime từ danh sách)
  useEffect(() => {
    if (!cardId) return;
    let alive = true;
    getShelterNfcDetail(cardId)
      .then((data) => { if (alive) { setLoaded({ id: cardId, data }); setError(null); } })
      .catch((e) => { if (alive) setError(apiErrorMessage(e, 'Không tải được thông tin thẻ')); });
    return () => { alive = false; };
  }, [cardId, card?.state, card?.scanCount, card?.linkedAt, reloadKey]);

  // Esc đóng (hoặc huỷ xác nhận / đóng sheet), ← → chuyển thẻ, ↑ ↓ chuyển mục; khoá cuộn nền
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === 'Escape') {
        if (confirming) { if (!unlinking) setConfirming(false); return; }
        if (sheet) { setSheet(false); return; }
        if (!unlinking) onClose();
        return;
      }
      if (confirming) return;
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const i = SECTIONS.findIndex((x) => x.id === active);
        const n = (i + (e.key === 'ArrowDown' ? 1 : -1) + SECTIONS.length) % SECTIONS.length;
        setActive(SECTIONS[n].id);
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [card, onClose, onPrev, onNext, unlinking, confirming, sheet, active]);

  if (!card || typeof document === 'undefined') return null;

  const detail = loaded && loaded.id === card.id ? loaded.data : null;
  const disabled = card.state === 'DISABLED';
  const pet = detail?.pet ?? null;
  const owner = detail?.owner ?? null;
  const app = detail?.application ?? null;
  const petStatus = getPetStatusMeta(card.petStatus);

  // Rê chuột có độ trễ nhỏ để lướt ngang qua không bị nháy
  const hoverTo = (id: SecId) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setActive(id), 90);
  };
  const pick = (id: SecId) => { clearTimeout(hoverTimer.current); setActive(id); setSheet(true); };

  const summary = (id: SecId): React.ReactNode => {
    if (!detail) return '…';
    const hidden = detail.restricted && id !== 'card' && id !== 'scans' && id !== 'events' && id !== 'pet';
    if (hidden) return 'Không hiển thị';
    switch (id) {
      case 'card': return `${card.scanCount.toLocaleString('vi-VN')} lượt quét · ${card.lastScannedAt ? timeAgo(card.lastScannedAt) : 'chưa quét'}`;
      case 'pet': return pet ? `${pet.name} · ${toText(pet.breed) || toText(pet.species) || '—'}` : 'Chưa gán pet';
      case 'medical': return `${pet?.medicalRecords?.length ?? 0} bản ghi`;
      case 'owner': return owner ? (owner.name ?? owner.email) : 'Chưa có chủ';
      case 'application': return app
        ? <Pill {...(APPLICATION_STATUS_STYLE[app.status] ?? {})}>{(APPLICATION_STATUS_LABEL as Record<string, string>)[app.status] ?? app.status}</Pill>
        : 'Không có đơn';
      case 'scans': return `${detail.scans.length} lượt gần nhất`;
      case 'events': return `${detail.events.length} sự kiện`;
    }
  };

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

  const btn = 'flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-2 text-[12.5px] font-semibold transition-colors disabled:opacity-60';
  const activeMeta = SECTIONS.find((x) => x.id === active)!;

  // Nội dung chi tiết dùng chung cho khung phải (desktop) và sheet (điện thoại)
  const content = (
    <>
      {error && !detail && (
        <div className="flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-red-600">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Thử lại</button>
        </div>
      )}
      {!detail && !error && <div className="h-72 animate-pulse rounded-[22px] bg-white" />}
      {detail && (
        <div key={active} className="space-y-4 animate-in fade-in slide-in-from-right-2 duration-200">
          {detail.restricted && active !== 'card' && (
            <div className="rounded-2xl bg-[#FFF8E5] px-4 py-3 text-[13px] leading-relaxed text-[#8A6A00]">
              Thẻ gắn với pet của khách hàng. Shelter chỉ xem được thông tin thẻ và lịch sử của thẻ.
            </div>
          )}
          {renderSection(active, detail)}
        </div>
      )}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#F5F5F7] animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-label="Chi tiết thẻ NFC">
      {/* ---------------------------------------------------------------- header */}
      <header className="shrink-0 border-b border-gray-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6">
          <button type="button" onClick={onClose} disabled={unlinking} aria-label="Đóng"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-gray-600 hover:bg-gray-200 disabled:opacity-40">
            <X size={18} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[17px] font-semibold text-[#0D062D] sm:text-[19px]">{card.petName ?? 'Thẻ chưa gán pet'}</h3>
              <span className="hidden sm:inline-flex"><NfcStateBadge state={card.state} /></span>
            </div>
            <p title={card.code} className="truncate font-mono text-[12px] tracking-wide text-gray-400">UID · {card.code}</p>
          </div>

          <div className="ml-auto flex items-center gap-1">
            {position && <span className="mr-1 hidden text-[12px] text-gray-400 sm:inline">{position}</span>}
            <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Thẻ trước"
              className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ChevronLeft size={18} /></button>
            <button type="button" onClick={onNext} disabled={!onNext} aria-label="Thẻ sau"
              className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ChevronRight size={18} /></button>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Tải lại"
              className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"><RefreshCw size={16} /></button>
          </div>
        </div>
      </header>

      {/* ----------------------------------------------------------------- body: vừa khít màn hình */}
      <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)] lg:overflow-hidden">
        <div className="mx-auto grid h-full max-w-[1500px] gap-4 p-4 sm:p-5 lg:grid-cols-[280px_300px_minmax(0,1fr)]">

          {/* ---------------------------------------------- cột 1: thẻ + mã UID + thao tác */}
          <aside className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto">
            <div className="overflow-hidden rounded-[22px] border border-gray-100 bg-white shadow-[0_2px_14px_rgba(13,6,45,0.05)]">
              <div className={`flex flex-col items-center px-4 pb-3 pt-5 ${disabled ? 'bg-gradient-to-b from-[#ECECF1] to-white' : 'bg-gradient-to-b from-[#FFF0DF] to-white'}`}>
                {/* Thu nhỏ thẻ 70% để cả cột vừa một màn hình */}
                <div style={{ width: 140, height: 224 }}>
                  <div style={{ width: 200, transform: 'scale(0.7)', transformOrigin: 'top left' }}>
                    <NfcCardVisual code={card.code} state={card.state} petName={card.petName} petImage={card.petImage} />
                  </div>
                </div>
                <div className="mt-3"><NfcStateBadge state={card.state} /></div>
              </div>

              <div className="space-y-3 px-4 pb-4">
                <CodeBlock code={card.code} compact />
                <div className="grid grid-cols-2 gap-2">
                  <StatTile icon={Activity} label="Lượt quét" value={card.scanCount.toLocaleString('vi-VN')} />
                  <StatTile icon={Clock3} label="Gần nhất" value={card.lastScannedAt ? timeAgo(card.lastScannedAt) : 'Chưa quét'} />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {card.petId && card.isShelterPet && (
                    <Link href={`/shelter/pets/${card.petId}`} className={`${btn} col-span-2 bg-[#E89B5A] text-white shadow-[0_6px_16px_rgba(232,155,90,0.35)] hover:bg-[#D98744]`}>
                      <ExternalLink size={14} /> Mở hồ sơ pet
                    </Link>
                  )}
                  <button type="button" onClick={() => printCard(card)} className={`${btn} ${card.petId && canLink && card.state !== 'UNASSIGNED' ? '' : 'col-span-2'} bg-[#F5F5F7] text-gray-700 hover:bg-gray-200`}>
                    <Printer size={14} /> In thẻ
                  </button>
                  {card.petId && canLink && card.state !== 'UNASSIGNED' && (
                    <button type="button" disabled={toggling} onClick={doToggle}
                      title={disabled ? undefined : 'Vô hiệu hoá khi thẻ bị mất hoặc nghi bị sao chép'}
                      className={`${btn} ${disabled ? 'bg-[#E8F9EE] text-[#00963D] hover:bg-[#d4f3e0]' : 'bg-[#FFE9E9] text-[#C23030] hover:bg-[#ffd9d9]'}`}>
                      {toggling ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
                      {disabled ? 'Kích hoạt' : 'Vô hiệu hoá'}
                    </button>
                  )}
                  {card.petId && canUnlink && (
                    <button type="button" onClick={() => setConfirming(true)}
                      className={`${btn} col-span-2 bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-red-50 hover:text-red-600 hover:ring-red-200`}>
                      <Link2Off size={14} /> Gỡ thẻ khỏi pet
                    </button>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {/* ---------------------------------------------- cột 2: các mục (rê chuột để mở) */}
          <nav className="flex min-h-0 flex-col gap-2 lg:overflow-y-auto" aria-label="Các mục thông tin" onMouseLeave={() => clearTimeout(hoverTimer.current)}>
            <p className="hidden px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400 lg:block">Rê chuột vào mục để xem chi tiết</p>
            {SECTIONS.map(({ id, label, icon: Icon }) => {
              const on = active === id;
              return (
                <button
                  key={id} type="button"
                  onMouseEnter={() => hoverTo(id)} onFocus={() => setActive(id)} onClick={() => pick(id)}
                  aria-current={on}
                  className={`group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all ${on
                    ? 'border-[#E89B5A]/40 bg-white shadow-[0_6px_18px_rgba(232,155,90,0.18)] lg:translate-x-1'
                    : 'border-transparent bg-white/60 hover:bg-white'}`}
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${on ? 'bg-[#E89B5A] text-white' : 'bg-[#FFF4EA] text-[#E89B5A]'}`}><Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-[#0D062D]">{label}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-gray-500">{summary(id)}</span>
                  </span>
                  <ChevronRight size={16} className={`shrink-0 transition-all ${on ? 'text-[#E89B5A]' : 'text-gray-300 group-hover:text-gray-400'}`} />
                </button>
              );
            })}
          </nav>

          {/* ---------------------------------------------- cột 3: chi tiết (desktop) */}
          <main ref={paneRef} className="hidden min-h-0 min-w-0 overflow-y-auto rounded-[24px] bg-[#EFEFF3]/70 p-3 lg:block" aria-label={activeMeta.label}>
            {content}
          </main>
        </div>
      </div>

      {/* ----------------------------------------- điện thoại: chi tiết mở toàn màn hình */}
      {sheet && (
        <div className="fixed inset-0 z-[110] flex flex-col bg-[#F5F5F7] animate-in slide-in-from-bottom-4 duration-200 lg:hidden">
          <div className="flex shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
            <button type="button" onClick={() => setSheet(false)} aria-label="Quay lại"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-gray-600"><ChevronLeft size={18} /></button>
            <p className="text-[16px] font-semibold text-[#0D062D]">{activeMeta.label}</p>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">{content}</div>
        </div>
      )}

      {/* ------------------------------------------------------ xác nhận gỡ thẻ */}
      {confirming && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0D062D]/50 p-4 backdrop-blur-[2px]" onClick={() => !unlinking && setConfirming(false)}>
          <div className="w-full max-w-[400px] rounded-[24px] bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE9E9] text-[#C23030]"><Link2Off size={22} /></div>
            <h4 className="text-[18px] font-semibold text-[#0D062D]">Gỡ thẻ khỏi pet?</h4>
            <p className="mt-2 text-[14px] leading-relaxed text-gray-600">
              Thẻ sẽ rời khỏi <b>{card.petName}</b>, về kho và có thể gán lại cho pet khác. Lịch sử quét vẫn được giữ.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={unlinking} onClick={() => setConfirming(false)}
                className="h-11 flex-1 rounded-full bg-[#F5F5F7] text-[14px] font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50">Huỷ</button>
              <button type="button" disabled={unlinking} onClick={doUnlink}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-red-500 text-[14px] font-semibold text-white hover:bg-red-600 disabled:opacity-60">
                {unlinking && <Loader2 size={16} className="animate-spin" />} Gỡ thẻ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

export default NfcCardDetailModal;
