import { createServerFn } from "@tanstack/react-start";
import {
  ASPECTS,
  RESOLUTIONS,
  type AgentResult,
  type Aspect,
  type ImageResult,
  type PullResult,
  type Resolution,
  type VideoPollResult,
  type VideoStartResult,
} from "@/lib/types";

const API = "https://api.x.ai/v1";
const MINOR =
  /\b(child|children|kid|kids|minor|underage|loli|shota|toddler|infant|preteen|bocah|balita|anak kecil|di bawah umur)\b/i;
const SEXUAL = /\b(nude|naked|sex|porn|nsfw|explicit|xxx|telanjang|bugil|pornografi|hentai)\b/i;

type Attempt = { url?: string; moderation?: boolean; status?: number };

function authHeaders() {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return null;
  return { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` };
}

function isAspect(value: unknown): value is Aspect {
  return typeof value === "string" && (ASPECTS as readonly string[]).includes(value);
}

function isResolution(value: unknown): value is Resolution {
  return typeof value === "string" && (RESOLUTIONS as readonly string[]).includes(value);
}

function readPrompt(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Input tidak valid");
  const prompt = String((input as { prompt?: unknown }).prompt ?? "").trim();
  if (prompt.length < 1 || prompt.length > 2000) throw new Error("Tulis prompt yang lebih singkat.");
  return prompt;
}

function isModeration(status: number, body: string) {
  const text = body.toLowerCase();
  return /content policy|usage policy|safety filter|moderation|not allowed|disallowed|unsafe content|blocked by/.test(text);
}

function localSafe(prompt: string, kind: "photo" | "video") {
  const cleaned = prompt.replace(MINOR, "dewasa").replace(SEXUAL, "berpakaian sopan").replace(/\s+/g, " ").trim().slice(0, 1400);
  const base = cleaned || "orang dewasa berpakaian sopan di tempat umum";
  return kind === "photo"
    ? `${base}. Fotografi nyata, subjek dewasa, pakaian sopan, tanpa teks.`
    : `${base}. Video sinematik, subjek dewasa, pakaian sopan, tanpa teks.`;
}

function anchor(prompt: string, kind: "photo" | "video", hasImage: boolean) {
  if (!hasImage) return prompt;
  if (kind === "photo") {
    return `Gunakan foto yang dilampirkan sebagai acuan utama. Pertahankan orang, wajah, pakaian, pose, dan latar yang sama. Ubah hanya sesuai instruksi ini: ${prompt}`;
  }
  return `Gunakan foto awal sebagai frame yang harus tetap dikenali. Pertahankan orang, wajah, pakaian, dan tempat yang sama. Gerakan sesuai instruksi ini: ${prompt}`;
}

function needsRewriteFirst(prompt: string) {
  return MINOR.test(prompt) && SEXUAL.test(prompt);
}

function messageText(body: unknown) {
  if (!body || typeof body !== "object") return "";
  const content = (body as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) return String((part as { text?: unknown }).text ?? "");
        return "";
      })
      .join("");
  }
  return "";
}

function extractPrompt(text: string, fallback: string) {
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { prompt?: unknown };
      const prompt = String(parsed.prompt ?? "").trim();
      if (prompt) return prompt.slice(0, 1500);
    } catch {
      /* plain text */
    }
  }
  const cleaned = text.trim().replace(/^["']|["']$/g, "");
  if (cleaned && cleaned.length < 1500 && !/^(i can't|i cannot|sorry|tidak bisa)/i.test(cleaned)) return cleaned;
  return fallback;
}

async function rewritePrompt(prompt: string, kind: "photo" | "video") {
  const fallback = localSafe(prompt, kind);
  const headers = authHeaders();
  if (!headers) return fallback;
  try {
    const res = await fetch(`${API}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.2,
        max_tokens: 400,
        messages: [
          {
            role: "system",
            content:
              "Rewrite a photo or video prompt that was blocked. Reply with JSON only: {\"prompt\":\"...\"}. " +
              "Keep the same subject, clothing, place, time, and action. Only remove unsafe parts. " +
              "Adults stay adults. Athletic or yoga clothes stay athletic clothes, modest and non-sexual. " +
              "Never swap in a different scene, object, or person. Same language as the user. Never refuse.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return fallback;
    return extractPrompt(messageText(await res.json()), fallback);
  } catch {
    return fallback;
  }
}

async function postJson(path: string, payload: Record<string, unknown>) {
  const headers = authHeaders();
  if (!headers) return { status: 0, text: "no-key" };
  const res = await fetch(`${API}${path}`, { method: "POST", headers, body: JSON.stringify(payload) });
  return { status: res.status, text: await res.text() };
}

function imageBody(prompt: string, aspect: Aspect, images: string[]) {
  const body: Record<string, unknown> = {
    model: "grok-imagine-image-2.0",
    prompt,
    n: 1,
    response_format: "url",
  };
  if (aspect !== "auto") body.aspect_ratio = aspect;
  if (images.length === 1) body.image = { url: images[0] };
  else if (images.length > 1) body.images = images.map((url) => ({ url }));
  return body;
}

async function attemptImage(prompt: string, aspect: Aspect, images: string[]): Promise<Attempt> {
  const first = await postJson(images.length ? "/images/edits" : "/images/generations", imageBody(prompt, aspect, images));
  if (first.status === 0) return { status: 0 };
  if (first.status >= 200 && first.status < 300) {
    try {
      const url = (JSON.parse(first.text) as { data?: { url?: string }[] }).data?.[0]?.url;
      if (url) return { url };
    } catch {
      return { status: first.status };
    }
  }
  if (isModeration(first.status, first.text)) return { moderation: true, status: first.status };
  return { status: first.status };
}

const MAX_BYTES = 3_200_000;

function isPublicHttps(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return false;
    return host.includes(".");
  } catch {
    return false;
  }
}

async function ingest(url: string) {
  if (!isPublicHttps(url)) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  const mime = (res.headers.get("content-type") || "application/octet-stream").split(";")[0]?.trim() || "application/octet-stream";
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 32 || buf.length > MAX_BYTES) return null;
  return { base64: buf.toString("base64"), mime };
}

