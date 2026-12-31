import type { Timestamp } from 'firebase/firestore';

export type ProductStatus = 'available' | 'reserved' | 'received' | 'archived';

export interface Product {
  id: string;
  name: string;
  brand: string;
  model: string;
  color: string;
  specs: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  estimatedPrice: number | null;
  mercadoLivreUrl: string;
  status: ProductStatus;
  displayOrder: number;
  isDemo: boolean;
  activeReservationId: string | null;
  reservedUntil: Timestamp | null;
  receivedAt: Timestamp | null;
  publicGiverName: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  active: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ReservationStatus = 'active' | 'expired' | 'cancelled' | 'confirmed';

export interface Reservation {
  id: string;
  productId: string;
  productName: string;
  reserverName: string;
  reserverWhatsapp: string;
  confirmedIntent: boolean;
  status: ReservationStatus;
  cancelSecret: string;
  submittedCancelSecret: string;
  durationHours: number;
  expiresAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReceivedGift {
  id: string;
  productId: string;
  productName: string;
  giverName: string;
  showGiverName: boolean;
  notes: string;
  receivedAt: Timestamp;
  recordedByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ManualInstagramPost {
  id: string;
  caption: string;
  imageUrl: string;
  permalink: string;
  mediaType: 'IMAGE' | 'CAROUSEL_ALBUM' | 'VIDEO';
  timestamp: string;
}

export interface ProgressMessages {
  p0: string;
  p25: string;
  p50: string;
  p75: string;
  p100: string;
}

export interface SiteSettings {
  heroTitle: string;
  heroSubtitle: string;
  heroSlogan: string;
  heroCtaLabel: string;
  bannerTitle: string;
  bannerSubtitle: string;
  whatsappNumber: string;
  pixWhatsappMessage: string;
  reservationHours: number;
  instagramHandle: string;
  instagramUrl: string;
  manualInstagramPosts: ManualInstagramPost[];
  progressMessages: ProgressMessages;
  customLogoUrl: string;
  updatedAt?: Timestamp;
}

export interface AdminUser {
  id: string; // Firebase Auth UID
  email: string;
  displayName: string;
  addedByUid: string;
  createdAt: Timestamp;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt: Timestamp;
}

export interface MissionStats {
  total: number;
  available: number;
  reserved: number;
  received: number;
  percentage: number;
}

export interface LocalReservationReceipt {
  reservationId: string;
  productId: string;
  productName: string;
  cancelSecret: string;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface MeliLiveOffer {
  price: number;
  previousPrice?: number | null;
  discountLabel?: string | null;
  hasCoupon: boolean;
  couponLabel?: string | null;
  isLightningDeal: boolean;
  dealLabel?: string | null;
}

