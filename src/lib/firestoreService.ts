import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  INITIAL_CATEGORIES_SEED,
  buildDemoProducts,
} from './constants';
import { OFFICIAL_CATALOG_SEED } from './officialCatalog';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AdminUser,
  AuditLog,
  Category,
  LocalReservationReceipt,
  Product,
  ProductStatus,
  ReceivedGift,
  Reservation,
  SiteSettings,
} from './types';
import {
  generateCancelSecret,
  generateSafeId,
  isSafeExternalHttpsUrl,
  isSafeImageSource,
  saveLocalReservationReceipt,
  removeLocalReservationReceipt,
  slugify,
} from './validation';

// ============================================================================
// REAL-TIME SUBSCRIPTIONS
// ============================================================================

export function subscribePublicProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'products'),
    where('status', 'in', ['available', 'reserved', 'received'])
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'products');
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeAdminProducts(
  onData: (products: Product[]) => void
): Unsubscribe {
  const q = query(collection(db, 'products'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'products')
  );
}

export function subscribePublicCategories(
  onData: (categories: Category[]) => void
): Unsubscribe {
  const q = query(collection(db, 'categories'), where('active', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'categories');
      } catch {
        // Logged
      }
    }
  );
}

export function subscribeAdminCategories(
  onData: (categories: Category[]) => void
): Unsubscribe {
  const q = query(collection(db, 'categories'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'categories')
  );
}

export function subscribeSiteSettings(
  onData: (settings: SiteSettings) => void
): Unsubscribe {
  const ref = doc(db, 'settings', 'site');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<SiteSettings>;
        onData({
          ...DEFAULT_SITE_SETTINGS,
          ...data,
          progressMessages: {
            ...DEFAULT_SITE_SETTINGS.progressMessages,
            ...(data.progressMessages || {}),
          },
          manualInstagramPosts: Array.isArray(data.manualInstagramPosts)
            ? data.manualInstagramPosts.slice(0, 3)
            : [],
        });
      } else {
        onData(DEFAULT_SITE_SETTINGS);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'settings/site');
      } catch {
        // Logged
      }
    }
  );
}

export function subscribeAdminReservations(
  onData: (reservations: Reservation[]) => void
): Unsubscribe {
  const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Reservation, 'id'>),
      }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'reservations')
  );
}

export function subscribeAdminReceivedGifts(
  onData: (gifts: ReceivedGift[]) => void
): Unsubscribe {
  const q = query(collection(db, 'receivedGifts'), orderBy('receivedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReceivedGift, 'id'>),
      }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'receivedGifts')
  );
}

export function subscribeAdminUsers(onData: (admins: AdminUser[]) => void): Unsubscribe {
  const q = query(collection(db, 'admins'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminUser, 'id'>),
      }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'admins')
  );
}

export function subscribeAuditLogs(onData: (logs: AuditLog[]) => void): Unsubscribe {
  const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .slice(0, 80)
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'auditLogs')
  );
}

// ============================================================================
// AUDIT LOGGING HELPER
// ============================================================================

async function writeAuditLog(
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const logId = generateSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 40),
      entityId: entityId.slice(0, 128),
      summary: summary.slice(0, 300),
      actorUid,
      actorEmail: actorEmail.slice(0, 150),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log skipped:', error);
  }
}

// ============================================================================
// ATOMIC PUBLIC RESERVATION & CANCELLATION
// ============================================================================