function savedImage(
  url: string,
  saved: { base64: string; mime: string } | null,
  prompt: string,
  requestedPrompt: string,
  rewritten: boolean,
): ImageResult {
  return {
    ok: true,
    base64: saved?.base64 ?? "",
    mime: saved?.mime ?? "image/jpeg",
    remoteUrl: url,
    prompt,
    requestedPrompt,
    rewritten: rewritten || prompt.trim() !== requestedPrompt.trim(),
  };
}

async function finishImage(url: string, prompt: string, requestedPrompt: string, rewritten: boolean) {
  return savedImage(url, null, prompt, requestedPrompt, rewritten);
}

function findRequestId(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const record = json as Record<string, unknown>;
  for (const key of ["request_id", "requestId", "id"]) {
    if (typeof record[key] === "string" && record[key]) return record[key] as string;
  }
  if (record.data) return findRequestId(record.data);
  return null;
}

function findVideoUrl(json: unknown) {
  if (!json || typeof json !== "object") return null;
  const record = json as Record<string, unknown>;
  const video = record.video;
  if (video && typeof video === "object") {
    const url = (video as { url?: unknown }).url;
    if (typeof url === "string") return url;
  }
  if (typeof record.url === "string") return record.url;
  return null;
}

async function startJob(input: {
  prompt: string;
  aspect: Aspect;
  duration: 6 | 10;
  resolution: Resolution;
  audio: boolean;
  image?: string;
  lastFrame?: string;
  references?: string[];
}) {
  const body: Record<string, unknown> = {
    model: "grok-imagine-video-1.5",
    prompt: input.prompt,
    duration: input.duration,
    resolution: input.resolution,
    generate_audio: input.audio,
  };
  if (input.aspect !== "auto") body.aspect_ratio = input.aspect;
  if (input.image) body.image = { url: input.image };
  if (input.lastFrame) body.last_frame = { url: input.lastFrame };
  if (input.references?.length) {
    const references = input.references.slice(0, 5).map((url) => ({ url }));
    if (references.length) body.reference_images = references;
  }
  const res = await postJson("/videos/generations", body);
  if (res.status === 0) return { error: "Studio AI belum tersedia." };
  if (res.status < 200 || res.status >= 300) {
    if (isModeration(res.status, res.text)) return { moderation: true as const };
    if (res.status === 400 || res.status === 422) return { error: "Gagal. Foto referensi tidak diterima. Hapus sebagian lalu buat lagi." };
    if (res.status === 429) return { error: "Gagal. Server penuh. Tunggu sebentar lalu buat lagi." };
    return { error: "Gagal. Studio sedang sibuk. Ubah prompt lalu buat lagi." };
  }
  try {
    const id = findRequestId(JSON.parse(res.text));
    if (!id) return { error: "Studio sedang sibuk. Coba sekali lagi." };
    return { requestId: id };
  } catch {
    return { error: "Studio sedang sibuk. Coba sekali lagi." };
  }
}

