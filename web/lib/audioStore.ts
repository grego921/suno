/**
 * Keeps finished songs inside the browser (IndexedDB), so they keep playing
 * and downloading after the Colab session ends or its address changes.
 */
const DB_NAME = "sonora-audio";
const STORE = "tracks";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB indisponível"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveAudio(id: string, blob: Blob): Promise<void> {
  await withStore("readwrite", (s) => s.put(blob, id));
}

export async function getAudio(id: string): Promise<Blob | null> {
  try {
    const b = await withStore<Blob | undefined>("readonly", (s) => s.get(id));
    return b || null;
  } catch {
    return null;
  }
}

export async function deleteAudio(id: string): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.delete(id));
  } catch {}
}

export async function clearAudio(): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.clear());
  } catch {}
}

/** Downloads the file from Colab and keeps it in the browser. Retries a few times. */
export async function cacheFromUrl(id: string, url: string, attempts = 4): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      if (blob.size < 1000) throw new Error("arquivo vazio");
      await saveAudio(id, blob);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  return false;
}

/** Playable URL: the saved copy if there is one, otherwise the Colab URL. Caller must revoke blob: URLs. */
export async function playableUrl(id: string, fallback: string): Promise<string> {
  const blob = await getAudio(id);
  return blob ? URL.createObjectURL(blob) : fallback;
}
