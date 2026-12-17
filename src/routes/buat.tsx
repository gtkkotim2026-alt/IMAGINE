import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp, Clapperboard, Image as ImageIcon, ImagePlus, Sparkles } from "lucide-react";
import { getComposer } from "@/lib/catalog.functions";
import { ASPECTS } from "@/lib/types";

export const Route = createFileRoute("/buat")({
  validateSearch: (search: Record<string, unknown>) => {
    const d = typeof search.d === "string" ? search.d.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40) : "";
    const dari = typeof search.dari === "string" ? search.dari.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40) : "";
    const e = typeof search.e === "string" ? search.e.slice(0, 180) : "";
    return { ...(d ? { d } : {}), ...(dari ? { dari } : {}), ...(e ? { e } : {}) };
  },
  loaderDeps: ({ search }) => ({ d: search.d ?? "", dari: search.dari ?? "" }),
  loader: ({ deps }) => getComposer({ data: { id: deps.d, dari: deps.dari } }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleStudioPost } = await import("@/lib/studio.server");
        return handleStudioPost(request);
      },
    },
  },
  component: CreatePage,
});

function CreatePage() {
  const draft = Route.useLoaderData();
  const { e } = Route.useSearch();
  const photo = draft.mode !== "video";

  return (
    <main className="mx-auto min-h-screen max-w-lg px-4 pt-4 pb-12">
      <div className="flex items-center justify-between">
        <a href="/" className="inline-flex h-11 items-center rounded-full bg-fg px-4 text-sm font-medium text-bg">
          Menu galeri
        </a>
        <p className="text-sm font-medium">{draft.preview ? "Ubah lagi" : "Buat baru"}</p>
      </div>
      {draft.previewVideo ? (
        <video src={draft.previewVideo} poster={draft.preview} controls playsInline className="mt-4 max-h-[42vh] w-full rounded-3xl bg-black object-contain" />
      ) : draft.preview ? (
        <img src={draft.preview} alt="" className="mt-4 max-h-[42vh] w-full rounded-3xl bg-surface object-contain" />
      ) : (
        <h1 className="mt-4 text-3xl font-semibold text-balance">Foto atau video baru</h1>
      )}
      {e ? <p className="mt-4 rounded-2xl bg-surface px-4 py-3 text-center text-sm text-fg">{e}</p> : null}
      <form className="mt-5 flex flex-col gap-4" method="post" action="/buat" encType="multipart/form-data">
        <input type="hidden" name="draft" value={draft.id} />
        <input type="hidden" name="mode" value={draft.mode} />
        <input type="hidden" name="aspect" value={draft.aspect} />
        <input type="hidden" name="resolution" value={draft.resolution} />
        <input type="hidden" name="duration" value={String(draft.duration)} />
        <input type="hidden" name="audio" value={draft.audio ? "1" : "0"} />
        <input type="hidden" name="refSrc" value={draft.refSrc} />
        <input type="hidden" name="startSrc" value={draft.startSrc} />
        <input type="hidden" name="endSrc" value={draft.endSrc} />
        <input type="hidden" name="refs" value={(draft.refs ?? []).join(" ")} />
        <input type="hidden" name="gallery" value={draft.galleryId} />
        <input type="hidden" name="preview" value={draft.preview} />
        <input type="hidden" name="previewKind" value={draft.previewKind} />
        <input type="hidden" name="previewVideo" value={draft.previewVideo} />
        <div className="grid grid-cols-2 rounded-full bg-surface p-1">
          <button
            type="submit"
            name="intent"
            value="mode-photo"
            className={"flex h-11 items-center justify-center gap-2 rounded-full text-sm font-medium " + (photo ? "bg-fg text-bg" : "text-muted")}
          >
            <ImageIcon className="size-4" />
            Foto
          </button>
          <button
            type="submit"
            name="intent"
            value="mode-video"
            className={"flex h-11 items-center justify-center gap-2 rounded-full text-sm font-medium " + (!photo ? "bg-fg text-bg" : "text-muted")}
          >
            <Clapperboard className="size-4" />
            Video
          </button>
        </div>
        <textarea
          name="prompt"
          defaultValue={draft.prompt}
          rows={5}
          placeholder={photo ? "Jelaskan foto yang ingin dibuat" : "Jelaskan gerakan videonya"}
          className="w-full resize-none rounded-3xl bg-surface px-4 py-4 text-base text-fg outline-none placeholder:text-muted"
        />
        <MultiPicker srcs={draft.refs ?? []} />
        {photo ? null : (
          <div className="grid grid-cols-2 gap-2">
            <Picker name="start" label="Frame awal" src={draft.startSrc} hint="Hanya frame pertama video." />
            <Picker name="end" label="Frame akhir" src={draft.endSrc} hint="Hanya frame terakhir video." />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {ASPECTS.map((aspect) => (
            <button
              key={aspect}
              type="submit"
              name="intent"
              value={`aspect-${aspect}`}
              className={"h-10 rounded-full px-3 text-sm " + (draft.aspect === aspect ? "bg-fg text-bg" : "bg-surface text-fg")}
            >
              {aspect === "auto" ? "Auto" : aspect}
            </button>
          ))}
        </div>
        {photo ? null : (
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="intent" value="res-480p" className={"h-10 rounded-full px-3 text-sm " + (draft.resolution === "480p" ? "bg-fg text-bg" : "bg-surface text-fg")}>
              480p
            </button>
            <button type="submit" name="intent" value="res-720p" className={"h-10 rounded-full px-3 text-sm " + (draft.resolution === "720p" ? "bg-fg text-bg" : "bg-surface text-fg")}>
              720p
            </button>
            <button type="submit" name="intent" value="duration" className="h-10 rounded-full bg-surface px-3 text-sm text-fg">
              {draft.duration} detik
            </button>
            <button type="submit" name="intent" value="audio" className="h-10 rounded-full bg-surface px-3 text-sm text-fg">
              Suara {draft.audio ? "nyala" : "mati"}
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <button type="submit" name="intent" value="rewrite" className="flex h-12 items-center gap-2 rounded-full bg-surface px-4 text-sm text-fg">
            <Sparkles className="size-4" />
            Rapikan
          </button>
          <button type="submit" name="intent" value="create" className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-fg text-sm font-medium text-bg">
            <ArrowUp className="size-4" />
            {photo ? "Buat foto" : "Buat video"}
          </button>
        </div>
      </form>
      <div id="kilau-busy" hidden className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg px-6 text-center">
        <p className="text-xs font-medium tracking-[0.22em] text-muted">KILAU</p>
        <h2 className="mt-3 text-3xl font-semibold">Sedang dibuat</h2>
        <p className="mt-3 max-w-xs text-sm text-pretty text-muted">Tunggu di halaman ini. Hasilnya akan terbuka sendiri.</p>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `document.querySelectorAll("form[action='/buat']").forEach(function(form){if(form.dataset.bound)return;form.dataset.bound="1";form.addEventListener("submit",function(event){var intent=event.submitter&&event.submitter.value;if(intent==="create"||intent==="create-photo"||intent==="create-video"){var busy=document.getElementById("kilau-busy");if(busy)busy.hidden=false;}});});function paintFiles(input){var files=input.files;var box=input.closest("[data-slot]");if(!box)return;var name=box.querySelector("[data-file-name]");var kept=box.querySelectorAll("[data-kept]").length;if(name)name.textContent=files&&files.length?files.length+" foto baru dipilih":(kept?kept+" foto sudah masuk":"Belum ada foto");var old=box.querySelector("[data-preview]");if(old)old.remove();if(!files||!files.length)return;var row=document.createElement("div");row.setAttribute("data-preview","");row.className="mt-3 flex gap-2 overflow-x-auto";Array.prototype.forEach.call(files,function(file,index){var fig=document.createElement("span");fig.className="grid shrink-0 gap-1";var img=document.createElement("img");img.alt="";img.className="h-20 w-16 rounded-xl object-cover";img.src=URL.createObjectURL(file);var btn=document.createElement("button");btn.type="button";btn.className="h-8 rounded-full bg-bg text-xs";btn.textContent="Hapus";btn.addEventListener("click",function(){var next=new DataTransfer();Array.prototype.forEach.call(input.files,function(item,i){if(i!==index)next.items.add(item);});input.files=next.files;paintFiles(input);});fig.appendChild(img);fig.appendChild(btn);row.appendChild(fig);});var anchor=box.querySelector("label");box.insertBefore(row,anchor||null);}document.querySelectorAll("input[type=file]").forEach(function(input){input.addEventListener("change",function(){paintFiles(input);});});`,
        }}
      />
    </main>
  );
}

function MultiPicker(props: { srcs: string[] }) {
  return (
    <div data-slot className="rounded-2xl bg-surface p-3">
      <span className="flex items-center gap-2 text-sm font-medium">
        <ImagePlus className="size-4" />
        Foto referensi
      </span>
      <span className="mt-1 block text-xs text-muted">Referensi model. Bukan frame awal atau akhir.</span>
      {props.srcs.length ? (
        <span className="mt-3 flex gap-2 overflow-x-auto">
          {props.srcs.map((src, index) => (
            <span key={src + index} data-kept className="grid shrink-0 gap-1">
              <img src={src} alt="" className="h-20 w-16 rounded-xl object-cover" />
              <button type="submit" name="intent" value={`drop-ref-${index}`} className="h-8 rounded-full bg-bg text-xs">
                Hapus
              </button>
            </span>
          ))}
        </span>
      ) : null}
      <span data-file-name className="mt-2 block text-xs text-muted">
        {props.srcs.length ? `${props.srcs.length} foto sudah masuk` : "Belum ada foto"}
      </span>
      <label className="mt-3 block text-sm text-fg">
        <input
          type="file"
          name="references"
          accept="image/*"
          multiple
          className="block w-full file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-fg file:px-4 file:text-sm file:font-medium file:text-bg"
        />
      </label>
    </div>
  );
}

function Picker(props: { name: string; label: string; src?: string; hint: string }) {
  const drop = props.name === "start" ? "drop-start" : "drop-end";
  return (
    <div data-slot className="rounded-2xl bg-surface p-3">
      <span className="flex items-center gap-2 text-sm font-medium">
        <ImagePlus className="size-4" />
        {props.label}
      </span>
      <span className="mt-1 block text-xs text-muted">{props.hint}</span>
      {props.src ? <img src={props.src} alt="" className="mt-3 h-36 w-full rounded-xl object-cover" /> : null}
      {props.src ? (
        <button type="submit" name="intent" value={drop} className="mt-2 h-8 rounded-full bg-bg px-3 text-xs">
          Hapus
        </button>
      ) : null}
      <span data-file-name className="mt-2 block text-xs text-muted">
        {props.src ? "Foto sudah masuk" : "Belum ada foto"}
      </span>
      <label className="mt-3 block text-sm text-fg">
        <input
          type="file"
          name={props.name}
          accept="image/*"
          className="block w-full file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-fg file:px-4 file:text-sm file:font-medium file:text-bg"
        />
      </label>
    </div>
  );
}