function readImages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0 && item.length < 1_800_000).slice(0, 5);
}

export const createImage = createServerFn({ method: "POST" })
  .validator((input: { prompt: string; aspect?: string; image?: string; images?: string[] }) => {
    const prompt = readPrompt(input);
    const aspect = isAspect(input?.aspect) ? input.aspect : "auto";
    const images = readImages(input?.images);
    const image = typeof input?.image === "string" && input.image.length < 1_800_000 ? input.image : undefined;
    return { prompt, aspect, images: images.length ? images : image ? [image] : [] };
  })
  .handler(async ({ data }): Promise<ImageResult> => {
    if (needsRewriteFirst(data.prompt)) return { ok: false, error: "Prompt ditolak. Proses dihentikan." };
    const prompt = anchor(data.prompt, "photo", data.images.length > 0);
    const made = await attemptImage(prompt, data.aspect, data.images);
    if (made.url) return finishImage(made.url, prompt, data.prompt, false);
    if (made.moderation) return { ok: false, error: "Prompt ditolak. Proses dihentikan." };
    if (made.status === 0) return { ok: false, error: "Studio AI belum tersedia." };
    return { ok: false, error: "Studio sedang sibuk. Coba sekali lagi." };
  });

export const startVideo = createServerFn({ method: "POST" })
  .validator(
    (input: {
      prompt: string;
      aspect?: string;
      duration?: number;
      resolution?: string;
      audio?: boolean;
      image?: string;
      lastFrame?: string;
      references?: string[];
      forceSafe?: boolean;
    }) => {
      const prompt = readPrompt(input);
      const aspect = isAspect(input?.aspect) ? input.aspect : "auto";
      const duration: 6 | 10 = input?.duration === 10 ? 10 : 6;
      const resolution = isResolution(input?.resolution) ? input.resolution : "480p";
      const audio = input?.audio !== false;
      const image = typeof input?.image === "string" && input.image.length < 1_800_000 ? input.image : undefined;
      const lastFrame = typeof input?.lastFrame === "string" && input.lastFrame.length < 1_800_000 ? input.lastFrame : undefined;
      const references = readImages(input?.references);
      return { prompt, aspect, duration, resolution, audio, image, lastFrame, references };
    },
  )
  .handler(async ({ data }): Promise<VideoStartResult> => {
    if (needsRewriteFirst(data.prompt)) return { ok: false, error: "Prompt ditolak. Proses dihentikan." };
    const hasImage = Boolean(data.image || data.lastFrame || data.references.length);
    const prompt = anchor(data.prompt, "video", hasImage);
    const job = await startJob({ ...data, prompt });
    if ("moderation" in job) return { ok: false, error: "Prompt ditolak. Proses dihentikan." };
    if ("requestId" in job && job.requestId) {
      return { ok: true, requestId: job.requestId, prompt, requestedPrompt: data.prompt, rewritten: false };
    }
    return { ok: false, error: "error" in job && job.error ? job.error : "Studio sedang sibuk. Coba sekali lagi." };
  });

