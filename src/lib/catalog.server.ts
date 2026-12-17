import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Aspect, Resolution } from "@/lib/types";

export type Work = {
  id: string;
  kind: "photo" | "video";
  src: string;
  poster?: string;
  prompt: string;
  requestedPrompt: string;
  rewritten: boolean;
  aspect: Aspect;
  createdAt: number;
  startSrc?: string;
  endSrc?: string;
  refSrc?: string;
  refs?: string[];
  galleryId?: string;
  duration?: 6 | 10;
  resolution?: Resolution;
  audio?: boolean;
};

export type Draft = {
  id: string;
  prompt: string;
  mode: "photo" | "video";
  aspect: Aspect;
  resolution: Resolution;
  duration: 6 | 10;
  audio: boolean;
  refSrc: string;
  startSrc: string;
  endSrc: string;
  refs: string[];
  galleryId: string;
  preview: string;
  previewKind: "" | "photo" | "video";
  previewVideo: string;
};

export type Job = {
  id: string;
  requestId: string;
  kind?: "photo" | "video";
  prompt: string;
  requestedPrompt: string;
  rewritten: boolean;
  aspect: Aspect;
  duration: 6 | 10;
  resolution: Resolution;
  audio: boolean;
  refSrc?: string;
  startSrc?: string;
  endSrc?: string;
  refs?: string[];
  galleryId?: string;
  createdAt?: number;
  workId?: string;
  error?: string;
  editor?: string;
  retried: boolean;
};

export type GalleryCard = {
  id: string;
  title: string;
  cover: string;
  kind: "photo" | "video";
  count: number;
  updatedAt: number;
};

const dataDir = path.join(process.cwd(), "data");
const publicDir = path.join(process.cwd(), "public", "works");
const indexPath = path.join(dataDir, "works.json");

function cleanId(id: string) {
  return id.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
}

