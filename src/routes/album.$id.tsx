import { createFileRoute } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Queue } from "@/components/queue";
import { getAlbum } from "@/lib/catalog.functions";

export const Route = createFileRoute("/album/$id")({
  loader: ({ params }) => getAlbum({ data: { id: params.id } }),
  component: AlbumPage,
});

function AlbumPage() {
  const { items, jobs } = Route.useLoaderData();

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-3 pt-4 pb-12">
      <div className="flex items-center justify-between px-1">
        <a href="/" className="inline-flex h-11 items-center rounded-full bg-fg px-4 text-sm font-medium text-bg">
          Menu galeri
        </a>
        <span className="text-sm text-muted">{items.length === 0 ? "Kosong" : `${items.length} hasil`}</span>
      </div>
      <Queue jobs={jobs} />
      {items.length === 0 ? null : (
        <section className="mt-3 grid grid-cols-2 gap-1.5">
          {items.map((item) => (
            <a key={item.id} href={`/buat?dari=${item.id}`} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface">
              <img
                src={item.kind === "video" ? item.poster || item.startSrc || item.src : item.src}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {item.kind === "video" ? (
                <span className="absolute bottom-2 left-2 grid size-8 place-items-center rounded-full bg-black/70 text-white">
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
