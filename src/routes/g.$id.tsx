import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Composer } from "@/components/composer";
import { Viewer } from "@/components/viewer";
import { createImage, pollVideo, startVideo, writePrompt } from "@/lib/imagine.functions";
import { asImageUrl, fileToJpeg } from "@/lib/images";
import { mediaFor, mergeGalleries, useHydrated, useStudio } from "@/lib/store";
import type { Aspect, MediaItem, Resolution } from "@/lib/types";

export const Route = createFileRoute("/g/$id")({ component: GalleryPage });

type Filter = "semua" | "foto" | "video";
type Job = {
  prompt: string;
  requestedPrompt: string;
  rewritten: boolean;
  startSrc?: string;
  endSrc?: string;
  retried: boolean;
  aspect: Aspect;
  duration: 6 | 10;
  resolution: Resolution;
  audio: boolean;
};

function GalleryPage() {
  const { id } = Route.useParams();
  const ready = useHydrated();
  const navigate = useNavigate();
  const userGalleries = useStudio((state) => state.galleries);
  const userMedia = useStudio((state) => state.media);
  const addMedia = useStudio((state) => state.addMedia);
  const removeMedia = useStudio((state) => state.removeMedia);
  const removeGallery = useStudio((state) => state.removeGallery);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const gallery = mergeGalleries(userGalleries, ready).find((item) => item.id === id);
  const items = mediaFor(id, userMedia, ready);
  const owned = ready && userGalleries.some((item) => item.id === id);

  const [filter, setFilter] = useState<Filter>("semua");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("auto");
  const [resolution, setResolution] = useState<Resolution>("480p");
  const [duration, setDuration] = useState<6 | 10>(6);
  const [audio, setAudio] = useState(true);
  const [editSrc, setEditSrc] = useState<string | undefined>();
  const [startSrc, setStartSrc] = useState<string | undefined>();
  const [endSrc, setEndSrc] = useState<string | undefined>();
  const [pick, setPick] = useState<null | "start" | "end">(null);
  const [busy, setBusy] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState<Job | null>(null);

  const visible = items.filter((item) => {
    if (pick) return item.kind === "photo";
    if (filter === "foto") return item.kind === "photo";
    if (filter === "video") return item.kind === "video";
    return true;
  });
  const viewer = items.find((item) => item.id === viewerId) ?? null;

  function openItem(item: MediaItem) {
    if (pick) {
      if (item.kind !== "photo") return;
      if (pick === "start") setStartSrc(item.src);
      else setEndSrc(item.src);
      setPick(null);
      setMode("video");
      return;
    }
    if (selecting) {
      setSelected((current) => (current.includes(item.id) ? current.filter((value) => value !== item.id) : [...current, item.id]));
      return;
    }
    setViewerId(item.id);
    setPrompt(item.prompt);
    setAspect(item.aspect);
    if (item.kind === "video") {
      setMode("video");
      setStartSrc(item.startSrc);
      setEndSrc(item.endSrc);
      setEditSrc(undefined);
      if (item.duration) setDuration(item.duration);
      if (item.resolution) setResolution(item.resolution);
      if (typeof item.audio === "boolean") setAudio(item.audio);
    } else {
      setMode("photo");
      setStartSrc(undefined);
      setEndSrc(undefined);
      setEditSrc(item.refSrc || item.src);
    }
  }

  async function onUpload(file: File) {
    try {
      const url = await fileToJpeg(file);
      if (mode === "video") {
        if (!startSrc) setStartSrc(url);
        else setEndSrc(url);
      } else {
        setMode("photo");
        setEditSrc(url);
      }
    } catch {
      setStatus("Gambar tidak terbaca. Coba file lain.");
    }
  }

  async function onAgent() {
    const requested = prompt.trim();
    if (agentBusy) return;
    if (!requested) {
      setStatus("Tulis prompt dulu.");
      return;
    }
    setAgentBusy(true);
    setStatus(null);
    try {
      const result = await writePrompt({ data: { prompt: requested, kind: mode } });
      if (!result.ok) setStatus(result.error);
      else setPrompt(result.prompt);
    } catch {
      setStatus("Studio sedang sibuk. Coba sekali lagi.");
    } finally {
      setAgentBusy(false);
    }
  }

  async function watch(requestId: string, job: Job) {
    for (let attempt = 0; attempt < 70; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (!alive.current) return;
      let poll;
      try {
        poll = await pollVideo({ data: { requestId } });
      } catch {
        continue;
      }
      if (!alive.current) return;
      if (poll.status === "pending") continue;
      if (poll.status === "done") {
        const item: MediaItem = {
          id: crypto.randomUUID(),
          galleryId: id,
          kind: "video",
          src: poll.url,
          poster: job.startSrc,
          startSrc: job.startSrc,
          endSrc: job.endSrc,
          prompt: job.prompt,
          requestedPrompt: job.requestedPrompt,
          rewritten: job.rewritten,
          aspect: job.aspect,
          createdAt: Date.now(),
          duration: job.duration,
          resolution: job.resolution,
          audio: job.audio,
        };
        addMedia(item);
        setPending(null);
        setViewerId(item.id);
        setStatus(job.rewritten ? "Prompt ditulis ulang. Video tetap dibuat." : null);
        return;
      }
      if (poll.moderation && !job.retried) {
        try {
          const image = job.startSrc ? await asImageUrl(job.startSrc) : undefined;
          const lastFrame = job.endSrc ? await asImageUrl(job.endSrc) : undefined;
          const again = await startVideo({
            data: {
              prompt: job.requestedPrompt,
              aspect: job.aspect,
              duration: job.duration,
              resolution: job.resolution,
              audio: job.audio,
              image,
              lastFrame,
              forceSafe: true,
            },
          });
          if (again.ok) {
            setPrompt(again.prompt);
            setStatus("Prompt ditulis ulang. Video tetap dibuat.");
            await watch(again.requestId, { ...job, prompt: again.prompt, rewritten: true, retried: true });
            return;
          }
        } catch {
          /* fall through */
        }
      }
      setPending(null);
      setStatus("Studio sedang sibuk. Coba sekali lagi.");
      return;
    }
    setPending(null);
    setStatus("Video butuh waktu lebih lama. Coba kirim lagi.");
  }

  async function run(input: {
    mode: "photo" | "video";
    prompt: string;
    aspect: Aspect;
    editSrc?: string;
    startSrc?: string;
    endSrc?: string;
    duration: 6 | 10;
    resolution: Resolution;
    audio: boolean;
  }) {
    const requested = input.prompt.trim();
    if (!requested || busy || pending) return;
    setMode(input.mode);
    setPrompt(requested);
    setAspect(input.aspect);
    setEditSrc(input.editSrc);
    setStartSrc(input.startSrc);
    setEndSrc(input.endSrc);
    setDuration(input.duration);
    setResolution(input.resolution);
    setAudio(input.audio);
    setBusy(true);
    setStatus(null);
    try {
      if (input.mode === "photo") {
        const image = input.editSrc ? await asImageUrl(input.editSrc) : undefined;
        const result = await createImage({ data: { prompt: requested, aspect: input.aspect, image } });
        if (!result.ok) {
          setStatus(result.error);
          return;
        }
        const item: MediaItem = {
          id: crypto.randomUUID(),
          galleryId: id,
          kind: "photo",
          src: result.remoteUrl || (result.base64 ? `data:${result.mime};base64,${result.base64}` : ""),
          refSrc: input.editSrc,
          prompt: result.prompt,
          requestedPrompt: result.requestedPrompt,
          rewritten: result.rewritten,
          aspect: input.aspect,
          createdAt: Date.now(),
        };
        addMedia(item);
        setPrompt(result.prompt);
        setEditSrc(input.editSrc || item.src);
        setViewerId(item.id);
        setStatus(result.rewritten ? "Prompt ditulis ulang. Foto tetap dibuat." : null);
        return;
      }
      const image = input.startSrc ? await asImageUrl(input.startSrc) : undefined;
      const lastFrame = input.endSrc ? await asImageUrl(input.endSrc) : undefined;
      const started = await startVideo({
        data: {
          prompt: requested,
          aspect: input.aspect,
          duration: input.duration,
          resolution: input.resolution,
          audio: input.audio,
          image,
          lastFrame,
        },
      });
      if (!started.ok) {
        setStatus(started.error);
        return;
      }
      const job: Job = {
        prompt: started.prompt,
        requestedPrompt: started.requestedPrompt,
        rewritten: started.rewritten,
        startSrc: input.startSrc,
        endSrc: input.endSrc,
        retried: false,
        aspect: input.aspect,
        duration: input.duration,
        resolution: input.resolution,
        audio: input.audio,
      };
      setPrompt(started.prompt);
      setPending(job);
      setStatus(started.rewritten ? "Prompt ditulis ulang. Video sedang dibuat…" : "Video sedang dibuat…");
      void watch(started.requestId, job);
    } catch {
      setStatus("Studio sedang sibuk. Coba sekali lagi.");
    } finally {
      setBusy(false);
    }
  }

  function onSend() {
    void run({ mode, prompt, aspect, editSrc, startSrc, endSrc, duration, resolution, audio });
  }

  function onRepeat(item: MediaItem) {
    if (item.kind === "video") {
      void run({
        mode: "video",
        prompt: item.prompt,
        aspect: item.aspect,
        startSrc: item.startSrc,
        endSrc: item.endSrc,
        duration: item.duration ?? 6,
        resolution: item.resolution ?? "480p",
        audio: item.audio ?? true,
      });
      return;
    }
    void run({
      mode: "photo",
      prompt: item.prompt,
      aspect: item.aspect,
      editSrc: item.refSrc || item.src,
      duration,
      resolution,
      audio,
    });
  }

  const composer = (
    <Composer
      mode={mode}
      onMode={setMode}
      prompt={prompt}
      onPrompt={setPrompt}
      aspect={aspect}
      onAspect={setAspect}
      resolution={resolution}
      onResolution={setResolution}
      duration={duration}
      onDuration={setDuration}
      audio={audio}
      onAudio={setAudio}
      editSrc={editSrc}
      startSrc={startSrc}
      endSrc={endSrc}
      onUpload={(file) => void onUpload(file)}
      onClearEdit={() => setEditSrc(undefined)}
      onPickStart={() => {
        setViewerId(null);
        setMode("video");
        setPick("start");
      }}
      onPickEnd={() => {
        setViewerId(null);
        setMode("video");
        setPick("end");
      }}
      onClearStart={() => setStartSrc(undefined)}
      onClearEnd={() => setEndSrc(undefined)}
      busy={busy || Boolean(pending)}
      agentBusy={agentBusy}
      onSend={onSend}
      onAgent={() => void onAgent()}
      status={status}
      dock={Boolean(viewer)}
    />
  );

  if (!gallery) {
    if (!ready) {
      return (
        <main className="min-h-screen bg-bg px-4 pt-4">
          <p className="text-sm text-muted">Membuka galeri…</p>
        </main>
      );
    }
    return (
      <main className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <p className="text-lg font-semibold">Galeri tidak ditemukan</p>
          <Link to="/" className="mt-3 inline-flex h-11 items-center text-sm text-muted">
            Kembali ke galeri
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg">
      <header className="sticky top-0 z-20 bg-bg/90 px-3 pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Link to="/" aria-label="Tutup" className="grid size-11 place-items-center rounded-full bg-surface text-fg">
            <X className="size-5" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-center text-base font-semibold">{gallery.title}</h1>
          <button
            type="button"
            onClick={() => {
              setSelecting((value) => !value);
              setSelected([]);
              setPick(null);
            }}
            className="h-11 rounded-full bg-surface px-4 text-sm font-medium text-fg"
          >
            {selecting ? "Batal" : "Pilih"}
          </button>
        </div>
        <div className="mx-auto mt-3 flex max-w-5xl flex-wrap gap-2 pb-3">
          {(["semua", "foto", "video"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={"h-11 rounded-full px-4 text-sm capitalize " + (filter === value ? "bg-fg text-bg" : "bg-surface text-muted")}
            >
              {value}
            </button>
          ))}
          {owned ? (
            <button
              type="button"
              onClick={() => {
                removeGallery(id);
                void navigate({ to: "/" });
              }}
              className="ml-auto h-11 rounded-full px-3 text-sm text-signal"
            >
              Hapus galeri
            </button>
          ) : null}
        </div>
      </header>
      {pick ? (
        <p className="mx-auto max-w-5xl px-4 pb-2 text-sm text-fg">
          Pilih foto untuk frame {pick === "start" ? "awal" : "akhir"}.{" "}
          <button type="button" className="text-muted" onClick={() => setPick(null)}>
            Batal
          </button>
        </p>
      ) : null}
      <section className="grid-pad mx-auto grid max-w-5xl grid-cols-2 gap-1.5 px-1.5 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
        {pending ? (
          <article className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface">
            {pending.startSrc ? <img src={pending.startSrc} alt="" className="h-full w-full object-cover opacity-60" /> : null}
            <p className="absolute inset-0 grid place-items-center px-3 text-center text-sm font-medium text-fg">Video sedang dibuat…</p>
          </article>
        ) : null}
        {visible.map((item) => {
          const thumb = item.kind === "video" ? item.poster || item.startSrc || "" : item.src;
          const active = selected.includes(item.id);
          return (
            <button key={item.id} type="button" onClick={() => openItem(item)} className="tile relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface text-left">
              {thumb ? (
                <img src={thumb} alt="" width={360} height={480} loading="lazy" decoding="async" className="pointer-events-none h-full w-full object-cover" />
              ) : null}
              {item.kind === "video" ? (
                <>
                  <span className="pointer-events-none absolute bottom-2 left-2 grid size-9 place-items-center rounded-full bg-fg text-bg">
                    <Play className="size-4 fill-current" />
                  </span>
                  <span className="pointer-events-none absolute right-2 bottom-2 flex">
                    {item.startSrc ? <img src={item.startSrc} alt="" width={32} height={32} loading="lazy" decoding="async" className="size-8 rounded-md object-cover ring-2 ring-bg" /> : null}
                    {item.endSrc ? <img src={item.endSrc} alt="" width={32} height={32} loading="lazy" decoding="async" className="-ml-2 size-8 rounded-md object-cover ring-2 ring-bg" /> : null}
                  </span>
                </>
              ) : null}
              {selecting ? (
                <span className={"absolute top-2 right-2 grid size-7 place-items-center rounded-full " + (active ? "bg-fg text-bg" : "bg-bg/60 text-fg")}>
                  {active ? <Check className="size-4" /> : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </section>
      {visible.length === 0 && !pending ? <p className="px-6 text-center text-sm text-pretty text-muted">Galeri ini masih kosong. Tulis prompt di bawah.</p> : null}
      {selecting ? (
        <div className="sheet-safe fixed inset-x-0 bottom-0 z-40 px-3">
          <div className="mx-auto flex max-w-lg gap-2">
            <button
              type="button"
              disabled={selected.length !== 1}
              onClick={() => {
                const item = items.find((entry) => entry.id === selected[0] && entry.kind === "photo");
                if (!item) return;
                setStartSrc(item.src);
                setMode("video");
                setSelecting(false);
                setSelected([]);
              }}
              className="h-12 flex-1 rounded-full bg-surface text-sm text-fg disabled:opacity-40"
            >
              Jadikan awal
            </button>
            <button
              type="button"
              disabled={selected.length !== 1}
              onClick={() => {
                const item = items.find((entry) => entry.id === selected[0] && entry.kind === "photo");
                if (!item) return;
                setEndSrc(item.src);
                setMode("video");
                setSelecting(false);
                setSelected([]);
              }}
              className="h-12 flex-1 rounded-full bg-surface text-sm text-fg disabled:opacity-40"
            >
              Jadikan akhir
            </button>
            <button
              type="button"
              onClick={() => {
                const own = selected.filter((value) => !value.startsWith("seed-"));
                if (own.length === 0) {
                  setStatus("Karya bawaan tidak bisa dihapus.");
                  return;
                }
                removeMedia(own);
                setSelected([]);
                setSelecting(false);
              }}
              className="h-12 rounded-full bg-fg px-4 text-sm font-medium text-bg"
            >
              Hapus
            </button>
          </div>
        </div>
      ) : viewer ? (
        <Viewer item={viewer} busy={busy || Boolean(pending)} onRepeat={() => onRepeat(viewer)} onClose={() => setViewerId(null)}>
          {composer}
        </Viewer>
      ) : (
        composer
      )}
    </main>
  );
}
