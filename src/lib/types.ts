export const ASPECTS = ["auto", "2:3", "3:2", "1:1", "9:16", "16:9"] as const;
export type Aspect = (typeof ASPECTS)[number];

export const RESOLUTIONS = ["480p", "720p"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export type MediaKind = "photo" | "video";

export type Gallery = {
  id: string;
  title: string;
  subtitle: string;
  cover: string;
  createdAt: number;
};

export type MediaItem = {
  id: string;
  galleryId: string;
  kind: MediaKind;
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
  duration?: 6 | 10;
  resolution?: Resolution;
  audio?: boolean;
};

export type ImageResult =
  | {
      ok: true;
      base64: string;
      mime: string;
      remoteUrl?: string;
      prompt: string;
      requestedPrompt: string;
      rewritten: boolean;
    }
  | { ok: false; error: string };

export type VideoStartResult =
  | { ok: true; requestId: string; prompt: string; requestedPrompt: string; rewritten: boolean }
  | { ok: false; error: string };

export type VideoPollResult =
  | { status: "pending" }
  | { status: "done"; url: string }
  | { status: "failed"; moderation: boolean; error: string };

export type PullResult =
  | { ok: true; base64: string; mime: string }
  | { ok: false; error: string };

export type AgentResult = { ok: true; prompt: string } | { ok: false; error: string };
