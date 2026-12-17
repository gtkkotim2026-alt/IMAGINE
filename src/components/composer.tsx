import { ArrowUp, Clapperboard, Image as ImageIcon, ImagePlus, Loader2, Lock, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { ASPECTS, type Aspect, type Resolution } from "@/lib/types";

type Props = {
  mode: "photo" | "video";
  onMode: (mode: "photo" | "video") => void;
  prompt: string;
  onPrompt: (value: string) => void;
  aspect: Aspect;
  onAspect: (aspect: Aspect) => void;
  resolution: Resolution;
  onResolution: (resolution: Resolution) => void;
  duration: 6 | 10;
  onDuration: (duration: 6 | 10) => void;
  audio: boolean;
  onAudio: (audio: boolean) => void;
  editSrc?: string;
  startSrc?: string;
  endSrc?: string;
  onUpload: (file: File) => void;
  onClearEdit: () => void;
  onPickStart: () => void;
  onPickEnd: () => void;
  onClearStart: () => void;
  onClearEnd: () => void;
  busy: boolean;
  agentBusy: boolean;
  onSend: () => void;
  onAgent: () => void;
  status: string | null;
  dock?: boolean;
};

export function Composer(props: Props) {
  const [aspectOpen, setAspectOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const placeholder =
    props.mode === "video"
      ? props.startSrc
        ? "Animasikan foto dengan prompt"
        : "Buat video"
      : props.editSrc
        ? "Edit foto"
        : "Buat foto";

  return (
    <div className={props.dock ? "relative z-10 px-3 pb-3" : "sheet-safe fixed inset-x-0 bottom-0 z-40 px-3"}>
      <div className="relative mx-auto flex max-w-lg flex-col gap-2">
        {props.status ? <p className="rounded-2xl bg-surface px-3 py-2 text-center text-sm text-fg">{props.status}</p> : null}
        {props.mode === "video" ? (
          <div className="flex gap-2 overflow-x-auto">
            {(["480p", "720p"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => props.onResolution(value)}
                className={
                  "h-11 shrink-0 rounded-full px-4 text-sm font-medium " +
                  (props.resolution === value ? "bg-fg text-bg" : "bg-surface text-fg")
                }
              >
                {value}
              </button>
            ))}
            <button type="button" disabled className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-surface px-4 text-sm text-muted">
              <Lock className="size-3.5" />
              1080p
            </button>
            <button
              type="button"
              onClick={() => props.onDuration(props.duration === 6 ? 10 : 6)}
              className="h-11 shrink-0 rounded-full bg-surface px-4 text-sm font-medium text-fg"
            >
              {props.duration}s
            </button>
            <button
              type="button"
              onClick={() => props.onAudio(!props.audio)}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-surface px-4 text-sm text-fg"
            >
              {props.audio ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              {props.audio ? "On" : "Off"}
            </button>
          </div>
        ) : null}
        {props.mode === "video" ? (
          <div className="grid grid-cols-2 gap-2">
            <RefChip label="Awal" src={props.startSrc} onPick={props.onPickStart} onClear={props.onClearStart} />
            <RefChip label="Akhir" src={props.endSrc} onPick={props.onPickEnd} onClear={props.onClearEnd} />
          </div>
        ) : props.editSrc ? (
          <button type="button" onClick={props.onClearEdit} className="flex items-center gap-2 self-start rounded-full bg-surface py-1 pr-3 pl-1 text-sm text-fg">
            <img src={props.editSrc} alt="" className="size-8 rounded-full object-cover" />
            Referensi foto
          </button>
        ) : null}
        <div className="rounded-sheet bg-surface p-3">
          <div className="flex items-end gap-2">
            <textarea
              value={props.prompt}
              onChange={(event) => props.onPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  props.onSend();
                }
              }}
              rows={2}
              placeholder={placeholder}
              className="min-w-0 flex-1 resize-none bg-transparent text-base text-fg outline-none placeholder:text-muted"
            />
            <button
              type="button"
              onClick={props.onSend}
              disabled={props.busy || props.agentBusy || props.prompt.trim().length === 0}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-fg text-bg disabled:opacity-40"
            >
              {props.busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}
              <span className="sr-only">Kirim</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-chip text-fg">
              <ImagePlus className="size-5" />
              <span className="sr-only">Tambah referensi</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) props.onUpload(file);
                }}
              />
            </label>
            <div className="relative">
              <button type="button" onClick={() => setAspectOpen((open) => !open)} className="h-11 rounded-full bg-chip px-3 text-sm font-medium text-fg">
                {props.aspect === "auto" ? "Auto" : props.aspect}
              </button>
              {aspectOpen ? (
                <div className="absolute bottom-14 left-0 z-10 w-40 rounded-2xl bg-surface-2 p-1.5">
                  {ASPECTS.map((aspect) => (
                    <button
                      key={aspect}
                      type="button"
                      onClick={() => {
                        props.onAspect(aspect);
                        setAspectOpen(false);
                      }}
                      className="flex h-11 w-full items-center justify-between rounded-xl px-3 text-sm text-fg"
                    >
                      {aspect === "auto" ? "Auto" : aspect}
                      {props.aspect === aspect ? <span>✓</span> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex h-11 items-center rounded-full bg-chip p-1">
              <button
                type="button"
                aria-pressed={props.mode === "photo"}
                onClick={() => props.onMode("photo")}
                className={"grid size-9 place-items-center rounded-full " + (props.mode === "photo" ? "bg-fg text-bg" : "text-fg")}
              >
                <ImageIcon className="size-4" />
                <span className="sr-only">Foto</span>
              </button>
              <button
                type="button"
                aria-pressed={props.mode === "video"}
                onClick={() => props.onMode("video")}
                className={"grid size-9 place-items-center rounded-full " + (props.mode === "video" ? "bg-fg text-bg" : "text-fg")}
              >
                <Clapperboard className="size-4" />
                <span className="sr-only">Video</span>
              </button>
            </div>
            <button type="button" onClick={() => setNoteOpen((open) => !open)} className="h-11 shrink-0 rounded-full bg-chip px-3 text-sm font-medium text-signal">
              Aman
            </button>
            <button
              type="button"
              onClick={props.onAgent}
              disabled={props.agentBusy || props.busy}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-chip px-3 text-sm text-fg disabled:opacity-50"
            >
              {props.agentBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Agent
            </button>
          </div>
          {noteOpen ? (
            <p className="mt-2 text-sm text-pretty text-muted">
              Kalau prompt kena moderasi, Kilau langsung menulis prompt baru yang aman. Foto dan video tetap jadi.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function RefChip(props: { label: string; src?: string; onPick: () => void; onClear: () => void }) {
  return (
    <div className="flex h-14 items-center gap-2 rounded-2xl bg-surface px-2">
      <button type="button" onClick={props.onPick} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        {props.src ? (
          <img src={props.src} alt="" className="size-10 rounded-lg object-cover" />
        ) : (
          <span className="grid size-10 place-items-center rounded-lg bg-chip text-xs text-muted">+</span>
        )}
        <span className="min-w-0">
          <span className="block text-xs text-muted">{props.label}</span>
          <span className="block truncate text-sm text-fg">{props.src ? "Ganti foto" : "Pilih foto"}</span>
        </span>
      </button>
      {props.src ? (
        <button type="button" onClick={props.onClear} className="px-2 text-sm text-muted">
          Hapus
        </button>
      ) : null}
    </div>
  );
}
