import { pullMedia } from "@/lib/imagine.functions";
import { blobOf, storeBytes, vaultId } from "@/lib/vault";

export async function asImageUrl(src: string) {
  if (!src) return src;
  if (src.startsWith("data:")) return src;
  try {
    return await drawBlob(await blobOf(src));
  } catch {
    if (src.startsWith("http")) return src;
    throw new Error("Gambar referensi tidak terbaca.");
  }
}

export async function keepImage(src?: string) {
  if (!src) return undefined;
  if (vaultId(src) || src.startsWith("/")) return src;
  try {
    if (src.startsWith("data:")) {
      const mime = src.slice(5, src.indexOf(";")) || "image/jpeg";
      const base64 = src.slice(src.indexOf(",") + 1);
      if (!base64 || base64.length > 1_600_000) return undefined;
      return await storeBytes(crypto.randomUUID(), base64, mime);
    }
    if (!src.startsWith("https://")) return src;
    const saved = await pullMedia({ data: { url: src } });
    if (!saved.ok || !saved.base64 || saved.base64.length > 1_600_000) return src;
    return await storeBytes(crypto.randomUUID(), saved.base64, saved.mime || "image/jpeg");
  } catch {
    return src.startsWith("https://") || src.startsWith("/") ? src : undefined;
  }
}

async function drawBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await drawJpeg(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawJpeg(src: string) {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 896;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => reject(new Error("gambar"));
    img.src = src;
  });
}

export function fileToJpeg(file: File) {
  const url = URL.createObjectURL(file);
  return drawJpeg(url).finally(() => URL.revokeObjectURL(url));
}
