/** Automatic backups kept outside localStorage: rolling snapshots in IndexedDB and an optional file on the computer. */
const DB = 'daggerheart-sheet-backup';
const MAX_SNAPSHOTS = 8;

export type Snapshot = { ts: number; json: string; names: string; size: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('kv'); req.result.createObjectStore('snaps', { keyPath: 'ts' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(store: 'kv' | 'snaps', mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    t.oncomplete = () => { db.close(); resolve(req.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

export const supported = () => typeof indexedDB !== 'undefined';

export async function listSnapshots(): Promise<Snapshot[]> {
  try { return ((await tx('snaps', 'readonly', (s) => s.getAll())) as Snapshot[]).sort((a, b) => b.ts - a.ts); } catch { return []; }
}
export async function saveSnapshot(json: string, names: string): Promise<void> {
  try {
    const all = await listSnapshots();
    if (all[0] && all[0].json === json) return; // nothing changed since the last one
    await tx('snaps', 'readwrite', (s) => s.put({ ts: Date.now(), json, names, size: json.length } satisfies Snapshot));
    for (const old of all.slice(MAX_SNAPSHOTS - 1)) await tx('snaps', 'readwrite', (s) => s.delete(old.ts));
  } catch { /* backups are best-effort */ }
}

type FileHandle = { name: string; queryPermission: (o: { mode: 'readwrite' }) => Promise<string>; requestPermission: (o: { mode: 'readwrite' }) => Promise<string>; createWritable: () => Promise<{ write: (d: string) => Promise<void>; close: () => Promise<void> }> };
export const fileBackupSupported = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window;

export async function getHandle(): Promise<FileHandle | null> {
  try { return ((await tx('kv', 'readonly', (s) => s.get('handle'))) as FileHandle | undefined) ?? null; } catch { return null; }
}
export async function chooseFile(): Promise<FileHandle | null> {
  try {
    const handle = await (window as unknown as { showSaveFilePicker: (o: unknown) => Promise<FileHandle> }).showSaveFilePicker({
      suggestedName: 'daggerheart-backup.json', types: [{ description: 'JSON backup', accept: { 'application/json': ['.json'] } }],
    });
    await tx('kv', 'readwrite', (s) => s.put(handle, 'handle'));
    return handle;
  } catch { return null; } // cancelled
}
export async function forgetFile(): Promise<void> { try { await tx('kv', 'readwrite', (s) => s.delete('handle')); } catch { /* ignore */ } }
/** True when the browser still lets us write without asking (it forgets after the browser restarts until you click once). */
export async function canWrite(handle: FileHandle): Promise<boolean> { try { return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch { return false; } }
export async function grant(handle: FileHandle): Promise<boolean> { try { return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'; } catch { return false; } }
export async function writeFile(handle: FileHandle, json: string): Promise<boolean> {
  try { const w = await handle.createWritable(); await w.write(json); await w.close(); return true; } catch { return false; }
}
export type { FileHandle };
