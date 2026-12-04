// src/modules/shelter/applications/components/NfcAssignModal.tsx
'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-hot-toast';
import { CheckCircle2, CreditCard, Info, Link2, Loader2, Lock, Unlink, X } from 'lucide-react';
import { ResponsiveModal } from '@/components/ResponsiveModal';
import { useNfcPermission } from '@/hooks/useNfcPermission';
import { AdoptionApplication } from '@/types/application';
import {
  describeNfcError,
  isValidNfcUid,
  linkNfcTagToPet,
  LocalizedText,
  NfcTagResult,
  normalizeUid,
  scanNfcUid,
  unlinkNfcTagFromPet,
} from '@/services/nfcWebService';

/**
 * Gán thẻ NFC cho bé của đơn bằng cách NHẬP ID (UID) của thẻ:
 *   1. Nhập ID thẻ, rồi nhập lại lần 2 để xác nhận. Ô xác nhận không cho dán, buộc phải gõ lại
 *      để tránh gán nhầm thẻ do gõ sai.
 *   2. "Kiểm tra thẻ" -> POST /nfc/scan để biết thẻ đang trống, đã gắn bé khác, bị khoá hay là thẻ đối tác.
 *   3. Thẻ trống -> "Gán cho bé ..." -> POST /nfc/tags/:uid/link-pet.
 * Quyền và trạng thái thẻ đều do BE kiểm tra; FE chỉ hiển thị.
 */

type Phase = 'form' | 'checking' | 'result' | 'linking' | 'unlinking';

const txt = (v: LocalizedText | undefined, fallback = '') => {
  if (!v) return fallback;
  if (typeof v === 'string') return v;
  return v.vi ?? v.en ?? fallback;
};

interface NfcAssignModalProps {
  application: AdoptionApplication;
  onClose: () => void;
}

