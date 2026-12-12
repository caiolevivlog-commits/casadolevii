import type { LocalReservationReceipt, Product } from './types';

const LOCAL_RESERVATIONS_KEY = 'casa_do_levi_my_reservations_v1';
const LAST_RESERVATION_ATTEMPT_KEY = 'casa_do_levi_last_res_attempt_v1';
const RESERVATION_COOLDOWN_MS = 12_000; // Anti-spam cooldown: 12 seconds between attempts

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const SLUG_REGEX = /^[a-z0-9-]+$/;
export const WHATSAPP_DIGITS_REGEX = /^[0-9]{10,20}$/;

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function generateSafeId(prefix = 'id'): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function generateCancelSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isSafeExternalHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeImageSource(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 350000) return false;
  if (trimmed.startsWith('/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return true;
  return isSafeExternalHttpsUrl(trimmed);
}

export function normalizeWhatsappInput(raw: string): string {
  return raw.replace(/[^\d+()\-\s]/g, '').trim().slice(0, 30);
}

export function validateWhatsappContact(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return {
      valid: false,
      cleaned: raw.trim(),
      error: 'Informe um número de WhatsApp válido com DDD (ex.: (14) 99999-9999).',
    };
  }
  return { valid: true, cleaned: normalizeWhatsappInput(raw) };
}

export function formatWhatsappLink(rawPhone: string, message?: string): string {
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function checkReservationRateLimit(): { allowed: boolean; waitSeconds: number } {
  try {
    const lastStr = localStorage.getItem(LAST_RESERVATION_ATTEMPT_KEY);
    if (!lastStr) return { allowed: true, waitSeconds: 0 };
    const elapsed = Date.now() - Number(lastStr);
    if (elapsed < RESERVATION_COOLDOWN_MS) {
      return {
        allowed: false,
        waitSeconds: Math.ceil((RESERVATION_COOLDOWN_MS - elapsed) / 1000),
      };
    }
    return { allowed: true, waitSeconds: 0 };
  } catch {
    return { allowed: true, waitSeconds: 0 };
  }
}

export function recordReservationAttempt(): void {
  try {
    localStorage.setItem(LAST_RESERVATION_ATTEMPT_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota issues
  }
}

export function getEffectiveProductStatus(product: Product, nowMs = Date.now()): Product['status'] {
  if (product.status === 'reserved' && product.reservedUntil) {
    const expMs = product.reservedUntil.toMillis();
    if (expMs <= nowMs) {
      return 'available';
    }
  }
  return product.status;
}

export function formatRemainingTime(expiresAtMs: number, nowMs = Date.now()): string {
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) return 'Expirada';
  const totalMinutes = Math.floor(diff / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)} min`;
}

export function getLocalReservationReceipts(): LocalReservationReceipt[] {
  try {
    const raw = localStorage.getItem(LOCAL_RESERVATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is LocalReservationReceipt =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LocalReservationReceipt).reservationId === 'string' &&
        typeof (item as LocalReservationReceipt).productId === 'string' &&
        typeof (item as LocalReservationReceipt).cancelSecret === 'string' &&
        typeof (item as LocalReservationReceipt).expiresAtMs === 'number' &&
        (item as LocalReservationReceipt).expiresAtMs > now - 3600_000
    );
  } catch {
    return [];
  }
}

export function saveLocalReservationReceipt(receipt: LocalReservationReceipt): void {
  try {
    const current = getLocalReservationReceipts().filter((r) => r.productId !== receipt.productId);
    localStorage.setItem(LOCAL_RESERVATIONS_KEY, JSON.stringify([receipt, ...current].slice(0, 20)));
  } catch {
    // Ignore storage issues
  }
}

export function removeLocalReservationReceipt(reservationId: string): void {
  try {
    const current = getLocalReservationReceipts().filter((r) => r.reservationId !== reservationId);
    localStorage.setItem(LOCAL_RESERVATIONS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage issues
  }
}

/**
 * Compresses an uploaded image file to a lightweight JPEG/WebP Data URL (<= 220KB)
 * so product/logo uploads persist cleanly without exceeding Firestore document bounds.
 */
export async function compressImageFileToDataUrl(file: File, maxDimension = 760): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Formato não suportado. Envie uma imagem JPG, PNG ou WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Imagem muito grande (máximo 10 MB antes da compressão).');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Falha ao processar imagem no navegador.'));
          return;
        }
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 260_000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 340_000) {
          reject(new Error('A imagem continuou muito pesada após compressão. Tente outra foto.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
