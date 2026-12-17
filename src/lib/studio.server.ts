import { createImage, pollVideo, startVideo, writePrompt } from "@/lib/imagine.functions";
import {
  addWork,
  localImage,
  readJob,
  saveDraft,
  saveJob,
  saveRemote,
  storeUpload,
  type Draft,
  type Job,
} from "@/lib/catalog.server";
import { ASPECTS, RESOLUTIONS, type Aspect, type Resolution } from "@/lib/types";

const DENY = "Gagal. Prompt ditolak. Ubah prompt lalu buat lagi.";
const STOP = "Gagal. Proses dihentikan. Ubah prompt lalu buat lagi.";

function isAspect(value: string): value is Aspect {
  return (ASPECTS as readonly string[]).includes(value);
}

function isResolution(value: string): value is Resolution {
  return (RESOLUTIONS as readonly string[]).includes(value);
}

function back(draft: Draft, error = "") {
  const query = new URLSearchParams({ d: draft.id });
  if (error) query.set("e", error.slice(0, 180));
  return new Response(null, { status: 303, headers: { Location: `/buat?${query}` } });
}

function go(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

async function taken(form: FormData, field: string) {
  const file = form.get(field);
  if (!(file instanceof File) || !file.size) return { src: "" as string };
  const stored = await storeUpload(file);
  if (!stored) return { error: "Foto tidak bisa dipakai. Pilih gambar JPG atau PNG yang lain." };
  return { src: stored.src };
}

async function takenMany(form: FormData, field: string) {
  const files = form.getAll(field).filter((file): file is File => file instanceof File && file.size > 0).slice(0, 5);
  const srcs: string[] = [];
  for (const file of files) {
    const stored = await storeUpload(file);
    if (!stored) return { error: "Salah satu foto tidak bisa dipakai. Pilih gambar JPG atau PNG." };
    srcs.push(stored.src);
  }
  return { srcs };
}

function keptRefs(form: FormData) {
  return String(form.get("refs") ?? "")
    .split(/\s+/)
    .map((item) => item.trim())
    .filter((item) => item.startsWith("/works/") || item.startsWith("https://"))
    .slice(0, 5);
}

export async function handleStudioPost(request: Request) {
  const form = await request.formData();
  let intent = String(form.get("intent") ?? "create");
  let prompt = String(form.get("prompt") ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);
  let mode: Draft["mode"] = form.get("mode") === "video" ? "video" : "photo";
  let aspect: Aspect = isAspect(String(form.get("aspect") ?? "")) ? (String(form.get("aspect")) as Aspect) : "auto";
  let resolution: Resolution = isResolution(String(form.get("resolution") ?? "")) ? (String(form.get("resolution")) as Resolution) : "480p";
  let duration: 6 | 10 = String(form.get("duration")) === "10" ? 10 : 6;
  let audio = String(form.get("audio") ?? "1") !== "0";
  let refSrc = String(form.get("refSrc") ?? "");
  let startSrc = String(form.get("startSrc") ?? "");
  let endSrc = String(form.get("endSrc") ?? "");
  const galleryId = String(form.get("gallery") ?? "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
  let refs = keptRefs(form);
  const preview = String(form.get("preview") ?? "");
  const previewKind: Draft["previewKind"] = form.get("previewKind") === "video" ? "video" : form.get("previewKind") === "photo" ? "photo" : "";
  const previewVideo = String(form.get("previewVideo") ?? "");

  if (intent === "mode-video" || intent === "create-video") mode = "video";
  if (intent === "mode-photo" || intent === "create-photo") mode = "photo";
  if (intent.startsWith("aspect-")) {
    const next = intent.slice("aspect-".length);
    if (isAspect(next)) aspect = next;
  }
  if (intent === "res-480p" || intent === "res-720p") resolution = intent === "res-720p" ? "720p" : "480p";
  if (intent === "duration") duration = duration === 10 ? 6 : 10;
  if (intent === "audio") audio = !audio;

  const reference = await taken(form, "reference");
  const start = await taken(form, "start");
  const end = await taken(form, "end");
  const extra = await takenMany(form, "references");
  const failed = [reference, start, end, extra].find((item) => "error" in item && item.error);
  if (failed && "error" in failed && failed.error) {
    const draft = await saveDraft({ id: String(form.get("draft") ?? ""), prompt, mode, aspect, resolution, duration, audio, refSrc, startSrc, endSrc, refs, galleryId, preview, previewKind, previewVideo });
    return back(draft, failed.error);
  }
  if (reference.src) refSrc = reference.src;
  if (start.src) startSrc = start.src;
  if (end.src) endSrc = end.src;
  if (extra.srcs?.length) refs = [...refs, ...extra.srcs].slice(0, 5);
  if (intent.startsWith("drop-ref-")) {
    const index = Number(intent.slice("drop-ref-".length));
    if (index >= 0 && index < refs.length) {
      const removed = refs.splice(index, 1)[0];
      if (refSrc === removed) refSrc = refs[0] || "";
    }
  }
  if (!refSrc && refs[0]) refSrc = refs[0];
  if (intent === "drop-start") startSrc = "";
  if (intent === "drop-end") endSrc = "";

  const fields = { id: String(form.get("draft") ?? ""), prompt, mode, aspect, resolution, duration, audio, refSrc, startSrc, endSrc, refs, galleryId, preview, previewKind, previewVideo };

  if (intent === "rewrite") {
    if (!prompt) return back(await saveDraft(fields), "Tulis prompt dulu.");
    try {
      const result = await writePrompt({ data: { prompt, kind: mode } });
      if (result.ok) fields.prompt = result.prompt;
    } catch {
      return back(await saveDraft(fields), "Studio sedang sibuk. Coba sekali lagi.");
    }
  }

  const draft = await saveDraft(fields);
  if (intent === "create-photo" || intent === "create-video") intent = "create";
  if (intent !== "create") return back(draft);
  if (!prompt) return back(draft, "Tulis prompt dulu, lalu ketuk Buat.");

  const job: Job = {
    id: crypto.randomUUID(),
    requestId: "",
    kind: mode,
    prompt,
    requestedPrompt: prompt,
    rewritten: false,
    aspect,
    duration,
    resolution,
    audio,
    refSrc: refSrc || undefined,
    startSrc: startSrc || undefined,
    endSrc: endSrc || undefined,
    refs,
    galleryId: galleryId || undefined,
    createdAt: Date.now(),
    retried: false,
  };
  await saveJob(job);
  return go(job.galleryId ? `/album/${job.galleryId}` : "/");
}

export async function peekJob(id: string) {
  const job = await readJob(id);
  if (!job) return { pending: false as const, missing: true as const };
  if (job.workId) return { pending: false as const, workId: job.workId };
  const kind = job.kind ?? "video";
  return { pending: true as const, kind, label: kind === "photo" ? "Foto sedang dibuat" : "Video sedang dibuat" };
}

const busy = new Set<string>();

async function urls(paths: Array<string | undefined>) {
  const out: string[] = [];
  for (const path of paths) {
    if (!path || out.length >= 5) continue;
    const url = await localImage(path);
    if (url) out.push(url);
  }
  return out;
}

async function fail(job: Job, error: string, kind: "photo" | "video") {
  const draft = await saveDraft({
    id: crypto.randomUUID(),
    prompt: job.requestedPrompt || job.prompt,
    mode: kind,
    aspect: job.aspect,
    resolution: job.resolution,
    duration: job.duration,
    audio: job.audio,
    refSrc: job.refSrc || "",
    startSrc: job.startSrc || "",
    endSrc: job.endSrc || "",
    refs: job.refs ?? [],
    galleryId: job.galleryId || "",
    preview: job.refSrc || job.startSrc || "",
    previewKind: kind,
    previewVideo: "",
  });
  const href = `/buat?d=${draft.id}&e=${encodeURIComponent(error.slice(0, 160))}`;
  await saveJob({ ...job, error, editor: href });
  return { pending: false as const, error, href, kind };
}

export async function advanceJob(id: string) {
  const job = await readJob(id);
  if (!job) return { pending: false as const, missing: true as const };
  if (job.workId) return { pending: false as const, workId: job.workId };
  const kind = job.kind ?? (job.requestId ? "video" : "photo");
  const label = kind === "photo" ? "Foto sedang dibuat" : "Video sedang dibuat";
  if (job.error) return job.editor ? { pending: false as const, error: job.error, href: job.editor, kind } : fail(job, job.error, kind);
  if (!job.createdAt || Date.now() - job.createdAt > 180_000) return fail(job, STOP, kind);
  if (busy.has(job.id)) return { pending: true as const, kind, label };
  busy.add(job.id);

  try {
    if (kind === "photo") {
      const images = await urls(job.refs?.length ? job.refs : [job.refSrc]);
      const result = await createImage({ data: { prompt: job.prompt, aspect: job.aspect, images } });
      if (!result.ok || !result.remoteUrl) {
        const error = result.ok ? "Gagal. Foto tidak kembali. Ubah prompt lalu buat lagi." : result.error.startsWith("Gagal") ? result.error : `Gagal. ${result.error}`;
        return fail(job, error, kind);
      }
      const workId = crypto.randomUUID();
      const src = await saveRemote(result.remoteUrl, workId);
      await addWork({
        id: workId,
        kind: "photo",
        src,
        prompt: result.requestedPrompt,
        requestedPrompt: result.requestedPrompt,
        rewritten: result.rewritten,
        aspect: job.aspect,
        createdAt: Date.now(),
        refSrc: job.refSrc,
        refs: job.refs,
        galleryId: job.galleryId || workId,
      });
      await saveJob({ ...job, workId, rewritten: result.rewritten, prompt: result.requestedPrompt });
      return { pending: false as const, workId };
    }

    if (!job.requestId) {
      const image = await localImage(job.startSrc);
      const lastFrame = await localImage(job.endSrc);
      const references = await urls(job.refs ?? []);
      const started = await startVideo({
        data: { prompt: job.prompt, aspect: job.aspect, duration: job.duration, resolution: job.resolution, audio: job.audio, image, lastFrame, references },
      });
      if (!started.ok) {
        const error = started.error.startsWith("Gagal") ? started.error : `Gagal. ${started.error}`;
        return fail(job, error, "video");
      }
      await saveJob({ ...job, requestId: started.requestId, prompt: started.requestedPrompt, rewritten: started.rewritten });
      return { pending: true as const, kind: "video" as const, label: "Video sedang dibuat" };
    }

    let poll;
    try {
      poll = await pollVideo({ data: { requestId: job.requestId } });
    } catch {
      return { pending: true as const, kind: "video" as const, label: "Video sedang dibuat" };
    }
    if (poll.status === "failed" && poll.moderation) return fail(job, DENY, "video");
    if (poll.status === "pending") return { pending: true as const, kind: "video" as const, label: "Video sedang dibuat" };
    if (poll.status === "done") {
      const workId = crypto.randomUUID();
      const src = await saveRemote(poll.url, workId);
      await addWork({
        id: workId,
        kind: "video",
        src,
        poster: job.startSrc,
        prompt: job.prompt,
        requestedPrompt: job.requestedPrompt,
        rewritten: job.rewritten,
        aspect: job.aspect,
        createdAt: Date.now(),
        startSrc: job.startSrc,
        endSrc: job.endSrc,
        refSrc: job.refSrc,
        refs: job.refs,
        duration: job.duration,
        resolution: job.resolution,
        audio: job.audio,
        galleryId: job.galleryId || workId,
      });
      await saveJob({ ...job, workId });
      return { pending: false as const, workId };
    }
    return fail(job, STOP, "video");
  } catch {
    return fail(job, "Gagal. Studio sedang sibuk. Ubah prompt lalu buat lagi.", kind);
  } finally {
    busy.delete(job.id);
  }
}
