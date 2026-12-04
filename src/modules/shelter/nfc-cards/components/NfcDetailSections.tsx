'use client';

import React from 'react';
import Link from 'next/link';
import {
  Nfc, PawPrint, Stethoscope, User, ClipboardList, ScanLine, ListChecks, ExternalLink, MapPin, ShieldAlert,
  FileText, StickyNote, Handshake, CalendarClock, Syringe, QrCode, Mail, Phone, Tag as TagIcon,
  Activity, Link2, Clock3, Cat, Dog,
} from 'lucide-react';
import {
  SCAN_OUTCOME_LABEL, ShelterNfcDetail, describeNfcEventMeta, fmtDateTime, fmtDay, getNfcEventMeta, timeAgo,
} from '@/types/nfcCard';
import { ADOPTION_COMMITMENTS_LIST, APPLICATION_STATUS_LABEL, NOTE_TYPE_OPTIONS, getPetAgeLabel } from '@/types/application';
import { buildPdfTranslated } from '@/utils/adoptionFormI18n';
import { getApplicantFlagLabel } from '@/constants/applicantFlag';
import { getPetStatusMeta } from '@/constants/petStatus';
import NfcStateBadge from './NfcStateBadge';
import {
  APPLICATION_STATUS_STYLE, APPOINTMENT_STATUS_LABEL, Avatar, BilingualBlock, Chips, DOC_CATEGORY_LABEL, DOC_STATUS,
  CodeBlock, Empty, Field, FieldGrid, GENDER_LABEL, Gallery, StatTile, TableShell, THead, TBODY_CLS, HANDOVER_STATUS, LINK_GRANT_STATUS_LABEL, LINK_METHOD_LABEL, Notice,
  PROVIDER_LABEL, Pill, QR_TAG_STATUS_LABEL, ROLE_LABEL, STAFF_ROLE_LABEL, SIZE_LABEL, Section, SubTitle, TextBlock,
  VACCINATION_LABEL, VERIFICATION_LABEL, VERIFICATION_STYLE, fmtCoord, hasValue, mapsUrl, toList, toText, yesNo, yn,
} from './NfcDetailParts';

type Detail = ShelterNfcDetail;

const SCAN_OUTCOME_STYLE: Record<string, { bg: string; color: string }> = {
  pet: { bg: '#E8F9EE', color: '#00963D' },
  brand: { bg: '#F4E8FF', color: '#7E22CE' },
  empty: { bg: '#F1F1F4', color: '#6B6880' },
};

const imageUrls = (v: unknown): string[] => {
  if (!Array.isArray(v)) return typeof v === 'string' && v ? [v] : [];
  return v.map((x) => (typeof x === 'string' ? x : (x as any)?.url)).filter((x): x is string => typeof x === 'string' && !!x);
};

const phoneLink = (p?: string | null) => (p ? <a href={`tel:${p}`} className="text-[#E89B5A] hover:underline">{p}</a> : null);
const mailLink = (m?: string | null) => (m ? <a href={`mailto:${m}`} className="break-all text-[#E89B5A] hover:underline">{m}</a> : null);
const isAgreed = (val: unknown): boolean => {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') return ['có', 'co', 'yes', 'true', 'đồng ý', 'dong y', '1'].includes(val.trim().toLowerCase());
  return false;
};
const readCommitment = (raw: any, key: string, label: string): boolean => {
  let c = raw;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch { return false; } }
  if (!c) return false;
  if (Array.isArray(c)) return c.includes(key) || c.includes(label);
  return isAgreed(c[key] ?? c[label]);
};
const dateOnly = (d?: string | null) => (d ? fmtDay(d) : null);

/* ================================================================== THẺ */