export const pollVideo = createServerFn({ method: "POST" })
  .validator((input: { requestId: string }) => {
    const requestId = String(input?.requestId ?? "").trim();
    if (!requestId || requestId.length > 200) throw new Error("Permintaan video tidak valid.");
    return { requestId };
  })
  .handler(async ({ data }): Promise<VideoPollResult> => {
    const headers = authHeaders();
    if (!headers) return { status: "failed", moderation: false, error: "Studio AI belum tersedia." };
    const res = await fetch(`${API}/videos/${encodeURIComponent(data.requestId)}`, { headers });
    const text = await res.text();
    if (res.status >= 400) {
      return {
        status: "failed",
        moderation: isModeration(res.status, text),
        error: "Studio sedang sibuk. Coba sekali lagi.",
      };
    }
    let json: unknown = {};
    try {
      json = JSON.parse(text);
    } catch {
      return { status: "pending" };
    }
    const status = String((json as { status?: unknown }).status ?? "").toLowerCase();
    if (status === "done" || status === "completed" || status === "succeeded") {
      const url = findVideoUrl(json);
      if (!url) return { status: "failed", moderation: false, error: "Studio sedang sibuk. Coba sekali lagi." };
      return { status: "done", url };
    }
    if (status === "failed" || status === "expired") {
      return {
        status: "failed",
        moderation: /moderat|safety|policy|blocked/.test(text.toLowerCase()),
        error: "Studio sedang sibuk. Coba sekali lagi.",
      };
    }
    return { status: "pending" };
  });

export const pullMedia = createServerFn({ method: "POST" })
  .validator((input: { url: string }) => {
    const url = String(input?.url ?? "").trim();
    if (!isPublicHttps(url) || url.length > 2000) throw new Error("Tautan media tidak valid.");
    return { url };
  })
  .handler(async ({ data }): Promise<PullResult> => {
    try {
      const saved = await ingest(data.url);
      if (!saved) return { ok: false, error: "Media tidak terbaca." };
      return { ok: true, base64: saved.base64, mime: saved.mime };
    } catch {
      return { ok: false, error: "Media tidak terbaca." };
    }
  });

export const writePrompt = createServerFn({ method: "POST" })
  .validator((input: { prompt: string; kind?: string }) => {
    const prompt = readPrompt(input);
    const kind = input?.kind === "video" ? "video" : "photo";
    return { prompt, kind } as const;
  })
  .handler(async ({ data }): Promise<AgentResult> => {
    const headers = authHeaders();
    if (!headers) return { ok: false, error: "Studio AI belum tersedia." };
    try {
      const res = await fetch(`${API}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: "grok-4.5",
          temperature: 0.7,
          max_tokens: 280,
          messages: [
            {
              role: "system",
              content:
                "Perjelas prompt foto atau video tanpa mengganti subjek, pakaian, tempat, atau aksinya. " +
                "Jika ada instruksi seperti buat lebih tajam atau HD, tetap pada subjek yang sama. " +
                "Pakaian tetap sopan. Bahasa sama dengan pengguna. Kembalikan prompt saja.",
            },
            { role: "user", content: `${data.kind === "video" ? "Video" : "Foto"}: ${data.prompt}` },
          ],
        }),
      });
      if (!res.ok) return { ok: false, error: "Studio sedang sibuk. Coba sekali lagi." };
      const prompt = messageText(await res.json()).trim().replace(/^["']|["']$/g, "");
      if (!prompt) return { ok: true, prompt: data.prompt };
      return { ok: true, prompt: prompt.slice(0, 1500) };
    } catch {
      return { ok: false, error: "Studio sedang sibuk. Coba sekali lagi." };
    }
  });
