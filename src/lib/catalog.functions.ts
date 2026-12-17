import { createServerFn } from "@tanstack/react-start";
import { galleryOf, listGalleries, listOpenJobs, readDraft, readGallery, saveDraft } from "@/lib/catalog.server";

export const listWorks = createServerFn({ method: "GET" }).handler(async () => listGalleries());

export const getBoard = createServerFn({ method: "GET" }).handler(async () => {
  const [galleries, jobs] = await Promise.all([listGalleries(), listOpenJobs()]);
  return { galleries, jobs };
});

export const getAlbum = createServerFn({ method: "GET" })
  .validator((input: { id?: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data }) => {
    const [items, jobs] = await Promise.all([
      readGallery(data.id),
      listOpenJobs().then((rows) => rows.filter((job) => job.galleryId === data.id)),
    ]);
    return { items, jobs };
  });

export const getGallery = createServerFn({ method: "GET" })
  .validator((input: { id?: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data }) => readGallery(data.id));

export const getWork = createServerFn({ method: "GET" })
  .validator((input: { id?: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data }) => {
    const found = await galleryOf(data.id);
    const item = found.items.find((entry) => entry.id === data.id.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40)) ?? null;
    return { item, galleryId: found.id, siblings: found.items };
  });

export const getComposer = createServerFn({ method: "GET" })
  .validator((input: { id?: string; dari?: string }) => ({
    id: String(input?.id ?? ""),
    dari: String(input?.dari ?? "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40),
  }))
  .handler(async ({ data }) => {
    if (data.dari) {
      const found = await galleryOf(data.dari);
      const item = found.items.find((entry) => entry.id === data.dari);
      if (item) {
        const photo = item.kind !== "video";
        const startSrc = photo ? "" : item.startSrc || "";
        const endSrc = photo ? "" : item.endSrc || "";
        const stored = (item.refs ?? []).filter((src) => src.startsWith("/works/"));
        const refs = (stored.length ? stored : item.refSrc ? [item.refSrc] : photo ? [item.src] : [])
          .filter((src, index, all) => src.startsWith("/works/") && src !== startSrc && src !== endSrc && all.indexOf(src) === index)
          .slice(0, 5);
        return saveDraft({
          id: crypto.randomUUID(),
          prompt: item.requestedPrompt || item.prompt,
          mode: photo ? "photo" : "video",
          aspect: item.aspect,
          resolution: item.resolution || "480p",
          duration: item.duration === 10 ? 10 : 6,
          audio: item.audio !== false,
          refSrc: refs[0] || "",
          startSrc,
          endSrc,
          refs,
          galleryId: found.id,
          preview: photo ? item.src : item.poster || startSrc || item.src,
          previewKind: photo ? "photo" : "video",
          previewVideo: photo ? "" : item.src,
        });
      }
    }
    return readDraft(data.id);
  });
