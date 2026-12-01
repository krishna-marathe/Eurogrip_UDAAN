export type OfflineDraftType =
  | 'TYRE_HEALTH'
  | 'NEEDS_ASSESSMENT'
  | 'SUPPORT_TICKET';

export type DraftSyncState =
  | 'DRAFT_SAVED'
  | 'PENDING_SYNC'
  | 'SYNCED'
  | 'SYNC_FAILED'
  | 'CONFLICT';

export interface OfflineDraftRecord<T = Record<string, unknown>> {
  id: string;
  clientOperationId: string;
  userId: string;
  workshopId: string;
  draftType: OfflineDraftType;
  payload: T;
  syncState: DraftSyncState;
  errorMessage?: string;
  updatedAt: string;
}

const DB_NAME = 'udaan-offline-drafts';
const STORE_NAME = 'drafts';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('userId', 'userId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineDraft<T>(
  draft: Omit<OfflineDraftRecord<T>, 'id' | 'clientOperationId' | 'updatedAt'>,
): Promise<OfflineDraftRecord<T>> {
  const db = await openDb();
  const id = crypto.randomUUID();
  const record: OfflineDraftRecord<T> = {
    ...draft,
    id,
    clientOperationId: `op-${id}`,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineDrafts(
  userId: string,
  workshopId?: string,
): Promise<OfflineDraftRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('userId');
    const req = idx.getAll(userId);
    req.onsuccess = () => {
      const rows = (req.result as OfflineDraftRecord[]) || [];
      resolve(
        workshopId ? rows.filter((r) => r.workshopId === workshopId) : rows,
      );
    };
    req.onerror = () => reject(req.error);
  });
}

export async function updateDraftSyncState(
  id: string,
  syncState: DraftSyncState,
  errorMessage?: string,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as OfflineDraftRecord | undefined;
      if (existing) {
        store.put({
          ...existing,
          syncState,
          errorMessage,
          updatedAt: new Date().toISOString(),
        });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineDraft(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearUserOfflineDrafts(userId?: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    if (!userId) {
      store.clear();
    } else {
      const req = store.index('userId').getAllKeys(userId);
      req.onsuccess = () => {
        for (const k of req.result) {
          store.delete(k);
        }
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