export const NfcAssignModal: React.FC<NfcAssignModalProps> = ({ application, onClose }) => {
  const petId = application.pet?.id ?? null;
  const petName = application.pet?.name || 'bé này';
  const applicantName = application.fullName || application.user?.name || 'người nhận nuôi';
  const { canLink, loading: permLoading } = useNfcPermission();

  const [uidInput, setUidInput] = useState('');
  const [uidConfirm, setUidConfirm] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [result, setResult] = useState<NfcTagResult | null>(null);
  const [checkedUid, setCheckedUid] = useState('');
  const [error, setError] = useState('');
  const [linkedNow, setLinkedNow] = useState(false);

  const uid = normalizeUid(uidInput);
  const uidValid = isValidNfcUid(uid);
  const confirmUid = normalizeUid(uidConfirm);
  const matched = uidValid && uid === confirmUid;
  const busy = phase === 'checking' || phase === 'linking' || phase === 'unlinking';
  const canAct = !permLoading && canLink;

  // Đổi ID -> xoá kết quả cũ, tránh gán thẻ theo kết quả kiểm tra của một ID khác
  const handleUidChange = (value: string) => {
    setUidInput(value);
    setResult(null);
    setCheckedUid('');
    setLinkedNow(false);
    setError('');
    setPhase('form');
  };

  const runCheck = async (tagUid: string) => {
    const data = await scanNfcUid(tagUid);
    setResult(data);
    setCheckedUid(tagUid);
    setPhase('result');
    return data;
  };

  const handleCheck = async () => {
    if (!matched || busy || !canAct) return;
    setError('');
    setPhase('checking');
    try {
      await runCheck(uid);
    } catch (err: any) {
      setError(describeNfcError(err, 'Không kiểm tra được thẻ.'));
      setPhase('form');
    }
  };

  const handleLink = async () => {
    if (!petId || phase !== 'result' || checkedUid !== uid) return;
    setPhase('linking');
    setError('');
    try {
      await linkNfcTagToPet(uid, petId);
      await runCheck(uid); // lấy lại trạng thái: giờ thẻ đã thuộc về bé
      setLinkedNow(true);
      toast.success(`Đã gán thẻ cho bé ${petName}`);
    } catch (err: any) {
      const msg = describeNfcError(err, 'Không gán được thẻ.');
      setError(msg);
      toast.error(msg);
      setPhase('result');
    }
  };

  const handleUnlink = async () => {
    if (phase !== 'result' || checkedUid !== uid) return;
    setPhase('unlinking');
    setError('');
    try {
      await unlinkNfcTagFromPet(uid);
      await runCheck(uid);
      toast.success('Đã gỡ thẻ khỏi bé');
    } catch (err: any) {
      const msg = describeNfcError(err, 'Không gỡ được thẻ.');
      setError(msg);
      toast.error(msg);
      setPhase('result');
    }
  };

  const confirmHint = (() => {
    if (!uidConfirm) return { text: 'Nhập lại đúng ID ở trên (không dán được).', tone: 'muted' as const };
    if (matched) return { text: 'ID khớp.', tone: 'ok' as const };
    return { text: 'ID chưa khớp.', tone: 'error' as const };
  })();

  return (
    <ResponsiveModal onClose={onClose} maxWidth="sm:max-w-[460px]" zIndex="z-[115]">
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4EA] text-[#E89B5A]">
              <CreditCard size={22} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[17px] font-semibold text-[#0D062D]">Gán thẻ NFC</h3>
              <p className="truncate text-[13px] text-gray-500">
                Cho hồ sơ của <b className="text-gray-700">{applicantName}</b> · bé {petName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </div>

        {!permLoading && !canLink && (
          <Notice tone="info" text="Tài khoản của bạn chưa có quyền gán thẻ NFC." />
        )}

        <div className="flex flex-col gap-4">
          <Field
            label="ID thẻ NFC (UID)"
            hint={
              !uidInput || uidValid
                ? 'Ví dụ: 04A3B2C3D4E5F6. Có thể có dấu : hoặc khoảng trắng.'
                : 'ID phải có 8–20 ký tự hex (0–9, A–F) và số ký tự chẵn.'
            }
          >
            <input
              value={uidInput}
              onChange={(e) => handleUidChange(e.target.value)}
              placeholder="04:A3:B2:C3:D4:E5:F6"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={busy || !canAct}
              className={inputClass}
            />
          </Field>

          <Field
            label="Nhập lại ID để xác nhận"
            hint={<span className={hintClass(confirmHint.tone)}>{confirmHint.text}</span>}
          >
            <input
              value={uidConfirm}
              onChange={(e) => setUidConfirm(e.target.value)}
              onPaste={(e) => e.preventDefault()} // buộc gõ lại, không dán
              placeholder="Gõ lại ID thẻ"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={!uidValid || busy || !canAct}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {error && <Notice tone="error" text={error} />}

          {(phase === 'checking' || phase === 'linking' || phase === 'unlinking') && (
            <div className="flex items-center justify-center gap-2 py-3 text-[14px] text-gray-600">
              <Loader2 size={18} className="animate-spin" />
              {phase === 'checking' ? 'Đang kiểm tra thẻ…' : phase === 'linking' ? 'Đang gán thẻ…' : 'Đang gỡ thẻ…'}
            </div>
          )}

          {phase === 'result' && result && checkedUid === uid && (
            <ResultView
              result={result}
              petId={petId}
              petName={petName}
              linkedNow={linkedNow}
              onLink={handleLink}
              onUnlink={handleUnlink}
            />
          )}

          {!busy && (
            <PrimaryButton
              onClick={handleCheck}
              disabled={!matched || !canAct}
              icon={<CreditCard size={17} />}
            >
              {phase === 'result' && checkedUid === uid ? 'Kiểm tra lại' : 'Kiểm tra thẻ'}
            </PrimaryButton>
          )}

          <SecondaryButton onClick={onClose}>Đóng</SecondaryButton>
        </div>
      </div>
    </ResponsiveModal>
  );
};

// ---------------------------------------------------------------------------
// Nút mở modal, dùng để gắn vào bất kỳ modal chi tiết đơn nào
// ---------------------------------------------------------------------------
export const NfcAssignButton: React.FC<{ application: AdoptionApplication }> = ({ application }) => {
  const [open, setOpen] = useState(false);
  const { canLink, loading } = useNfcPermission();
  const hasPet = !!application.pet?.id;

  // Luôn hiện nút để người dùng thấy vị trí; nếu không có quyền thì khoá và ghi rõ lý do
  if (loading) return null;
  const locked = !canLink;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!hasPet || locked}
        title={locked ? 'Tài khoản chưa có quyền gán thẻ NFC' : hasPet ? undefined : 'Đơn này chưa có bé'}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FFF4EA] text-[14px] font-semibold text-[#B5651D] transition-colors hover:bg-[#FFE7CC] disabled:opacity-50"
      >
        <CreditCard size={17} /> Gán thẻ NFC
      </button>
      {locked && (
        <p className="mt-1.5 text-center text-[12px] text-gray-500">
          Tài khoản chưa có quyền gán thẻ NFC. Liên hệ quản trị trạm để được cấp quyền.
        </p>
      )}
      {open &&
        createPortal(
          <NfcAssignModal application={application} onClose={() => setOpen(false)} />,
          document.body
        )}
    </>
  );
};

// ---------------------------------------------------------------------------

