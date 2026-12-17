import type { Gallery, MediaItem } from "@/lib/types";

export const SEED_GALLERIES: Gallery[] = [
  {
    id: "harbor",
    title: "Pelabuhan Hujan",
    subtitle: "Neon, dermaga, malam basah",
    cover: "/media/harbor-pier.jpg",
    createdAt: 1,
  },
  {
    id: "studio",
    title: "Atelier Gading",
    subtitle: "Cahaya jendela dan linen",
    cover: "/media/studio-start.jpg",
    createdAt: 2,
  },
  {
    id: "desert",
    title: "Jalur Gurun",
    subtitle: "Senja, debu, jalan kosong",
    cover: "/media/desert-truck.jpg",
    createdAt: 3,
  },
  {
    id: "market",
    title: "Pasar Uap",
    subtitle: "Lentera dan wajan panas",
    cover: "/media/market-bowl.jpg",
    createdAt: 4,
  },
];

function photo(id: string, galleryId: string, src: string, prompt: string, createdAt: number): MediaItem {
  return {
    id,
    galleryId,
    kind: "photo",
    src,
    prompt,
    requestedPrompt: prompt,
    rewritten: false,
    aspect: "2:3",
    createdAt,
  };
}

function clip(
  id: string,
  galleryId: string,
  src: string,
  startSrc: string,
  endSrc: string,
  prompt: string,
  createdAt: number,
): MediaItem {
  return {
    id,
    galleryId,
    kind: "video",
    src,
    poster: startSrc,
    startSrc,
    endSrc,
    prompt,
    requestedPrompt: prompt,
    rewritten: false,
    aspect: "2:3",
    createdAt,
    duration: 6,
    resolution: "720p",
    audio: true,
  };
}

export const SEED_MEDIA: MediaItem[] = [
  photo("seed-harbor-pier", "harbor", "/media/harbor-pier.jpg", "Dermaga kayu basah di pelabuhan malam, cahaya magenta memantul di air hitam.", 10),
  clip(
    "seed-harbor-video",
    "harbor",
    "/media/harbor.mp4",
    "/media/harbor-start.jpg",
    "/media/harbor-end.jpg",
    "Ia pelan menoleh ke kamera sementara hujan jatuh dan neon bergetar di dermaga.",
    14,
  ),
  photo("seed-harbor-start", "harbor", "/media/harbor-start.jpg", "Potret wanita berjas hujan hitam dan topi ember di dermaga neon.", 11),
  photo("seed-harbor-end", "harbor", "/media/harbor-end.jpg", "Ia menoleh ke kamera, jas hujan tetap tertutup, hujan dan bokeh magenta.", 12),
  photo("seed-studio-start", "studio", "/media/studio-start.jpg", "Potret editorial, setelan wol gading dan topi lebar di studio berjendela linen.", 20),
  clip(
    "seed-studio-video",
    "studio",
    "/media/studio.mp4",
    "/media/studio-start.jpg",
    "/media/studio-end.jpg",
    "Gorden bergerak pelan saat ia duduk di bangku, tangan dilipat di pangkuan.",
    24,
  ),
  photo("seed-studio-end", "studio", "/media/studio-end.jpg", "Ia duduk di bangku kayu, setelan tetap rapi, cahaya jendela lembut.", 21),
  photo("seed-studio-window", "studio", "/media/studio-window.jpg", "Jendela tinggi, gorden linen, sepetak matahari di lantai kayu.", 23),
  photo("seed-desert-truck", "desert", "/media/desert-truck.jpg", "Pikap krem di jalan gurun saat golden hour, bayangan panjang.", 30),
  clip(
    "seed-desert-video",
    "desert",
    "/media/desert.mp4",
    "/media/desert-start.jpg",
    "/media/desert-end.jpg",
    "Angin menggerakkan kemeja dan pinggiran topi saat ia menoleh ke jalan gurun.",
    34,
  ),
  photo("seed-desert-start", "desert", "/media/desert-start.jpg", "Pelancong berkemeja linen dan topi koboi berdiri di samping pikap.", 31),
  photo("seed-desert-end", "desert", "/media/desert-end.jpg", "Ia menoleh ke jalan kosong, satu tangan di pintu pikap.", 32),
  photo("seed-market-bowl", "market", "/media/market-bowl.jpg", "Mangkuk mie beruap di bawah lentera kertas.", 40),
  clip(
    "seed-market-video",
    "market",
    "/media/market.mp4",
    "/media/market-start.jpg",
    "/media/market-end.jpg",
    "Ia mengangkat mie beruap dari wajan ke cahaya lentera.",
    44,
  ),
  photo("seed-market-start", "market", "/media/market-start.jpg", "Koki bercelemek gelap mengangkat mie dari wajan di pasar malam.", 41),
  photo("seed-market-end", "market", "/media/market-end.jpg", "Ia mengangkat gulungan mie ke arah cahaya lentera, uap naik.", 42),
];
