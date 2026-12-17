import { Play, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useResolvedSrc } from "@/components/still";
import type { MediaItem } from "@/lib/types";

export function Viewer(props: { item: MediaItem; onClose: () => void; onRepeat: () => void; busy: boolean; children: ReactNode }) {
  const { item, onClose } = props;
  const [playing, setPlaying] = useState(item.kind !== "video");

  useEffect(() => {
    setPlaying(item.kind !== "video");
  }, [item.id, item.kind]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const posterSrc = item.poster || item.startSrc;
  const poster = useResolvedSrc(posterSrc);
  const videoSrc = useResolvedSrc(item.src);
  const photoSrc = useResolvedSrc(item.src);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg">
      <div className="flex items-center justify-between px-3 pt-3">
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-surface text-fg" aria-label="Tutup">
          <X className="size-5" />
        </button>
        <p className="text-sm text-muted">{item.kind === "video" ? "Video" : "Foto"}</p>
        <button
          type="button"
          onClick={props.onRepeat}
          disabled={props.busy}
          className="h-11 rounded-full bg-fg px-4 text-sm font-medium text-bg disabled:opacity-40"
        >
          Ulangi
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-4 py-3">
        {item.kind === "video" && !playing ? (
          <button type="button" onClick={() => setPlaying(true)} className="relative w-full max-w-lg">
            {poster ? (
              <img src={poster} alt="" width={480} height={640} decoding="async" className="media-frame pointer-events-none w-full rounded-3xl object-contain" />
            ) : (
              <span className="media-frame grid aspect-[3/4] w-full place-items-center rounded-3xl bg-surface text-sm text-muted">Video</span>
            )}
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-16 place-items-center rounded-full bg-fg text-bg">
                <Play className="size-7 fill-current" />
              </span>
            </span>
          </button>
        ) : item.kind === "video" ? (
          <video
            key={item.src}
            src={videoSrc}
            poster={poster}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="media-frame w-full max-w-lg rounded-3xl bg-surface object-contain"
          />
        ) : (
          <img src={photoSrc} alt={item.prompt} width={480} height={640} decoding="async" className="media-frame w-full max-w-lg rounded-3xl object-contain" />
        )}
        {item.kind === "video" ? (
          <div className="grid w-full max-w-lg grid-cols-2 gap-2">
            <Frame label="Awal" src={item.startSrc} />
            <Frame label="Akhir" src={item.endSrc} />
          </div>
        ) : (
          <div className="w-full max-w-lg">
            <Frame label="Referensi" src={item.refSrc || item.src} />
          </div>
        )}
        <p className="max-w-lg text-center text-sm text-pretty text-fg">{item.prompt}</p>
        {item.rewritten ? <p className="max-w-lg text-center text-sm text-signal">Prompt ditulis ulang agar hasilnya jadi.</p> : null}
      </div>
      {props.children}
    </div>
  );
}

function Frame(props: { label: string; src?: string }) {
  const url = useResolvedSrc(props.src);
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-surface p-2">
      {url ? (
        <img src={url} alt="" className="h-14 w-11 rounded-lg object-cover" />
      ) : (
        <span className="grid h-14 w-11 place-items-center rounded-lg bg-chip text-xs text-muted">—</span>
      )}
      <span>
        <span className="block text-xs text-muted">Referensi</span>
        <span className="block text-sm font-medium text-fg">{props.label}</span>
      </span>
    </div>
  );
}
