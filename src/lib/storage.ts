import type { WorkspaceProject, WorkspaceSettings } from '../types/workspace.ts';

const DB_NAME = 'openforge-ai-workspace';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  editorFontSize: 13,
  tabSize: 2,
  wordWrap: 'off',
  autoRunPreview: true,
  defaultFramework: 'react',
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const store = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB transaction failed.'));
        tx.oncomplete = () => db.close();
      }),
  );
}

export async function listProjects(): Promise<WorkspaceProject[]> {
  const items = await runTransaction<WorkspaceProject[]>(
    STORE_PROJECTS,
    'readonly',
    (store) => store.getAll() as IDBRequest<WorkspaceProject[]>,
  );
  return [...items].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function saveProject(project: WorkspaceProject): Promise<WorkspaceProject> {
  const updated: WorkspaceProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  await runTransaction(STORE_PROJECTS, 'readwrite', (store) => store.put(updated));
  return updated;
}

export async function deleteProjectById(id: string): Promise<void> {
  await runTransaction(STORE_PROJECTS, 'readwrite', (store) => store.delete(id));
}

export async function getMetaValue<T>(key: string): Promise<T | null> {
  const result = await runTransaction<{ key: string; value: T } | undefined>(
    STORE_META,
    'readonly',
    (store) => store.get(key) as IDBRequest<{ key: string; value: T } | undefined>,
  );
  return result ? result.value : null;
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  await runTransaction(STORE_META, 'readwrite', (store) => store.put({ key, value }));
}

export async function loadSettings(): Promise<WorkspaceSettings> {
  try {
    const saved = await getMetaValue<Partial<WorkspaceSettings>>('workspace_settings');
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: WorkspaceSettings): Promise<void> {
  await setMetaValue('workspace_settings', settings);
}

export async function clearAllProjects(): Promise<void> {
  await runTransaction(STORE_PROJECTS, 'readwrite', (store) => store.clear());
}