export async function readWorks(): Promise<Work[]> {
  try {
    const raw = await readFile(indexPath, "utf8");
    const parsed = JSON.parse(raw) as Work[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function readWork(id: string) {
  const key = cleanId(id);
  const works = await readWorks();
  return works.find((item) => item.id === key) ?? null;
}

export async function addWork(work: Work) {
  const works = await readWorks();
  works.unshift(work);
  await mkdir(dataDir, { recursive: true });
  await writeFile(indexPath, JSON.stringify(works.slice(0, 200)));
}

export function emptyDraft(): Draft {
  return {
    id: "",
    prompt: "",
    mode: "photo",
    aspect: "auto",
    resolution: "480p",
    duration: 6,
    audio: true,
    refSrc: "",
    startSrc: "",
    endSrc: "",
    refs: [],
    galleryId: "",
    preview: "",
    previewKind: "",
    previewVideo: "",
  };
}

export async function readDraft(id: string): Promise<Draft> {
  const key = cleanId(id);
  if (!key) return emptyDraft();
  try {
    const raw = await readFile(path.join(dataDir, "drafts", `${key}.json`), "utf8");
    const parsed = JSON.parse(raw) as Draft;
    return { ...emptyDraft(), ...parsed, id: key };
  } catch {
    return emptyDraft();
  }
}

export async function saveDraft(draft: Draft) {
  const id = cleanId(draft.id) || crypto.randomUUID();
  const next = { ...draft, id };
  await mkdir(path.join(dataDir, "drafts"), { recursive: true });
  await writeFile(path.join(dataDir, "drafts", `${id}.json`), JSON.stringify(next));
  return next;
}

export async function listOpenJobs(): Promise<Job[]> {
  try {
    const names = await readdir(path.join(dataDir, "jobs"));
    const jobs: Job[] = [];
    for (const name of names) {
      if (!name.endsWith(".json")) continue;
      try {
        const job = JSON.parse(await readFile(path.join(dataDir, "jobs", name), "utf8")) as Job;
        if (!job.workId && !job.error) jobs.push(job);
      } catch {
        /* skip a broken job file */
      }
    }
    return jobs.reverse();
  } catch {
    return [];
  }
}

export async function readJob(id: string): Promise<Job | null> {
  const key = cleanId(id);
  if (!key) return null;
  try {
    const raw = await readFile(path.join(dataDir, "jobs", `${key}.json`), "utf8");
    return JSON.parse(raw) as Job;
  } catch {
    return null;
  }
}

export async function saveJob(job: Job) {
  await mkdir(path.join(dataDir, "jobs"), { recursive: true });
  await writeFile(path.join(dataDir, "jobs", `${job.id}.json`), JSON.stringify(job));
}

export async function saveRemote(url: string, id: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 32 || buf.length > 14_000_000) return url;
    const mime = res.headers.get("content-type") || "";
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("mp4") ? "mp4" : mime.includes("webm") ? "webm" : "jpg";
    await mkdir(publicDir, { recursive: true });
    await writeFile(path.join(publicDir, `${id}.${ext}`), buf);
    return `/works/${id}.${ext}`;
  } catch {
    return url;
  }
}

export async function storeUpload(file: File) {
  if (!file.size || file.size > 12_000_000) return null;
  if (file.type && !file.type.startsWith("image/")) return null;
  const id = crypto.randomUUID();
  const dir = await mkdtemp(path.join(tmpdir(), "kilau-"));
  const input = path.join(dir, "in.bin");
  const output = path.join(publicDir, `${id}.jpg`);
  try {
    await mkdir(publicDir, { recursive: true });
    await writeFile(input, Buffer.from(await file.arrayBuffer()));
    const ok = await new Promise<boolean>((resolve) => {
      const child = spawn(
        "ffmpeg",
        ["-y", "-i", input, "-vf", "scale=1024:1024:force_original_aspect_ratio=decrease", "-q:v", "5", output],
        { stdio: "ignore" },
      );
      child.on("error", () => resolve(false));
      child.on("close", (code) => resolve(code === 0));
    });
    if (!ok) return null;
    const buf = await readFile(output);
    if (buf.length < 32 || buf.length > 1_800_000) return null;
    return { dataUrl: `data:image/jpeg;base64,${buf.toString("base64")}`, src: `/works/${id}.jpg` };
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function localImage(src?: string) {
  if (!src) return undefined;
  if (src.startsWith("data:")) return src;
  if (src.startsWith("https://")) return src;
  if (!src.startsWith("/works/")) return undefined;
  try {
    const buf = await readFile(path.join(publicDir, path.basename(src)));
    if (buf.length > 1_800_000) return undefined;
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return undefined;
  }
}

function galleryKey(work: Work, bySrc: Map<string, Work>, seen = new Set<string>()): string {
  if (work.galleryId) return work.galleryId;
  if (seen.has(work.id)) return work.id;
  seen.add(work.id);
  const parent = bySrc.get(work.startSrc || work.refSrc || "");
  if (parent && parent.id !== work.id) return galleryKey(parent, bySrc, seen);
  return work.id;
}

export async function listGalleries(): Promise<GalleryCard[]> {
  const works = await readWorks();
  const bySrc = new Map(works.map((item) => [item.src, item]));
  const groups = new Map<string, Work[]>();
  for (const work of works) {
    const key = galleryKey(work, bySrc);
    groups.set(key, [...(groups.get(key) ?? []), work]);
  }
  return [...groups.entries()]
    .map(([id, items]) => {
      const latest = [...items].sort((a, b) => b.createdAt - a.createdAt)[0];
      const title = (latest.requestedPrompt || latest.prompt || "Galeri").replace(/\s+/g, " ").trim();
      return {
        id,
        title: title.slice(0, 80),
        cover: latest.kind === "video" ? latest.poster || latest.startSrc || latest.src : latest.src,
        kind: latest.kind,
        count: items.length,
        updatedAt: latest.createdAt,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function galleryOf(id: string) {
  const works = await readWorks();
  const bySrc = new Map(works.map((item) => [item.src, item]));
  const current = works.find((item) => item.id === cleanId(id));
  if (!current) return { id: cleanId(id), items: [] as Work[] };
  const key = galleryKey(current, bySrc);
  const items = works.filter((item) => galleryKey(item, bySrc) === key).sort((a, b) => a.createdAt - b.createdAt);
  return { id: key, items };
}

export async function readGallery(id: string): Promise<Work[]> {
  const key = cleanId(id);
  const works = await readWorks();
  const bySrc = new Map(works.map((item) => [item.src, item]));
  return works.filter((item) => galleryKey(item, bySrc) === key).sort((a, b) => a.createdAt - b.createdAt);
}
