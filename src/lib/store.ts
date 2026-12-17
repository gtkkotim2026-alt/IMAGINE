import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SEED_GALLERIES, SEED_MEDIA } from "@/lib/seed";
import type { Gallery, MediaItem } from "@/lib/types";
import { dropBlob, vaultId } from "@/lib/vault";

type StudioState = {
  galleries: Gallery[];
  media: MediaItem[];
  addGallery: (title: string) => Gallery;
  addMedia: (item: MediaItem) => void;
  updateMedia: (id: string, patch: Partial<MediaItem>) => void;
  removeMedia: (ids: string[]) => void;
  removeGallery: (id: string) => void;
};

function unionById<T extends { id: string }>(memory: T[], saved: T[]) {
  const map = new Map<string, T>();
  for (const item of saved) map.set(item.id, item);
  for (const item of memory) map.set(item.id, item);
  return [...map.values()];
}

function keepSrc(src?: string) {
  if (!src) return undefined;
  if (src.startsWith("vault:") || src.startsWith("/") || src.startsWith("https://")) return src;
  return undefined;
}

function scrubStorage() {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem("kilau-studio");
  } catch {
    /* private mode */
  }
}

if (typeof window !== "undefined") scrubStorage();

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      galleries: [],
      media: [],
      addGallery: (title) => {
        const gallery: Gallery = {
          id: crypto.randomUUID(),
          title: title.trim() || "Tanpa judul",
          subtitle: "Galeri baru",
          cover: "",
          createdAt: Date.now(),
        };
        set((state) => ({ galleries: [...state.galleries, gallery] }));
        return gallery;
      },
      addMedia: (item) => set((state) => ({ media: [item, ...state.media.filter((entry) => entry.id !== item.id)] })),
      updateMedia: (id, patch) =>
        set((state) => ({
          media: state.media.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        })),
      removeMedia: (ids) => {
        for (const item of get().media.filter((entry) => ids.includes(entry.id))) {
          for (const src of [item.src, item.poster, item.startSrc, item.endSrc, item.refSrc]) {
            const id = vaultId(src);
            if (id) void dropBlob(id);
          }
        }
        set((state) => ({ media: state.media.filter((item) => !ids.includes(item.id)) }));
      },
      removeGallery: (id) => {
        for (const item of get().media.filter((entry) => entry.galleryId === id)) {
          const saved = vaultId(item.src);
          if (saved) void dropBlob(saved);
        }
        set((state) => ({
          galleries: state.galleries.filter((gallery) => gallery.id !== id),
          media: state.media.filter((item) => item.galleryId !== id),
        }));
      },
    }),
    {
      name: "kilau-v2",
      skipHydration: true,
      partialize: (state) => ({
        galleries: state.galleries,
        media: state.media
          .map((item) => ({
            ...item,
            src: keepSrc(item.src) ?? "",
            poster: keepSrc(item.poster),
            startSrc: keepSrc(item.startSrc),
            endSrc: keepSrc(item.endSrc),
            refSrc: keepSrc(item.refSrc),
          }))
          .filter((item) => item.src),
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<StudioState>;
        return {
          ...current,
          galleries: unionById(current.galleries, saved.galleries ?? []),
          media: unionById(current.media, saved.media ?? []),
        };
      },
    },
  ),
);

let booted = false;

export function useHydrated() {
  const [ready, setReady] = useState(booted);
  useEffect(() => {
    if (booted) {
      setReady(true);
      return;
    }
    const done = () => {
      booted = true;
      setReady(true);
    };
    try {
      const pending = useStudio.persist.rehydrate();
      if (pending && typeof pending.finally === "function") pending.finally(done);
      else done();
    } catch {
      done();
    }
  }, []);
  return ready;
}

export function mergeGalleries(user: Gallery[], _ready = true) {
  return [...SEED_GALLERIES, ...user];
}

export function mediaFor(galleryId: string, user: MediaItem[], _ready = true) {
  const own = user.filter((item) => item.galleryId === galleryId && item.src).sort((a, b) => b.createdAt - a.createdAt);
  return [...own, ...SEED_MEDIA.filter((item) => item.galleryId === galleryId)];
}

export function counts(items: MediaItem[]) {
  return {
    photos: items.filter((item) => item.kind === "photo").length,
    videos: items.filter((item) => item.kind === "video").length,
  };
}

export function coverOf(gallery: Gallery, items: MediaItem[]) {
  const latest = items[0];
  if (!latest) return gallery.cover;
  if (latest.kind === "video") return latest.poster || latest.startSrc || gallery.cover;
  return latest.src || gallery.cover;
}
