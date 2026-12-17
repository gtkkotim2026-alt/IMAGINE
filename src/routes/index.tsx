import { createFileRoute } from "@tanstack/react-router";
import { Play, Plus } from "lucide-react";
import { Queue } from "@/components/queue";
import { getBoard } from "@/lib/catalog.functions";

export const Route = createFileRoute("/")({
  loader: () => getBoard(),
  component: Home,
});

function Home() {
  const { galleries, jobs } = Route.useLoaderData();

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pt-6 pb-16">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-muted">GALERI</p>
          <h1 className="text-4xl font-semibold">Kilau</h1>
          <p className="mt-1 text-sm text-muted">{galleries.length === 0 ? "Belum ada galeri" : `${galleries.length} galeri`}</p>
        </div>
        <a href="/buat" className="inline-flex h-12 items-center gap-2 rounded-full bg-fg px-4 text-sm font-medium text-bg">
          <Plus className="size-4" />
          Buat
        </a>
      </header>
      <Queue jobs={jobs} />
      {galleries.length === 0 && jobs.length === 0 ? (
        <a href="/buat" className="mt-8 flex min-h-72 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line bg-surface px-6 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-fg text-bg">
            <Plus className="size-7" />
          </span>
          <span className="text-lg font-medium">Buat galeri baru</span>
          <span className="max-w-xs text-sm text-pretty text-muted">Setiap ubahan prompt tersimpan di galeri yang sama.</span>
        </a>
      ) : (
        <section className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-3">
          <a href="/buat" className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface">
            <Plus className="size-6" />
            <span className="text-sm font-medium">Galeri baru</span>
          </a>
          {galleries.map((gallery) => (
            <a key={gallery.id} href={`/album/${gallery.id}`} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface">
              <img src={gallery.cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-1 text-xs text-white">{gallery.count}</span>
              {gallery.kind === "video" ? (
                <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-black/70 text-white">
                  <Play className="size-3.5 fill-current" />
                </span>
              ) : null}
            </a>
          ))}
        </section>
      )}
    </main>
  );
}
