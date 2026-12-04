// Shape khớp GET /nfc/shelter/tags (backend: nfc-shelter.service.ts).
// Thẻ có id nội bộ (dùng cho API) và `code` = UID chip, đúng dòng "UID" trên màn NFC Reader của app.
export type NfcCardState = 'ACTIVE' | 'DISABLED' | 'UNASSIGNED';
export type NfcCardPetStatus = 'AVAILABLE' | 'PENDING' | 'FOSTERING' | 'REJECTED' | 'HEALTH_ISSUE' | 'ADOPTED';

export interface ShelterNfcCard {
  /** id nội bộ của thẻ, dùng trong URL API */
  id: string;
  /** UID chip chuẩn hoá (HEX in hoa, không dấu ':') — trùng với mã dài hiện trên app khi chạm thẻ */
  code: string;
  state: NfcCardState;
  petId: string | null;
  petName: string | null;
  petImage?: string | null;
  petSpecies?: 'DOG' | 'CAT';
  petBreed?: string | null;
  petStatus?: NfcCardPetStatus | null;
  /** false: pet của khách hàng — chỉ xem thông tin thẻ, không có hồ sơ trên web shelter */
  isShelterPet: boolean;
  /** Người trực tiếp gán thẻ (có thể là thành viên được shelter cấp quyền) */
  linkedByName?: string | null;
  chipType: 'NTAG213' | 'NTAG215' | 'NTAG216';
  /** Thời điểm thẻ được gán cho pet hiện tại */
  linkedAt: string | null;
  lastScannedAt?: string | null;
  scanCount: number;
}

export const NFC_STATE_META: Record<NfcCardState, { label: string; bg: string; color: string; dot: string }> = {
  ACTIVE:     { label: 'Đang hoạt động', bg: '#E8F9EE', color: '#00963D', dot: '#00AC47' },
  DISABLED:   { label: 'Đã vô hiệu',     bg: '#FFE9E9', color: '#C23030', dot: '#F46767' },
  UNASSIGNED: { label: 'Chưa gán pet',   bg: '#F1F1F4', color: '#6B6880', dot: '#A5A3B5' },
};

/** Nhóm UID thành từng byte cho dễ đọc: 04A35B2C → "04 A3 5B 2C". Chuỗi gốc (để copy / tìm kiếm) vẫn giữ nguyên. */
export const groupUid = (code?: string | null): string =>
  code ? (code.match(/.{1,2}/g) ?? [code]).join(' ') : '—';

/** Số byte của UID (4, 7 hoặc 10) — hiển thị làm chú thích kỹ thuật */
export const uidBytes = (code?: string | null): number => (code ? Math.ceil(code.length / 2) : 0);

export const fmtDateTime = (iso?: string | null): string =>
  iso ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const fmtDay = (iso?: string | null): string => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '—');