const ResultView = ({
  result,
  petId,
  petName,
  linkedNow,
  onLink,
  onUnlink,
}: {
  result: NfcTagResult;
  petId: string | null;
  petName: string;
  linkedNow: boolean;
  onLink: () => void;
  onUnlink: () => void;
}) => {
  if (result.outcome === 'empty' || result.outcome === 'unknown') {
    if (!result.canLink) {
      return <Notice tone="info" text="Thẻ này chưa được gán cho bé nào. Tài khoản của bạn chưa có quyền gán thẻ." />;
    }
    if (!petId) {
      return <Notice tone="error" text="Đơn này chưa có bé để gán thẻ." />;
    }
    return (
      <div className="rounded-2xl border border-gray-200 p-4">
        <p className="text-[14px] font-semibold text-gray-900">
          {result.outcome === 'unknown' ? 'Thẻ chưa đăng ký trong hệ thống' : 'Thẻ trống'}
        </p>
        <p className="mt-1 text-[13px] text-gray-500">
          Gán thẻ này cho bé {petName}. Sau đó chạm thẻ bất kỳ lúc nào để xem hồ sơ.
        </p>
        <PrimaryButton onClick={onLink} icon={<Link2 size={17} />} className="mt-4">
          Gán cho {petName}
        </PrimaryButton>
      </div>
    );
  }

  if (result.outcome === 'pet') {
    const samePet = !!petId && result.pet.id === petId;
    const otherName = txt(result.pet.name, 'bé khác');
    return (
      <div className="flex flex-col gap-3">
        <div className={`flex items-start gap-3 rounded-2xl p-4 ${samePet ? 'bg-[#E8F9EE]' : 'bg-[#FFF4EA]'}`}>
          {samePet ? (
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-[#00963D]" />
          ) : (
            <Info size={22} className="mt-0.5 shrink-0 text-[#D98744]" />
          )}
          <div className="min-w-0">
            <p className={`text-[14px] font-semibold ${samePet ? 'text-[#00963D]' : 'text-[#B5651D]'}`}>
              {samePet ? `Thẻ đã gắn với bé ${petName}` : `Thẻ đang gắn với ${otherName}`}
            </p>
            {!samePet && (
              <p className="mt-1 text-[13px] text-gray-600">
                Gỡ thẻ khỏi {otherName} trước khi gán cho {petName}.
              </p>
            )}
          </div>
        </div>
        {!samePet && result.canUnlink && (
          <SecondaryButton onClick={onUnlink} icon={<Unlink size={16} />}>
            Gỡ thẻ khỏi {otherName}
          </SecondaryButton>
        )}
        {samePet && linkedNow && (
          <p className="text-center text-[13px] text-gray-500">Hoàn tất. Có thể đóng cửa sổ này.</p>
        )}
      </div>
    );
  }

  if (result.outcome === 'brand') {
    return <Notice tone="info" text={`Đây là thẻ của đối tác ${result.brand.name}, không gán cho bé được.`} />;
  }

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4">
      <Lock size={20} className="mt-0.5 shrink-0 text-red-500" />
      <p className="text-[14px] text-red-600">
        Thẻ này đang bị vô hiệu hoá. Hãy kích hoạt lại trong trang Thẻ NFC trước khi gán.
      </p>
    </div>
  );
};

// ---------------------------------------------------------------------------

const inputClass =
  'h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 font-mono text-[15px] uppercase tracking-wider text-gray-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-gray-400 focus:border-[#E89B5A] focus:outline-none focus:ring-2 focus:ring-[#E89B5A]/20 disabled:bg-gray-50 disabled:text-gray-400';

const hintClass = (tone: 'muted' | 'ok' | 'error') =>
  tone === 'ok' ? 'text-[#00963D]' : tone === 'error' ? 'text-red-600' : 'text-gray-500';

const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <label className="block">
    <span className="mb-1.5 block text-[13px] font-medium text-gray-700">{label}</span>
    {children}
    {hint ? <span className="mt-1.5 block text-[12px] text-gray-500">{hint}</span> : null}
  </label>
);

const Notice = ({ tone, text }: { tone: 'info' | 'error'; text: string }) => (
  <div
    className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-[13px] leading-relaxed ${
      tone === 'error' ? 'bg-red-50 text-red-600' : 'bg-[#F5F5F7] text-gray-600'
    }`}
  >
    <Info size={16} className="mt-0.5 shrink-0" />
    <span>{text}</span>
  </div>
);

const PrimaryButton = ({
  onClick,
  children,
  icon,
  disabled,
  className = '',
}: {
  onClick: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E89B5A] text-[14px] font-semibold text-white transition-colors hover:bg-[#D98744] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
  >
    {icon} {children}
  </button>
);

const SecondaryButton = ({
  onClick,
  children,
  icon,
}: {
  onClick: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F7] text-[14px] font-semibold text-gray-700 transition-colors hover:bg-gray-200"
  >
    {icon} {children}
  </button>
);

export default NfcAssignModal;