export async function reserveProductAtomic(params: {
  productId: string;
  reserverName: string;
  reserverWhatsapp: string;
  durationHours: number;
}): Promise<LocalReservationReceipt> {
  const { productId, reserverName, reserverWhatsapp, durationHours } = params;
  const cleanName = reserverName.trim().slice(0, 100);
  const cleanWhatsapp = reserverWhatsapp.trim().slice(0, 30);
  const clampedHours = Math.max(1, Math.min(168, Math.round(durationHours || 48)));

  if (cleanName.length < 2) {
    throw new Error('Por favor, informe seu nome completo.');
  }
  if (cleanWhatsapp.replace(/\D/g, '').length < 10) {
    throw new Error('Por favor, informe um número de WhatsApp válido com DDD.');
  }

  const reservationId = generateSafeId('res');
  const cancelSecret = generateCancelSecret();
  const productRef = doc(db, 'products', productId);
  const reservationRef = doc(db, 'reservations', reservationId);

  let productName = '';
  let expiresAtMs = Date.now() + clampedHours * 3600 * 1000;

  try {
    await runTransaction(db, async (tx) => {
      const prodSnap = await tx.get(productRef);
      if (!prodSnap.exists()) {
        throw new Error('Este presente não foi encontrado no catálogo.');
      }

      const prodData = prodSnap.data() as Omit<Product, 'id'>;
      productName = prodData.name;
      const nowMs = Date.now();

      if (prodData.status === 'received') {
        throw new Error('Que alegria! Esse presente já foi recebido pelo Caio.');
      }
      if (prodData.status === 'archived') {
        throw new Error('Este item não está mais ativo na lista.');
      }
      if (
        prodData.status === 'reserved' &&
        prodData.reservedUntil &&
        prodData.reservedUntil.toMillis() > nowMs
      ) {
        throw new Error(
          'Ops! Este presente acabou de ser reservado temporariamente por outra pessoa.'
        );
      }

      expiresAtMs = nowMs + clampedHours * 3600 * 1000;
      const expiresAtTimestamp = Timestamp.fromMillis(expiresAtMs);

      tx.set(reservationRef, {
        productId,
        productName: prodData.name.slice(0, 140),
        reserverName: cleanName,
        reserverWhatsapp: cleanWhatsapp,
        confirmedIntent: true,
        status: 'active',
        cancelSecret,
        submittedCancelSecret: '',
        durationHours: clampedHours,
        expiresAt: expiresAtTimestamp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(productRef, {
        status: 'reserved',
        activeReservationId: reservationId,
        reservedUntil: expiresAtTimestamp,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('acabou de ser reservado') ||
        error.message.includes('já foi recebido') ||
        error.message.includes('não foi encontrado') ||
        error.message.includes('não está mais ativo'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `products/${productId}`);
  }

  const receipt: LocalReservationReceipt = {
    reservationId,
    productId,
    productName,
    cancelSecret,
    expiresAtMs,
    createdAtMs: Date.now(),
  };
  saveLocalReservationReceipt(receipt);
  return receipt;
}

export async function cancelReservationByVisitor(params: {
  productId: string;
  reservationId: string;
  cancelSecret: string;
}): Promise<void> {
  const { productId, reservationId, cancelSecret } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'reservations', reservationId), {
    status: 'cancelled',
    submittedCancelSecret: cancelSecret,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'products', productId), {
    status: 'available',
    activeReservationId: null,
    reservedUntil: null,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    removeLocalReservationReceipt(reservationId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservationId}`);
  }
}

export async function releaseExpiredProduct(productId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      status: 'available',
      activeReservationId: null,
      reservedUntil: null,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if already released or reserved by someone else
  }
}

// ============================================================================
// ADMIN CHECK & INITIAL BOOTSTRAP
// ============================================================================

export async function checkIsAdminInFirestore(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function bootstrapInitialDatabase(params: {
  includeDemoProducts: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { includeDemoProducts, actorUid, actorEmail } = params;
  const batch = writeBatch(db);

  for (const cat of INITIAL_CATEGORIES_SEED) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      displayOrder: cat.displayOrder,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'settings', 'site'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  if (includeDemoProducts) {
    const demos = buildDemoProducts();
    for (const item of demos) {
      batch.set(doc(db, 'products', item.id), {
        name: item.name,
        brand: item.brand,
        model: item.model,
        color: item.color,
        specs: item.specs,
        description: item.description,
        imageUrl: item.imageUrl,
        categoryId: item.categoryId,
        estimatedPrice: item.estimatedPrice,
        mercadoLivreUrl: item.mercadoLivreUrl,
        status: item.status,
        displayOrder: item.displayOrder,
        isDemo: true,
        activeReservationId: null,
        reservedUntil: null,
        receivedAt: item.status === 'received' ? serverTimestamp() : null,
        publicGiverName: item.publicGiverName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    await writeAuditLog(
      'bootstrap_database',
      'system',
      'initial_seed',
      `Banco inicializado com 8 categorias${includeDemoProducts ? ' e itens de demonstração' : ''}`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bootstrap');
  }
}

export async function importOfficialCatalogAdmin(params: {
  existingProducts: Product[];
  existingCategoryIds: string[];
  actorUid: string;
  actorEmail: string;
}): Promise<{
  addedProducts: number;
  removedProducts: number;
  updatedReceived: number;
  addedCategories: number;
}> {
  const { existingProducts, existingCategoryIds, actorUid, actorEmail } = params;
  const existingCatSet = new Set(existingCategoryIds);
  const existingById = new Map<string, Product>();
  for (const p of existingProducts) existingById.set(p.id, p);
  const officialIdSet = new Set(OFFICIAL_CATALOG_SEED.map((item) => item.id));

  const batch = writeBatch(db);
  let addedCategories = 0;
  let addedProducts = 0;
  let removedProducts = 0;
  let updatedReceived = 0;

  for (const cat of INITIAL_CATEGORIES_SEED) {
    if (!existingCatSet.has(cat.id)) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        displayOrder: cat.displayOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCategories += 1;
    }
  }

  const settingsSnap = await getDoc(doc(db, 'settings', 'site'));
  if (!settingsSnap.exists()) {
    batch.set(doc(db, 'settings', 'site'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of OFFICIAL_CATALOG_SEED) {
    const existing = existingById.get(item.id);
    if (!existing) {
      const initialStatus = item.status ?? 'available';
      batch.set(doc(db, 'products', item.id), {
        name: item.name.slice(0, 140),
        brand: item.brand.slice(0, 100),
        model: item.model.slice(0, 120),
        color: item.color.slice(0, 60),
        specs: item.specs.slice(0, 1200),
        description: item.description.slice(0, 1500),
        imageUrl: item.imageUrl,
        categoryId: item.categoryId,
        estimatedPrice: item.estimatedPrice,
        mercadoLivreUrl: item.mercadoLivreUrl,
        status: initialStatus,
        displayOrder: item.displayOrder,
        isDemo: false,
        activeReservationId: null,
        reservedUntil: null,
        receivedAt: initialStatus === 'received' ? serverTimestamp() : null,
        publicGiverName: item.publicGiverName ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedProducts += 1;
    } else if (item.status === 'received' && existing.status === 'available') {
      batch.update(doc(db, 'products', item.id), {
        status: 'received',
        estimatedPrice: item.estimatedPrice,
        activeReservationId: null,
        reservedUntil: null,
        receivedAt: serverTimestamp(),
        publicGiverName: existing.publicGiverName ?? item.publicGiverName ?? null,
        updatedAt: serverTimestamp(),
      });
      updatedReceived += 1;
    } else if (existing.estimatedPrice !== item.estimatedPrice) {
      batch.update(doc(db, 'products', item.id), {
        estimatedPrice: item.estimatedPrice,
        updatedAt: serverTimestamp(),
      });
      updatedReceived += 1;
    }
  }

  for (const existing of existingProducts) {
    if (
      existing.id.startsWith('ml-') &&
      !officialIdSet.has(existing.id) &&
      existing.status !== 'reserved'
    ) {
      batch.delete(doc(db, 'products', existing.id));
      removedProducts += 1;
    }
  }

  if (
    addedCategories === 0 &&
    addedProducts === 0 &&
    removedProducts === 0 &&
    updatedReceived === 0 &&
    settingsSnap.exists()
  ) {
    return { addedProducts: 0, removedProducts: 0, updatedReceived: 0, addedCategories: 0 };
  }

  try {
    await batch.commit();
    await writeAuditLog(
      'import_official_catalog',
      'product',
      'official_ml_sync',
      `Catálogo oficial sincronizado: +${addedProducts} adicionado(s), -${removedProducts} removido(s), ${updatedReceived} marcado(s) como ganho(s)`,
      actorUid,
      actorEmail
    );
    return { addedProducts, removedProducts, updatedReceived, addedCategories };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/official_catalog');
  }
}

// ============================================================================
// ADMIN CRUD: PRODUCTS
// ============================================================================

export interface ProductInput {
  id?: string;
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
  isDemo?: boolean;
}

export async function saveProductAdmin(
  input: ProductInput,
  actorUid: string,
  actorEmail: string
): Promise<string> {
  const name = input.name.trim().slice(0, 140);
  if (!name) throw new Error('O nome do produto é obrigatório.');
  if (!isSafeExternalHttpsUrl(input.mercadoLivreUrl)) {
    throw new Error('O link do Mercado Livre deve começar com https://');
  }
  if (!isSafeImageSource(input.imageUrl)) {
    throw new Error('URL de imagem inválida. Use uma URL https:// ou envie uma foto JPG/PNG/WebP.');
  }

  const isUpdate = Boolean(input.id);
  const productId = input.id || generateSafeId('prod');
  const ref = doc(db, 'products', productId);

  const parsedPrice =
    input.estimatedPrice !== null && !Number.isNaN(Number(input.estimatedPrice))
      ? Math.max(0, Math.min(1_000_000, Number(input.estimatedPrice)))
      : null;

  try {
    if (isUpdate) {
      await updateDoc(ref, {
        name,
        brand: input.brand.trim().slice(0, 100),
        model: input.model.trim().slice(0, 120),
        color: input.color.trim().slice(0, 60),
        specs: input.specs.trim().slice(0, 1200),
        description: input.description.trim().slice(0, 1500),
        imageUrl: input.imageUrl.trim(),
        categoryId: input.categoryId,
        estimatedPrice: parsedPrice,
        mercadoLivreUrl: input.mercadoLivreUrl.trim().slice(0, 2000),
        status: input.status,
        displayOrder: Math.max(0, Math.min(100000, Number(input.displayOrder) || 0)),
        isDemo: Boolean(input.isDemo),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('update_product', 'product', productId, `Produto atualizado: ${name}`, actorUid, actorEmail);
    } else {
      await setDoc(ref, {
        name,
        brand: input.brand.trim().slice(0, 100),
        model: input.model.trim().slice(0, 120),
        color: input.color.trim().slice(0, 60),
        specs: input.specs.trim().slice(0, 1200),
        description: input.description.trim().slice(0, 1500),
        imageUrl: input.imageUrl.trim(),
        categoryId: input.categoryId,
        estimatedPrice: parsedPrice,
        mercadoLivreUrl: input.mercadoLivreUrl.trim().slice(0, 2000),
        status: input.status || 'available',
        displayOrder: Math.max(0, Math.min(100000, Number(input.displayOrder) || 0)),
        isDemo: false,
        activeReservationId: null,
        reservedUntil: null,
        receivedAt: null,
        publicGiverName: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('create_product', 'product', productId, `Produto cadastrado: ${name}`, actorUid, actorEmail);
    }
    return productId;
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `products/${productId}`);
  }
}

export async function deleteProductAdmin(
  product: Product,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', product.id));
    await writeAuditLog('delete_product', 'product', product.id, `Produto excluído: ${product.name}`, actorUid, actorEmail);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
  }
}

export async function clearDemoProductsAdmin(
  products: Product[],
  actorUid: string,
  actorEmail: string
): Promise<number> {
  const demos = products.filter((p) => p.isDemo);
  if (demos.length === 0) return 0;
  const batch = writeBatch(db);
  for (const demo of demos) {
    batch.delete(doc(db, 'products', demo.id));
  }
  try {
    await batch.commit();
    await writeAuditLog('clear_demos', 'product', 'batch', `${demos.length} itens demonstrativos removidos`, actorUid, actorEmail);
    return demos.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'products/demos');
  }
}

export async function updateProductOrderAdmin(
  productId: string,
  displayOrder: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      displayOrder: Math.max(0, Math.min(100000, displayOrder)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

// ============================================================================
// ADMIN: RECEIVED GIFTS & RESERVATIONS MANAGEMENT
// ============================================================================

export async function confirmGiftReceivedAdmin(params: {
  product: Product;
  giverName: string;
  showGiverName: boolean;
  notes: string;
  reservationId?: string | null;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { product, giverName, showGiverName, notes, reservationId, actorUid, actorEmail } = params;
  const cleanGiver = giverName.trim().slice(0, 120) || 'Amigo(a) especial';
  const giftId = generateSafeId('gift');
  const batch = writeBatch(db);

  batch.update(doc(db, 'products', product.id), {
    status: 'received',
    activeReservationId: null,
    reservedUntil: null,
    receivedAt: serverTimestamp(),
    publicGiverName: showGiverName ? cleanGiver.slice(0, 100) : null,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'receivedGifts', giftId), {
    productId: product.id,
    productName: product.name.slice(0, 140),
    giverName: cleanGiver,
    showGiverName,
    notes: notes.trim().slice(0, 1000),
    receivedAt: serverTimestamp(),
    recordedByUid: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const targetResId = reservationId || product.activeReservationId;
  if (targetResId) {
    batch.update(doc(db, 'reservations', targetResId), {
      status: 'confirmed',
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await writeAuditLog(
      'confirm_received',
      'product',
      product.id,
      `Presente recebido: ${product.name} (exibir nome: ${showGiverName ? 'Sim' : 'Não'})`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function updateReceivedGiftPrivacyAdmin(params: {
  gift: ReceivedGift;
  giverName: string;
  showGiverName: boolean;
  notes: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { gift, giverName, showGiverName, notes, actorUid, actorEmail } = params;
  const cleanGiver = giverName.trim().slice(0, 120) || gift.giverName;
  const batch = writeBatch(db);

  batch.update(doc(db, 'receivedGifts', gift.id), {
    giverName: cleanGiver,
    showGiverName,
    notes: notes.trim().slice(0, 1000),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'products', gift.productId), {
    publicGiverName: showGiverName ? cleanGiver.slice(0, 100) : null,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await writeAuditLog(
      'update_received_gift',
      'receivedGift',
      gift.id,
      `Registro de recebimento atualizado para ${gift.productName}`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `receivedGifts/${gift.id}`);
  }
}

export async function revertProductToAvailableAdmin(
  product: Product,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'products', product.id), {
    status: 'available',
    activeReservationId: null,
    reservedUntil: null,
    receivedAt: null,
    publicGiverName: null,
    updatedAt: serverTimestamp(),
  });
  if (product.activeReservationId) {
    batch.update(doc(db, 'reservations', product.activeReservationId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    await writeAuditLog(
      'revert_product',
      'product',
      product.id,
      `Produto revertido para disponível: ${product.name}`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function cancelReservationAdmin(
  reservation: Reservation,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'reservations', reservation.id), {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
  try {
    const prodSnap = await getDoc(doc(db, 'products', reservation.productId));
    if (prodSnap.exists()) {
      const pData = prodSnap.data() as Omit<Product, 'id'>;
      if (pData.activeReservationId === reservation.id && pData.status === 'reserved') {
        batch.update(doc(db, 'products', reservation.productId), {
          status: 'available',
          activeReservationId: null,
          reservedUntil: null,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    await writeAuditLog(
      'cancel_reservation',
      'reservation',
      reservation.id,
      `Reserva cancelada pelo admin para ${reservation.productName}`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservation.id}`);
  }
}

export async function markExpiredReservationsAdmin(
  reservations: Reservation[],
  products: Product[],
  actorUid: string,
  actorEmail: string
): Promise<number> {
  const nowMs = Date.now();
  const expiredActive = reservations.filter(
    (r) => r.status === 'active' && r.expiresAt && r.expiresAt.toMillis() <= nowMs
  );
  if (expiredActive.length === 0) return 0;

  const batch = writeBatch(db);
  for (const res of expiredActive) {
    batch.update(doc(db, 'reservations', res.id), {
      status: 'expired',
      updatedAt: serverTimestamp(),
    });
    const prod = products.find((p) => p.id === res.productId);
    if (prod && prod.status === 'reserved' && prod.activeReservationId === res.id) {
      batch.update(doc(db, 'products', prod.id), {
        status: 'available',
        activeReservationId: null,
        reservedUntil: null,
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    await writeAuditLog(
      'expire_reservations',
      'reservation',
      'batch',
      `${expiredActive.length} reserva(s) expirada(s) liberada(s)`,
      actorUid,
      actorEmail
    );
    return expiredActive.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'reservations/expire');
  }
}

// ============================================================================
// ADMIN CRUD: CATEGORIES, SETTINGS & ADMINS
// ============================================================================

export async function saveCategoryAdmin(
  input: { id?: string; name: string; description: string; displayOrder: number; active: boolean },
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new Error('O nome da categoria é obrigatório.');
  const slug = slugify(name) || generateSafeId('cat');
  const categoryId = input.id || slug;

  try {
    if (input.id) {
      await updateDoc(doc(db, 'categories', categoryId), {
        name,
        slug,
        description: input.description.trim().slice(0, 240),
        displayOrder: Math.max(0, Math.min(1000, Number(input.displayOrder) || 0)),
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('update_category', 'category', categoryId, `Categoria atualizada: ${name}`, actorUid, actorEmail);
    } else {
      await setDoc(doc(db, 'categories', categoryId), {
        name,
        slug,
        description: input.description.trim().slice(0, 240),
        displayOrder: Math.max(0, Math.min(1000, Number(input.displayOrder) || 0)),
        active: Boolean(input.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('create_category', 'category', categoryId, `Categoria criada: ${name}`, actorUid, actorEmail);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${categoryId}`);
  }
}

export async function deleteCategoryAdmin(
  category: Category,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', category.id));
    await writeAuditLog('delete_category', 'category', category.id, `Categoria excluída: ${category.name}`, actorUid, actorEmail);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${category.id}`);
  }
}

export async function saveSiteSettingsAdmin(
  settings: SiteSettings,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const digits = settings.whatsappNumber.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 20) {
    throw new Error('O número de WhatsApp deve ter entre 10 e 20 dígitos (incluindo 55 + DDD).');
  }
  if (!isSafeExternalHttpsUrl(settings.instagramUrl) || !settings.instagramUrl.trim()) {
    throw new Error('A URL do Instagram deve começar com https://');
  }
  if (!isSafeImageSource(settings.customLogoUrl)) {
    throw new Error('Logomarca inválida.');
  }

  const sanitizedPosts = (settings.manualInstagramPosts || []).slice(0, 3).map((post, idx) => ({
    id: (post.id || `manual_${idx + 1}`).slice(0, 64),
    caption: (post.caption || '').trim().slice(0, 220),
    imageUrl: (post.imageUrl || '').trim().slice(0, 350000),
    permalink: (post.permalink || settings.instagramUrl).trim().slice(0, 2000),
    mediaType: post.mediaType === 'VIDEO' || post.mediaType === 'CAROUSEL_ALBUM' ? post.mediaType : 'IMAGE',
    timestamp: post.timestamp || new Date().toISOString(),
  }));

  const payload = {
    heroTitle: settings.heroTitle.trim().slice(0, 180) || DEFAULT_SITE_SETTINGS.heroTitle,
    heroSubtitle: settings.heroSubtitle.trim().slice(0, 400) || DEFAULT_SITE_SETTINGS.heroSubtitle,
    heroSlogan: settings.heroSlogan.trim().slice(0, 160) || DEFAULT_SITE_SETTINGS.heroSlogan,
    heroCtaLabel: settings.heroCtaLabel.trim().slice(0, 80) || DEFAULT_SITE_SETTINGS.heroCtaLabel,
    bannerTitle: settings.bannerTitle.trim().slice(0, 160) || DEFAULT_SITE_SETTINGS.bannerTitle,
    bannerSubtitle: settings.bannerSubtitle.trim().slice(0, 300) || DEFAULT_SITE_SETTINGS.bannerSubtitle,
    whatsappNumber: digits,
    pixWhatsappMessage:
      settings.pixWhatsappMessage.trim().slice(0, 240) || DEFAULT_SITE_SETTINGS.pixWhatsappMessage,
    reservationHours: Math.max(1, Math.min(168, Math.round(Number(settings.reservationHours) || 48))),
    instagramHandle:
      settings.instagramHandle.trim().replace(/^@+/, '').slice(0, 60) || 'casadolevi',
    instagramUrl: settings.instagramUrl.trim().slice(0, 300),
    manualInstagramPosts: sanitizedPosts,
    progressMessages: {
      p0: settings.progressMessages.p0.trim().slice(0, 200),
      p25: settings.progressMessages.p25.trim().slice(0, 200),
      p50: settings.progressMessages.p50.trim().slice(0, 200),
      p75: settings.progressMessages.p75.trim().slice(0, 200),
      p100: settings.progressMessages.p100.trim().slice(0, 200),
    },
    customLogoUrl: settings.customLogoUrl.trim(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'site'), payload);
    await writeAuditLog('update_settings', 'settings', 'site', 'Configurações do site atualizadas', actorUid, actorEmail);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function addAdminUserRecord(params: {
  uid: string;
  email: string;
  displayName: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanUid)) {
    throw new Error('Informe um UID válido do Firebase Auth.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: params.email.trim().slice(0, 150),
      displayName: params.displayName.trim().slice(0, 120) || 'Administrador',
      addedByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog(
      'add_admin',
      'admin',
      cleanUid,
      `Novo administrador autorizado: ${params.email}`,
      params.actorUid,
      params.actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminUserRecord(
  admin: AdminUser,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', admin.id));
    await writeAuditLog(
      'remove_admin',
      'admin',
      admin.id,
      `Administrador removido: ${admin.email}`,
      actorUid,
      actorEmail
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${admin.id}`);
  }
}