export const timeAgo = (iso?: string | null): string => {
  if (!iso) return 'Chưa từng quét';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} ngày trước`;
  return fmtDay(iso);
};

// ---------- Thống kê, lịch sử quét (từ GET /nfc/shelter/stats và /tags/:id/scans) ----------
export interface ShelterNfcStats {
  total: number;
  active: number;
  disabled: number;
  /** Đang hoạt động nhưng chưa được quét trong 90 ngày */
  stale: number;
  scansToday: number;
  scans7d: number;
  scansByDay: { date: string; count: number }[];
}

export interface ShelterNfcScan {
  outcome: 'pet' | 'brand' | 'empty';
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
}

export const SCAN_OUTCOME_LABEL: Record<ShelterNfcScan['outcome'], string> = {
  pet: 'Quét hồ sơ pet',
  brand: 'Thẻ thương hiệu',
  empty: 'Thẻ chưa gán',
};

// ---------- Lịch sử thao tác (GET /nfc/shelter/tags/:id/events) ----------
export type ShelterNfcEventType = 'LINKED' | 'UNLINKED' | 'DISABLED' | 'ENABLED' | 'SUSPICIOUS_SCANS';

export interface ShelterNfcEvent {
  type: ShelterNfcEventType;
  petId: string | null;
  actorName: string | null;
  createdAt: string;
  /** Chỉ có trong /detail (ví dụ cảnh báo quét bất thường: số lượt, khoảng cách tối đa) */
  meta?: Record<string, any> | null;
}

export const NFC_EVENT_META: Record<ShelterNfcEventType, { label: string; color: string; dot: string }> = {
  LINKED:   { label: 'Gán cho pet',       color: '#00963D', dot: '#00AC47' },
  UNLINKED: { label: 'Gỡ khỏi pet',       color: '#6B6880', dot: '#A5A3B5' },
  DISABLED: { label: 'Vô hiệu hoá',       color: '#C23030', dot: '#F46767' },
  ENABLED:  { label: 'Kích hoạt lại',     color: '#1D4ED8', dot: '#3B82F6' },
  SUSPICIOUS_SCANS: { label: 'Cảnh báo quét bất thường', color: '#B45309', dot: '#F59E0B' },
};

/** Tra nhãn sự kiện, không vỡ khi backend thêm loại sự kiện mới */
export const getNfcEventMeta = (type: string) =>
  (NFC_EVENT_META as Record<string, { label: string; color: string; dot: string }>)[type]
  ?? { label: type, color: '#6B6880', dot: '#A5A3B5' };

/**
 * Diễn giải `meta` của sự kiện thành các dòng tiếng Việt dễ đọc (thay vì in thô "grantId: ...").
 * Trả về [] khi không có gì đáng hiển thị.
 */
export const describeNfcEventMeta = (type: string, meta?: Record<string, any> | null): string[] => {
  if (!meta) return [];
  const lines: string[] = [];
  const num = (v: unknown) => (typeof v === 'number' ? v : Number(v));
  const has = (v: unknown) => v !== null && v !== undefined && v !== '';

  if (type === 'LINKED') {
    if (has(meta.grantId)) lines.push('Gán với sự đồng ý của chủ pet');
    else lines.push('Gán cho pet của trạm');
  } else if (type === 'SUSPICIOUS_SCANS') {
    const parts: string[] = [];
    if (has(meta.scanCount)) parts.push(`${num(meta.scanCount)} lượt quét`);
    if (has(meta.windowMinutes)) parts.push(`trong ${num(meta.windowMinutes)} phút`);
    if (parts.length) lines.push(parts.join(' '));
    if (has(meta.maxDistanceKm)) lines.push(`Khoảng cách xa nhất giữa các lần quét: ${num(meta.maxDistanceKm).toLocaleString('vi-VN')} km`);
  }

  // Khoá chưa biết: hiển thị nhãn dễ hiểu, không lộ mã nội bộ
  const known = new Set(['grantId', 'scanCount', 'windowMinutes', 'maxDistanceKm']);
  for (const [k, v] of Object.entries(meta)) {
    if (known.has(k) || !has(v) || typeof v === 'object') continue;
    lines.push(`${k}: ${String(v)}`);
  }
  return lines;
};

// ---------- Toàn bộ thông tin của thẻ (GET /nfc/shelter/tags/:id/detail) ----------
export type Localized = string | { vi?: string; en?: string } | null | undefined;

export interface NfcDetailUserLite {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  shelterRole?: string | null;
}

export interface NfcDetailCard {
  id: string;
  code: string;
  state: NfcCardState;
  chipType: string;
  linkedAt: string | null;
  lastScannedAt: string | null;
  scanCount: number;
  linkCount: number;
  createdAt: string;
  updatedAt: string;
  shelter: { id: string; name: string } | null;
  linkedBy: NfcDetailUserLite | null;
}

export interface NfcDetailPet {
  id: string;
  name: string;
  isShelterPet: boolean;
  species: Localized;
  breed?: Localized;
  description?: Localized;
  color?: Localized;
  traits?: Localized;
  idealHome?: Localized;
  lostDetails?: Localized;
  status: NfcCardPetStatus;
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN' | null;
  size?: 'SMALL' | 'MEDIUM' | 'LARGE' | null;
  weight?: number | null;
  dob?: string | null;
  ageText?: string | null;
  microchipNumber?: string | null;
  idSetByShelter?: string | null;
  shelterInternalId?: string | null;
  isVaccinated?: boolean;
  isSpayedNeutered?: boolean;
  vaccinationStatus?: 'NOT_VACCINATED' | 'IN_PROGRESS' | 'VACCINATED';
  vaccinationNote?: string | null;
  vetVerificationStatus?: string;
  qrVerificationStatus?: string;
  qrCodeUrl?: string | null;
  needsQrReplacement?: boolean;
  area?: string | null;
  listingNote?: string | null;
  extraNote?: string | null;
  photoNote?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactAddress?: string | null;
  personalityTags?: unknown;
  goodWith?: unknown;
  badWith?: unknown;
  lostPhotos?: string | null;
  lostLatitude?: number | null;
  lostLongitude?: number | null;
  lostRadius?: number | null;
  lostDate?: string | null;
  lostDateTime?: string | null;
  lostLocation?: string | null;
  lostContactName?: string | null;
  lostContactPhone?: string | null;
  lostContactAddress?: string | null;
  adoptedAt?: string | null;
  preAdoptionStatus?: NfcCardPetStatus | null;
  nameLastUpdatedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  ownerId?: string | null;
  images: { id?: string; url: string; createdAt?: string }[];
  traitsList?: { id: string; name: Localized }[];
  requirements?: { id: string; key: string; label: Localized }[];
  medicalRecords?: NfcDetailMedicalRecord[];
  notes?: { id: string; content: string; createdAt: string; author?: { id: string; name?: string | null; avatarUrl?: string | null } | null }[];
  shelter?: { id: string; name: string; avatarUrl?: string | null; address?: string | null; contactInfo?: string | null } | null;
  tags?: { id: string; status: string; linkedAt?: string | null; linkCount: number; createdAt: string }[];
  _count?: { interactions: number; favoritedBy: number; adoptionApplications: number };
}

export interface NfcDetailMedicalRecord {
  id: string;
  type: string;
  vaccineCategory?: string | null;
  recordName: Localized;
  recordDate: string;
  images?: unknown;
  hasNextDueDate: boolean;
  nextDueDate?: string | null;
  nextDueName?: Localized;
  verificationStatus: string;
  isPublic: boolean;
}

export interface NfcDetailOwner {
  id: string;
  name?: string | null;
  email: string;
  phone?: string | null;
  gender?: string | null;
  dob?: string | null;
  avatarUrl?: string | null;
  provider: string;
  role: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface NfcDetailDocument {
  id: string;
  key: string;
  label: string;
  description: string;
  category: 'SHELTER' | 'VETERINARY' | 'APPLICANT' | 'STAFF';
  status: 'PENDING_SUBMISSION' | 'PENDING_REVIEW' | 'ACCEPTED' | 'REJECTED';
  fileUrl?: string | null;
  fileName?: string | null;
  fileSizeLabel?: string | null;
  submittedAt?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  requestedAt: string;
}

export interface NfcDetailApplication {
  id: string;
  status: string;
  source: string;
  fullName: string;
  phone: string;
  zalo: string;
  dob?: string | null;
  adoptFor: string;
  location: string;
  housing: string;
  children: string;
  cage: string;
  petExperience: string;
  prevPetHistory: string;
  employmentStatus: string;
  adoptionReason: string;
  commitments: Record<string, string> | null;
  otherQuestion?: string | null;
  reviewNote?: string | null;
  nextFollowUpDate?: string | null;
  verificationPhotos?: string[] | null;
  contactEmail?: string | null;
  phoneNormalized?: string | null;
  zaloNormalized?: string | null;
  claimedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  documents: NfcDetailDocument[];
  notes: { id: string; type: string; content: string; createdAt: string; author?: { id: string; name?: string | null; avatarUrl?: string | null; role?: string | null; shelterRole?: string | null } | null }[];
  tags: { tag: { id: string; name: string; color?: string | null } }[];
  appointment?: {
    id: string; title?: string | null; appointmentDate: string; startTime: string; endTime: string;
    type: 'IN_PERSON' | 'ONLINE'; status: string; location?: string | null; meetLink?: string | null;
    notes?: string | null; cancellationReason?: string | null; members?: unknown;
  } | null;
  handover?: {
    id: string; status: 'PENDING' | 'COMPLETED' | 'CANCELED'; method?: string | null;
    requireQr: boolean; requireNfc: boolean; codeExpiresAt?: string | null; completedAt?: string | null;
    acceptedAt?: string | null; previousStatus?: string | null; createdAt: string; updatedAt: string;
  } | null;
}

export interface ShelterNfcDetail {
  card: NfcDetailCard;
  scans: ShelterNfcScan[];
  events: ShelterNfcEvent[];
  /** true: pet của khách, shelter chỉ được xem thông tin thẻ */
  restricted: boolean;
  pet: NfcDetailPet | null;
  owner: NfcDetailOwner | null;
  ownerStats: { totalApplications: number; successfulAdoptions: number } | null;
  ownerOtherPets: { id: string; name: string; status: string; breed?: Localized; adoptedAt?: string | null; images: { url: string }[] }[];
  application: NfcDetailApplication | null;
  otherApplications: { id: string; status: string; fullName: string; phone: string; createdAt: string; source: string }[];
  applicantFlag: { reason: string; note?: string | null; createdAt: string } | null;
  linkGrants: { method: string; status: string; approvedAt?: string | null; expiresAt: string; linkCount: number; lastLinkedAt?: string | null; createdAt: string }[];
}
