const DB_NAME = "kilau-files";
const STORE = "blobs";
const cache = new Map<string, string>();

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function putBlob(id: string, blob: Blob) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getBlob(id: string) {
  const db = await openDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}

export async function dropBlob(id: string) {
  const cached = cache.get(id);
  if (cached?.startsWith("blob:")) URL.revokeObjectURL(cached);
  cache.delete(id);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* already gone */
  }
}

export function vaultId(src?: string) {
  return src?.startsWith("vault:") ? src.slice(6) : null;
}

function remember(id: string, blob: Blob) {
  const prev = cache.get(id);
  if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
  const url = URL.createObjectURL(blob);
  cache.set(id, url);
  return url;
}

export function peekVault(src?: string) {
  const id = vaultId(src);
  if (!id) return src;
  return cache.get(id);
}

export async function warmVault(src?: string) {
  const id = vaultId(src);
  if (!id) return src;
  const hit = cache.get(id);
  if (hit) return hit;
  const blob = await getBlob(id);
  if (!blob) return undefined;
  return remember(id, blob);
}

function b64ToBlob(base64: string, mime: string) {
  const clean = base64.replace(/\s/g, "");
  const parts: BlobPart[] = [];
  const step = 262144;
  for (let index = 0; index < clean.length; index += step) {
    const binary = atob(clean.slice(index, index + step));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    parts.push(bytes);
  }
  return new Blob(parts, { type: mime });
}

export async function storeBlob(id: string, blob: Blob) {
  remember(id, blob);
  try {
    await putBlob(id, blob);
  } catch {
    return cache.get(id) ?? "";
  }
  return `vault:${id}`;
}

export async function storeBytes(id: string, base64: string, mime: string) {
  return storeBlob(id, b64ToBlob(base64, mime));
}

export async function blobOf(src: string) {
  const id = vaultId(src);
  if (id) {
    const blob = await getBlob(id);
    if (blob) return blob;
  }
  const response = await fetch(src);
  if (!response.ok) throw new Error("Gambar tidak terbaca.");
  return response.blob();
}
