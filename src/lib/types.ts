import type { Item } from "@/server/db/schema";
/** An item as the interface sees it: the row plus what its wear history adds up to. */
export type Garment = Omit<Item, "createdAt" | "updatedAt" | "userId"> & { createdAt: string; wears: number; lastWorn: string | null; image: string };
export type Placed = { itemId: string; x: number; y: number; w: number; rotation: number; z: number };
export type Look = {
  id: string; name: string; notes: string; occasions: string[]; tags: string[]; background: string; favourite: boolean;
  source: "studio" | "stylist"; createdAt: string; pieces: Placed[]; collectionIds: string[]; wornCount: number; lastWorn: string | null;
};
export type Entry = {
  id: string; day: string; outfitId: string | null; outfitName: string; itemIds: string[]; occasion: string; notes: string;
  status: "planned" | "worn" | "skipped"; weather: import("@/server/db/schema").DayWeather | null;
};
export type { DayWeather, StylistPayload } from "@/server/db/schema";
/** What the scoring engine needs to know about a garment, owned or not. */
export type Piece = {
  id: string; name: string; subtype: string; category: string; colorName: string; colorHex: string; pattern: string; fit: string;
  formality: number; warmth: number; seasons: string[]; brand?: string; material?: string; lastWorn: string | null; wears: number; favourite: boolean;
};