export const CardSection = ({ d }: { d: Detail }) => {
  const c = d.card;
  const by = c.linkedBy;
  return (
    <Section id="card" icon={Nfc} title="Thông tin thẻ NFC">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <CodeBlock code={c.code} />
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1 xl:grid-cols-3">
          <StatTile icon={Activity} label="Lượt quét" value={c.scanCount.toLocaleString('vi-VN')} />
          <StatTile icon={Link2} label="Lần được gán" value={c.linkCount.toLocaleString('vi-VN')} />
          <StatTile icon={Clock3} label="Quét gần nhất" value={c.lastScannedAt ? timeAgo(c.lastScannedAt) : 'Chưa quét'} />
        </div>
      </div>
      <p className="mt-2 text-[12px] text-gray-400">Mã này trùng với dòng “UID” trên màn NFC Reader của app khi chạm thẻ.</p>

      <SubTitle>Chi tiết thẻ</SubTitle>
      <FieldGrid>
        <Field label="Trạng thái" value={<NfcStateBadge state={c.state} />} />
        <Field label="Loại chip" value={c.chipType} />
        <Field label="Quét gần nhất lúc" value={c.lastScannedAt ? fmtDateTime(c.lastScannedAt) : 'Chưa từng quét'} />
        <Field label="Ngày gán cho pet hiện tại" value={fmtDateTime(c.linkedAt)} />
        <Field label="Thẻ được tạo trong hệ thống" value={fmtDateTime(c.createdAt)} />
        <Field label="Cập nhật lần cuối" value={fmtDateTime(c.updatedAt)} />
        <Field label="Trạm gán thẻ" value={c.shelter?.name} />
      </FieldGrid>

      <SubTitle>Người gán thẻ</SubTitle>
      {by ? (
        <div className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-[#FCFCFD] p-4">
          <Avatar src={by.avatarUrl} name={by.name ?? by.email} size={52} />
          <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 sm:grid-cols-2">
            <p className="truncate text-[15px] font-semibold text-[#0D062D]">{by.name ?? '—'}</p>
            <p className="text-[13px] text-gray-500">{by.shelterRole ? STAFF_ROLE_LABEL[by.shelterRole] ?? by.shelterRole : 'Không có vai trò trạm'}</p>
            <p className="flex items-center gap-1.5 truncate text-[13px] text-gray-600"><Mail size={13} /> {mailLink(by.email) ?? '—'}</p>
            <p className="flex items-center gap-1.5 text-[13px] text-gray-600"><Phone size={13} /> {phoneLink(by.phone) ?? '—'}</p>
          </div>
        </div>
      ) : <Empty>Không có thông tin người gán.</Empty>}

      <SubTitle>Nhật ký đồng ý gán thẻ của chủ pet</SubTitle>
      {d.linkGrants.length === 0 ? (
        <Empty>Không có yêu cầu đồng ý nào giữa người gán và chủ pet này (thẻ có thể được gán cho pet của chính trạm).</Empty>
      ) : (
        <TableShell minWidth={640}>
            <THead cols={['Cách xác thực', 'Trạng thái', 'Tạo lúc', 'Đồng ý lúc', 'Hết hạn', 'Số lần gán', 'Gán gần nhất']} />
            <tbody className={TBODY_CLS}>
              {d.linkGrants.map((g, i) => (
                <tr key={i}>
                  <td className="px-4 py-3">{LINK_METHOD_LABEL[g.method] ?? g.method}</td>
                  <td className="px-4 py-3">{LINK_GRANT_STATUS_LABEL[g.status] ?? g.status}</td>
                  <td className="px-4 py-3">{fmtDateTime(g.createdAt)}</td>
                  <td className="px-4 py-3">{fmtDateTime(g.approvedAt)}</td>
                  <td className="px-4 py-3">{fmtDateTime(g.expiresAt)}</td>
                  <td className="px-4 py-3">{g.linkCount}</td>
                  <td className="px-4 py-3">{fmtDateTime(g.lastLinkedAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
      )}
      <p className="mt-4 text-[12px] text-gray-400">Token công khai và mã băm của thẻ không được hiển thị để tránh bị sao chép.</p>
    </Section>
  );
};

/* ================================================================== PET */

export const PetSection = ({ d }: { d: Detail }) => {
  const p = d.pet;
  if (!p) {
    return <Section id="pet" icon={PawPrint} title="Thông tin pet"><Empty>Thẻ chưa được gán cho pet nào.</Empty></Section>;
  }

  if (d.restricted) {
    const st = getPetStatusMeta(p.status);
    return (
      <Section id="pet" icon={PawPrint} title="Thông tin pet">
        <Notice tone="warn">
          Thẻ gắn với pet của khách hàng. Hồ sơ pet, thông tin chủ và đơn nhận nuôi thuộc về khách nên shelter chỉ xem được thông tin thẻ.
        </Notice>
        <div className="mt-4">
          <FieldGrid>
            <Field label="Tên pet" value={p.name} />
            <Field label="Loài" value={toText(p.species)} />
            <Field label="Giống" value={toText(p.breed)} />
            <Field label="Trạng thái" value={<Pill bg={st.bg} color={st.color}>{st.label}</Pill>} />
          </FieldGrid>
        </div>
      </Section>
    );
  }

  const st = getPetStatusMeta(p.status);
  const photos = p.images.map((i) => i.url);
  const lost = p.lostLocation || p.lostDate || p.lostDateTime || hasValue(p.lostDetails) || p.lostContactName || p.lostContactPhone || p.lostLatitude != null;
  const traits = [...toList(p.traitsList?.map((t) => t.name)), ...toList(p.personalityTags)];

  return (
    <Section id="pet" icon={PawPrint} title="Thông tin pet" hint={`Mã nội bộ: ${p.id}`}>
      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-[#FFF9F3] to-[#F9F9FB] p-4">
        <Avatar src={photos[0]} name={p.name} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-semibold text-[#0D062D]">{p.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-gray-500">
            {/mèo|cat/i.test(toText(p.species)) ? <Cat size={14} /> : <Dog size={14} />}
            {toText(p.species) || '—'} · {toText(p.breed) || '—'}
          </p>
        </div>
        <Pill bg={st.bg} color={st.color}>{st.label}</Pill>
      </div>
      <Gallery urls={photos} />

      <SubTitle>Nhận diện</SubTitle>
      <FieldGrid>
        <Field label="Tên pet" value={p.name} />
        <Field label="Trạng thái" value={<Pill bg={st.bg} color={st.color}>{st.label}</Pill>} />
        <Field label="Trạng thái trước khi bàn giao" value={p.preAdoptionStatus ? getPetStatusMeta(p.preAdoptionStatus).label : null} />
        <Field label="Mã pet do trạm đặt" value={p.idSetByShelter} mono />
        <Field label="Mã nội bộ của trạm" value={p.shelterInternalId} mono />
        <Field label="Số microchip" value={p.microchipNumber} mono />
        <Field label="Loài" value={toText(p.species)} />
        <Field label="Giống" value={toText(p.breed)} />
        <Field label="Màu lông" value={toText(p.color)} />
        <Field label="Giới tính" value={p.gender ? GENDER_LABEL[p.gender] ?? p.gender : null} />
        <Field label="Kích cỡ" value={p.size ? SIZE_LABEL[p.size] ?? p.size : null} />
        <Field label="Cân nặng" value={p.weight != null ? `${p.weight} kg` : null} />
        <Field label="Ngày sinh" value={dateOnly(p.dob)} />
        <Field label="Tuổi" value={p.dob ? getPetAgeLabel(p.dob) : p.ageText} />
        <Field label="Tuổi (chữ nhập tay)" value={p.ageText} />
        <Field label="Khu vực" value={p.area} />
        <Field label="Ngày tên pet được đổi gần nhất" value={fmtDateTime(p.nameLastUpdatedAt)} />
      </FieldGrid>

      <SubTitle>Sức khoẻ</SubTitle>
      <FieldGrid>
        <Field label="Tình trạng tiêm phòng" value={p.vaccinationStatus ? VACCINATION_LABEL[p.vaccinationStatus] ?? p.vaccinationStatus : null} />
        <Field label="Đã tiêm phòng" value={yesNo(p.isVaccinated)} />
        <Field label="Đã triệt sản" value={yesNo(p.isSpayedNeutered)} />
        <Field label="Xác minh thú y" value={p.vetVerificationStatus ? <Pill {...(VERIFICATION_STYLE[p.vetVerificationStatus] ?? {})}>{VERIFICATION_LABEL[p.vetVerificationStatus] ?? p.vetVerificationStatus}</Pill> : null} />
        <Field label="Ghi chú tiêm phòng" value={p.vaccinationNote} wide />
      </FieldGrid>

      <SubTitle>Tính cách & yêu cầu nhận nuôi</SubTitle>
      <div className="space-y-4">
        <BilingualBlock label="Mô tả" value={p.description} />
        <BilingualBlock label="Đặc điểm" value={p.traits} />
        <BilingualBlock label="Gia đình lý tưởng" value={p.idealHome} />
        <div><p className="mb-1 text-[12px] text-gray-400">Tính cách</p><Chips items={traits} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="mb-1 text-[12px] text-gray-400">Hợp với</p><Chips items={toList(p.goodWith)} bg="#E8F9EE" color="#00963D" /></div>
          <div><p className="mb-1 text-[12px] text-gray-400">Không hợp với</p><Chips items={toList(p.badWith)} bg="#FFE9E9" color="#C23030" /></div>
        </div>
        <div><p className="mb-1 text-[12px] text-gray-400">Yêu cầu với người nhận nuôi</p><Chips items={(p.requirements ?? []).map((r) => toText(r.label) || r.key)} bg="#FFF4EA" color="#E89B5A" /></div>
      </div>

      <SubTitle>Liên hệ & ghi chú</SubTitle>
      <FieldGrid>
        <Field label="Người liên hệ" value={p.contactName} />
        <Field label="SĐT liên hệ" value={phoneLink(p.contactPhone)} />
        <Field label="Địa chỉ liên hệ" value={p.contactAddress} />
        <Field label="Ghi chú đăng tin" value={p.listingNote} wide />
        <Field label="Ghi chú thêm" value={p.extraNote} wide />
        <Field label="Ghi chú ảnh" value={p.photoNote} wide />
      </FieldGrid>

      <SubTitle>Mã QR / vòng cổ</SubTitle>
      <FieldGrid>
        <Field label="Xác minh QR" value={p.qrVerificationStatus ? <Pill {...(VERIFICATION_STYLE[p.qrVerificationStatus] ?? {})}>{VERIFICATION_LABEL[p.qrVerificationStatus] ?? p.qrVerificationStatus}</Pill> : null} />
        <Field label="Cần thay mã QR" value={yesNo(p.needsQrReplacement)} />
        <Field label="Liên kết QR" value={p.qrCodeUrl ? <a href={p.qrCodeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#E89B5A] hover:underline"><QrCode size={13} /> Mở ảnh QR</a> : null} />
      </FieldGrid>
      {(p.tags?.length ?? 0) > 0 && (
        <div className="mt-3"><TableShell minWidth={520}>
            <THead cols={['Mã tag QR', 'Trạng thái', 'Ngày gán', 'Số lần gán']} />
            <tbody className={TBODY_CLS}>
              {p.tags!.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-mono text-[12px]">{t.id}</td>
                  <td className="px-4 py-3">{QR_TAG_STATUS_LABEL[t.status] ?? t.status}</td>
                  <td className="px-4 py-3">{fmtDateTime(t.linkedAt)}</td>
                  <td className="px-4 py-3">{t.linkCount}</td>
                </tr>
              ))}
            </tbody>
          </TableShell></div>
      )}

      {lost && (
        <>
          <SubTitle>Thông tin thất lạc</SubTitle>
          <FieldGrid>
            <Field label="Nơi thất lạc" value={p.lostLocation} />
            <Field label="Ngày thất lạc" value={dateOnly(p.lostDate)} />
            <Field label="Thời điểm (chữ)" value={p.lostDateTime} />
            <Field label="Toạ độ" value={p.lostLatitude != null && p.lostLongitude != null
              ? <a href={mapsUrl(p.lostLatitude, p.lostLongitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#E89B5A] hover:underline"><MapPin size={13} /> {fmtCoord(p.lostLatitude, p.lostLongitude)}</a> : null} />
            <Field label="Bán kính tìm kiếm" value={p.lostRadius != null ? `${p.lostRadius} km` : null} />
            <Field label="Người liên hệ khi thất lạc" value={p.lostContactName} />
            <Field label="SĐT" value={phoneLink(p.lostContactPhone)} />
            <Field label="Địa chỉ" value={p.lostContactAddress} />
          </FieldGrid>
          <div className="mt-4"><BilingualBlock label="Mô tả thất lạc" value={p.lostDetails} /></div>
          {p.lostPhotos && <div className="mt-4"><p className="mb-1 text-[12px] text-gray-400">Ảnh thất lạc</p><Gallery urls={p.lostPhotos.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)} /></div>}
        </>
      )}

      <SubTitle>Vòng đời & thống kê</SubTitle>
      <FieldGrid>
        <Field label="Được thêm vào hệ thống" value={fmtDateTime(p.createdAt)} />
        <Field label="Cập nhật gần nhất" value={fmtDateTime(p.updatedAt)} />
        <Field label="Ngày được nhận nuôi" value={fmtDateTime(p.adoptedAt)} />
        <Field label="Trạm quản lý" value={p.shelter?.name} />
        <Field label="Địa chỉ trạm" value={p.shelter?.address} />
        <Field label="Liên hệ trạm" value={p.shelter?.contactInfo} />
        <Field label="Lượt yêu thích" value={p._count?.favoritedBy} />
        <Field label="Lượt vuốt (like/pass)" value={p._count?.interactions} />
        <Field label="Tổng số đơn nhận nuôi" value={p._count?.adoptionApplications} />
      </FieldGrid>

      <SubTitle>Ghi chú nội bộ về pet ({p.notes?.length ?? 0})</SubTitle>
      {(p.notes?.length ?? 0) === 0 ? <Empty>Chưa có ghi chú nội bộ.</Empty> : (
        <ul className="space-y-2">
          {p.notes!.map((n) => (
            <li key={n.id} className="rounded-xl bg-[#F9F9FB] px-4 py-3">
              <p className="whitespace-pre-wrap break-words text-[14px] text-gray-700">{n.content}</p>
              <p className="mt-1 text-[12px] text-gray-400">{n.author?.name ?? 'Không rõ'} · {fmtDateTime(n.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}

      {p.isShelterPet && (
        <div className="mt-6">
          <Link href={`/shelter/pets/${p.id}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E89B5A] px-5 text-[14px] font-semibold text-white hover:bg-[#D98744]">
            <ExternalLink size={15} /> Mở hồ sơ pet đầy đủ
          </Link>
        </div>
      )}
    </Section>
  );
};

/* ================================================================== Y TẾ */

export const MedicalSection = ({ d }: { d: Detail }) => {
  const list = d.pet?.medicalRecords ?? [];
  return (
    <Section id="medical" icon={Stethoscope} title="Hồ sơ y tế" hint={`${list.length} bản ghi`}>
      {d.restricted ? <Notice tone="warn">Hồ sơ y tế của pet khách hàng không hiển thị với shelter.</Notice>
        : list.length === 0 ? <Empty>Pet chưa có hồ sơ y tế nào.</Empty> : (
          <ul className="space-y-3">
            {list.map((r) => {
              const imgs = imageUrls(r.images);
              const vs = VERIFICATION_STYLE[r.verificationStatus] ?? { bg: '#F1F1F4', color: '#6B6880' };
              return (
                <li key={r.id} className="rounded-2xl border border-gray-100 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Syringe size={15} className="text-[#E89B5A]" />
                    <p className="text-[15px] font-semibold text-[#0D062D]">{toText(r.recordName) || '(Không tên)'}</p>
                    <Pill>{r.type}</Pill>
                    {r.vaccineCategory && <Pill bg="#E0F2FE" color="#0369A1">{r.vaccineCategory}</Pill>}
                    <Pill bg={vs.bg} color={vs.color}>{VERIFICATION_LABEL[r.verificationStatus] ?? r.verificationStatus}</Pill>
                    {!r.isPublic && <Pill bg="#F4E8FF" color="#7E22CE">Riêng tư</Pill>}
                  </div>
                  <div className="mt-3">
                    <FieldGrid>
                      <Field label="Ngày thực hiện" value={fmtDay(r.recordDate)} />
                      <Field label="Hẹn lần sau" value={r.hasNextDueDate ? `${fmtDay(r.nextDueDate)}${toText(r.nextDueName) ? ` · ${toText(r.nextDueName)}` : ''}` : 'Không có'} />
                    </FieldGrid>
                  </div>
                  {imgs.length > 0 && <div className="mt-3"><Gallery urls={imgs} /></div>}
                </li>
              );
            })}
          </ul>
        )}
    </Section>
  );
};

/* ================================================================== CHỦ PET */

export const OwnerSection = ({ d }: { d: Detail }) => {
  const o = d.owner;
  const flag = d.applicantFlag;
  return (
    <Section id="owner" icon={User} title="Chủ của pet">
      {d.restricted ? (
        <Notice tone="warn">Pet thuộc khách hàng nên thông tin chủ không hiển thị với shelter.</Notice>
      ) : !o ? (
        <Empty>Pet chưa có chủ — chưa hoàn tất bàn giao nhận nuôi.</Empty>
      ) : (
        <>
          {flag && (
            <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#FFE9E9] px-4 py-3 text-[#C23030]">
              <ShieldAlert size={18} className="mt-0.5 shrink-0" />
              <div className="text-[13px]">
                <p className="font-semibold">Người này đang bị trạm gắn cờ: {getApplicantFlagLabel(flag.reason)}</p>
                {flag.note && <p className="mt-0.5 whitespace-pre-wrap">{flag.note}</p>}
                <p className="mt-0.5 opacity-80">Gắn cờ lúc {fmtDateTime(flag.createdAt)}</p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Avatar src={o.avatarUrl} name={o.name ?? o.email} size={64} />
            <div className="min-w-0">
              <p className="text-[18px] font-semibold text-[#0D062D]">{o.name ?? '—'}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                <Pill>{ROLE_LABEL[o.role] ?? o.role}</Pill>
                {o.isDeleted && <Pill bg="#FFE9E9" color="#C23030">Tài khoản đã xoá</Pill>}
              </div>
            </div>
          </div>
          <div className="mt-5">
            <FieldGrid>
              <Field label="Email" value={mailLink(o.email)} />
              <Field label="Số điện thoại" value={phoneLink(o.phone)} />
              <Field label="Giới tính" value={o.gender} />
              <Field label="Ngày sinh" value={dateOnly(o.dob)} />
              <Field label="Đăng nhập bằng" value={PROVIDER_LABEL[o.provider] ?? o.provider} />
              <Field label="Tham gia PawLife" value={fmtDateTime(o.createdAt)} />
              <Field label="Mã tài khoản" value={o.id} mono />
              <Field label="Tổng số đơn tại trạm" value={d.ownerStats?.totalApplications} />
              <Field label="Số lần nhận nuôi thành công" value={d.ownerStats?.successfulAdoptions} />
            </FieldGrid>
          </div>

          <SubTitle>Pet khác của người này (tại trạm) — {d.ownerOtherPets.length}</SubTitle>
          {d.ownerOtherPets.length === 0 ? <Empty>Không có pet nào khác.</Empty> : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {d.ownerOtherPets.map((p) => {
                const st = getPetStatusMeta(p.status);
                return (
                  <li key={p.id}>
                    <Link href={`/shelter/pets/${p.id}`} className="flex items-center gap-3 rounded-2xl border border-gray-100 p-3 hover:border-[#E89B5A]">
                      <Avatar src={p.images[0]?.url} name={p.name} size={44} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#0D062D]">{p.name}</p>
                        <p className="truncate text-[12px] text-gray-500">{toText(p.breed) || '—'} · nhận nuôi {fmtDay(p.adoptedAt)}</p>
                      </div>
                      <Pill bg={st.bg} color={st.color}>{st.label}</Pill>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Section>
  );
};

/* ================================================================== ĐƠN NHẬN NUÔI */

export const ApplicationSection = ({ d }: { d: Detail }) => {
  const a = d.application;
  // Dùng đúng bộ dịch của kanban (ApplicationDetailBody) để hai nơi hiển thị giống nhau
  const tr = a ? buildPdfTranslated(a as any) : null;
  const trv = (raw: unknown, translated?: string | null) => (typeof raw === 'string' && raw.trim() ? translated ?? raw : null);
  return (
    <Section id="application" icon={ClipboardList} title="Đơn nhận nuôi">
      {d.restricted ? (
        <Notice tone="warn">Pet thuộc khách hàng nên đơn nhận nuôi không hiển thị với shelter.</Notice>
      ) : !a ? (
        <Empty>Pet này chưa có đơn đăng ký nhận nuôi nào.</Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Pill {...(APPLICATION_STATUS_STYLE[a.status] ?? {})}>{(APPLICATION_STATUS_LABEL as Record<string, string>)[a.status] ?? a.status}</Pill>
            <Pill>{a.source === 'WEB' ? 'Nộp từ web' : 'Nộp từ app'}</Pill>
            <span className="text-[12px] text-gray-400">Mã đơn: <span className="font-mono">{a.id}</span></span>
          </div>

          <SubTitle>A. Thông tin liên hệ</SubTitle>
          <FieldGrid>
            <Field label="Họ và tên" value={a.fullName} />
            <Field label="Số điện thoại" value={phoneLink(a.phone)} />
            <Field label="Zalo" value={a.zalo} />
            <Field label="Email (đơn web)" value={mailLink(a.contactEmail)} />
            <Field label="Ngày sinh" value={dateOnly(a.dob)} />
            <Field label="Nhận nuôi cho" value={trv(a.adoptFor, tr?.adoptFor)} />
            <Field label="SĐT đã chuẩn hoá" value={a.phoneNormalized} mono />
            <Field label="Zalo đã chuẩn hoá" value={a.zaloNormalized} mono />
            <Field label="Đơn web gắn vào tài khoản lúc" value={fmtDateTime(a.claimedAt)} />
          </FieldGrid>

          <SubTitle>B. Điều kiện sống</SubTitle>
          <FieldGrid>
            <Field label="Địa chỉ" value={a.location} wide />
            <Field label="Loại nhà ở" value={trv(a.housing, tr?.housing)} />
            <Field label="Trẻ em trong nhà" value={trv(a.children, tr?.children)} />
            <Field label="Kế hoạch chuồng / xích" value={trv(a.cage, tr?.cage)} />
          </FieldGrid>

          <SubTitle>C & D. Kinh nghiệm & công việc</SubTitle>
          <FieldGrid>
            <Field label="Từng nuôi thú cưng" value={trv(a.petExperience, tr?.petExperience)} />
            <Field label="Tình trạng việc làm" value={trv(a.employmentStatus, tr?.employmentStatus)} />
          </FieldGrid>
          <div className="mt-4"><TextBlock label="Lịch sử nuôi pet trước đây" text={a.prevPetHistory} /></div>

          <SubTitle>E. Cam kết nhận nuôi</SubTitle>
          <div className="mb-4"><TextBlock label="Lý do nhận nuôi" text={trv(a.adoptionReason, tr?.adoptionReason)} /></div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {ADOPTION_COMMITMENTS_LIST.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-3 rounded-xl bg-[#F9F9FB] px-4 py-2.5 text-[13px]">
                <span className="text-gray-600">{c.labelVi}</span>
                <span className="font-semibold text-[#0D062D]">{readCommitment(a.commitments, c.key, c.labelVi) ? 'Có' : 'Không'}</span>
              </li>
            ))}
            {Object.entries(a.commitments ?? {})
              .filter(([k]) => !ADOPTION_COMMITMENTS_LIST.some((c) => c.key === k))
              .map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 rounded-xl bg-[#F9F9FB] px-4 py-2.5 text-[13px]">
                  <span className="text-gray-600">{k}</span><span className="font-semibold text-[#0D062D]">{isAgreed(v) ? 'Có' : 'Không'}</span>
                </li>
              ))}
          </ul>
          <div className="mt-4"><TextBlock label="Câu hỏi / điều muốn nói thêm" text={a.otherQuestion} /></div>

          <SubTitle>Xử lý của trạm</SubTitle>
          <FieldGrid>
            <Field label="Nộp đơn lúc" value={fmtDateTime(a.createdAt)} />
            <Field label="Cập nhật gần nhất" value={fmtDateTime(a.updatedAt)} />
            <Field label="Hẹn theo dõi tiếp" value={fmtDateTime(a.nextFollowUpDate)} />
          </FieldGrid>
          <div className="mt-4"><TextBlock label="Ghi chú duyệt đơn" text={a.reviewNote} /></div>
          <div className="mt-4">
            <p className="mb-1 text-[12px] text-gray-400">Nhãn của đơn</p>
            <div className="flex flex-wrap gap-1.5">
              {a.tags.length === 0 ? <span className="text-[14px] text-gray-300">—</span> : a.tags.map(({ tag }) => (
                <span key={tag.id} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-white" style={{ background: tag.color || '#6B6880' }}>
                  <TagIcon size={11} /> {tag.name}
                </span>
              ))}
            </div>
          </div>
          {(a.verificationPhotos?.length ?? 0) > 0 && (
            <div className="mt-4"><p className="mb-1 text-[12px] text-gray-400">Ảnh xác minh người nhận nuôi gửi bổ sung</p><Gallery urls={a.verificationPhotos!} /></div>
          )}

          <SubTitle>Lịch phỏng vấn</SubTitle>
          {!a.appointment ? <Empty>Đơn không có lịch phỏng vấn.</Empty> : (
            <div className="rounded-2xl border border-gray-100 p-4">
              <div className="mb-3 flex items-center gap-2"><CalendarClock size={16} className="text-[#E89B5A]" />
                <p className="text-[14px] font-semibold text-[#0D062D]">{a.appointment.title || 'Buổi phỏng vấn'}</p>
                <Pill>{APPOINTMENT_STATUS_LABEL[a.appointment.status] ?? a.appointment.status}</Pill>
              </div>
              <FieldGrid>
                <Field label="Ngày" value={fmtDay(a.appointment.appointmentDate)} />
                <Field label="Giờ" value={`${a.appointment.startTime} – ${a.appointment.endTime}`} />
                <Field label="Hình thức" value={a.appointment.type === 'ONLINE' ? 'Online' : 'Gặp trực tiếp'} />
                <Field label="Địa điểm" value={a.appointment.location} />
                <Field label="Link họp" value={a.appointment.meetLink ? <a href={a.appointment.meetLink} target="_blank" rel="noreferrer" className="break-all text-[#E89B5A] hover:underline">{a.appointment.meetLink}</a> : null} />
                <Field label="Thành viên tham gia" value={toText(a.appointment.members)} />
                <Field label="Ghi chú" value={a.appointment.notes} wide />
                <Field label="Lý do huỷ" value={a.appointment.cancellationReason} wide />
              </FieldGrid>
            </div>
          )}

          <SubTitle>Bàn giao pet</SubTitle>
          {!a.handover ? <Empty>Đơn chưa có bước bàn giao.</Empty> : (
            <div className="rounded-2xl border border-gray-100 p-4">
              <div className="mb-3 flex items-center gap-2"><Handshake size={16} className="text-[#E89B5A]" />
                <Pill bg={HANDOVER_STATUS[a.handover.status]?.bg} color={HANDOVER_STATUS[a.handover.status]?.color}>{HANDOVER_STATUS[a.handover.status]?.label ?? a.handover.status}</Pill>
              </div>
              <FieldGrid>
                <Field label="Cách bàn giao" value={a.handover.method} />
                <Field label="Cho phép gán bằng QR" value={yesNo(a.handover.requireQr)} />
                <Field label="Cho phép gán bằng NFC" value={yesNo(a.handover.requireNfc)} />
                <Field label="Tạo lúc" value={fmtDateTime(a.handover.createdAt)} />
                <Field label="Người nhận chấp nhận lúc" value={fmtDateTime(a.handover.acceptedAt)} />
                <Field label="Hoàn tất lúc" value={fmtDateTime(a.handover.completedAt)} />
                <Field label="Mã hết hạn lúc" value={fmtDateTime(a.handover.codeExpiresAt)} />
                <Field label="Trạng thái đơn trước bàn giao" value={a.handover.previousStatus ? (APPLICATION_STATUS_LABEL as Record<string, string>)[a.handover.previousStatus] ?? a.handover.previousStatus : null} />
                <Field label="Cập nhật gần nhất" value={fmtDateTime(a.handover.updatedAt)} />
              </FieldGrid>
            </div>
          )}

          <SubTitle>Tài liệu ({a.documents.length})</SubTitle>
          {a.documents.length === 0 ? <Empty>Không có tài liệu nào được yêu cầu.</Empty> : (
            <ul className="space-y-2">
              {a.documents.map((doc) => {
                const s = DOC_STATUS[doc.status] ?? DOC_STATUS.PENDING_SUBMISSION;
                return (
                  <li key={doc.id} className="rounded-2xl border border-gray-100 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText size={15} className="text-[#E89B5A]" />
                      <p className="text-[14px] font-semibold text-[#0D062D]">{doc.label}</p>
                      <Pill bg={s.bg} color={s.color}>{s.label}</Pill>
                      <Pill>{DOC_CATEGORY_LABEL[doc.category] ?? doc.category}</Pill>
                    </div>
                    {doc.description && <p className="mt-1 text-[13px] text-gray-500">{doc.description}</p>}
                    <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-gray-500">
                      <span>Yêu cầu: {fmtDateTime(doc.requestedAt)}</span>
                      <span>Nộp: {fmtDateTime(doc.submittedAt)}</span>
                      <span>Duyệt: {fmtDateTime(doc.reviewedAt)}</span>
                    </div>
                    {doc.rejectionReason && <p className="mt-2 rounded-lg bg-[#FFE9E9] px-3 py-2 text-[13px] text-[#C23030]">Lý do từ chối: {doc.rejectionReason}</p>}
                    {doc.fileUrl && (
                      <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#E89B5A] hover:underline">
                        <ExternalLink size={13} /> {doc.fileName ?? 'Mở tệp'}{doc.fileSizeLabel ? ` (${doc.fileSizeLabel})` : ''}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <SubTitle>Ghi chú của nhân viên ({a.notes.length})</SubTitle>
          {a.notes.length === 0 ? <Empty>Chưa có ghi chú nào.</Empty> : (
            <ul className="space-y-2">
              {a.notes.map((n) => {
                const t = NOTE_TYPE_OPTIONS.find((x) => x.value === n.type);
                const role = n.author?.shelterRole ?? (n.author?.role === 'SHELTER' ? 'ADMIN' : null);
                return (
                  <li key={n.id} className="rounded-xl bg-[#F9F9FB] px-4 py-3">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <StickyNote size={13} className="text-gray-400" />
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: t?.color ?? '#6B6880' }}>{t?.label ?? n.type}</span>
                      <span className="text-[12px] text-gray-500">{n.author?.name ?? 'Không rõ'}{role ? ` · ${STAFF_ROLE_LABEL[role] ?? role}` : ''}</span>
                      <span className="ml-auto text-[12px] text-gray-400">{fmtDateTime(n.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-[14px] text-gray-700">{n.content}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {!d.restricted && d.otherApplications.length > 0 && (
        <>
          <SubTitle>Các đơn khác cho pet này ({d.otherApplications.length})</SubTitle>
          <TableShell minWidth={560}>
              <THead cols={['Người nộp', 'SĐT', 'Trạng thái', 'Nguồn', 'Nộp lúc']} />
              <tbody className={TBODY_CLS}>
                {d.otherApplications.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-3 font-medium text-[#0D062D]">{x.fullName}</td>
                    <td className="px-4 py-3">{x.phone}</td>
                    <td className="px-4 py-3"><Pill {...(APPLICATION_STATUS_STYLE[x.status] ?? {})}>{(APPLICATION_STATUS_LABEL as Record<string, string>)[x.status] ?? x.status}</Pill></td>
                    <td className="px-4 py-3">{x.source === 'WEB' ? 'Web' : 'App'}</td>
                    <td className="px-4 py-3">{fmtDateTime(x.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
        </>
      )}
    </Section>
  );
};

/* ================================================================== LỊCH SỬ */

export const ScansSection = ({ d }: { d: Detail }) => (
  <Section id="scans" icon={ScanLine} title="Lịch sử quét" hint={`${d.scans.length} lượt gần nhất · tổng ${d.card.scanCount}`}>
    {d.scans.length === 0 ? <Empty>Thẻ chưa được quét lần nào.</Empty> : (
      <TableShell minWidth={520} maxHeight={420}>
          <THead cols={['Thời gian', 'Kết quả', 'Vị trí quét']} />
          <tbody className={TBODY_CLS}>
            {d.scans.map((s, i) => (
              <tr key={i}>
                <td className="px-4 py-3">{fmtDateTime(s.createdAt)}</td>
                <td className="px-4 py-3"><Pill {...(SCAN_OUTCOME_STYLE[s.outcome] ?? {})}>{SCAN_OUTCOME_LABEL[s.outcome] ?? s.outcome}</Pill></td>
                <td className="px-4 py-3">
                  {s.latitude != null && s.longitude != null
                    ? <a href={mapsUrl(s.latitude, s.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#E89B5A] hover:underline"><MapPin size={12} /> {fmtCoord(s.latitude, s.longitude)}</a>
                    : <span className="text-gray-300">Không chia sẻ vị trí</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
    )}
    <p className="mt-3 text-[12px] text-gray-400">Danh tính người quét không được lưu hiển thị để bảo vệ quyền riêng tư.</p>
  </Section>
);

export const EventsSection = ({ d }: { d: Detail }) => (
  <Section id="events" icon={ListChecks} title="Lịch sử thao tác" hint={`${d.events.length} sự kiện`}>
    {d.events.length === 0 ? <Empty>Chưa có thao tác nào được ghi lại.</Empty> : (
      <ol className="relative ml-2 space-y-3 border-l-2 border-gray-100 pl-6">
        {d.events.map((e, i) => {
          const m = getNfcEventMeta(e.type);
          const metaLines = describeNfcEventMeta(e.type, e.meta);
          return (
            <li key={i} className="relative rounded-2xl bg-[#F9F9FB] px-4 py-3">
              <span className="absolute -left-[33px] top-4 h-3 w-3 rounded-full ring-4 ring-white" style={{ background: m.dot }} />
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                <p className="text-[14px] font-semibold" style={{ color: m.color }}>{m.label}</p>
                <p className="text-[12px] text-gray-400">{fmtDateTime(e.createdAt)}</p>
              </div>
              <p className="text-[12.5px] text-gray-500">{e.actorName ?? 'Hệ thống / không rõ người thực hiện'}</p>
              {metaLines.length > 0 && (
                <p className="mt-1.5 break-words rounded-lg bg-white px-3 py-1.5 text-[12.5px] text-gray-600 ring-1 ring-gray-100">
                  {metaLines.join(' · ')}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    )}
  </Section>
);
