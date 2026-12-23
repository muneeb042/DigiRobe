/** The wardrobe vocabulary shared by the forms, the database, the stylist and the charts. */

export const CATEGORIES = ["Tops", "Knitwear", "Outerwear", "Bottoms", "One-piece", "Footwear", "Bags", "Accessories", "Watches"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Where a garment sits on the body. An outfit has at most one item per slot, except accessories. */
export type Slot = "top" | "mid" | "outer" | "bottom" | "onepiece" | "shoes" | "bag" | "accessory" | "watch";

export type SubtypeInfo = {
  category: Category;
  slot: Slot;
  /** 1 loungewear, 2 casual, 3 smart casual, 4 business, 5 formal */
  formality: number;
  /** 0 airy, 1 light, 2 warm, 3 winter */
  warmth: number;
};
const s = (category: Category, slot: Slot, formality: number, warmth: number): SubtypeInfo => ({ category, slot, formality, warmth });

export const SUBTYPES: Record<string, SubtypeInfo> = {
  "T-shirt": s("Tops", "top", 2, 0),
  "Polo shirt": s("Tops", "top", 3, 0),
  Shirt: s("Tops", "top", 4, 1),
  "Casual shirt": s("Tops", "top", 3, 1),
  Blouse: s("Tops", "top", 4, 0),
  "Tank top": s("Tops", "top", 1, 0),
  Kurta: s("Tops", "top", 3, 1),
  Sweater: s("Knitwear", "mid", 3, 2),
  Turtleneck: s("Knitwear", "top", 3, 2),
  Cardigan: s("Knitwear", "mid", 3, 2),
  Hoodie: s("Knitwear", "mid", 1, 2),
  Sweatshirt: s("Knitwear", "mid", 2, 2),
  Blazer: s("Outerwear", "outer", 4, 1),
  "Nehru jacket": s("Outerwear", "outer", 4, 1),
  "Denim jacket": s("Outerwear", "outer", 2, 1),
  Bomber: s("Outerwear", "outer", 2, 2),
  "Leather jacket": s("Outerwear", "outer", 2, 2),
  "Trench coat": s("Outerwear", "outer", 4, 2),
  Overcoat: s("Outerwear", "outer", 4, 3),
  Puffer: s("Outerwear", "outer", 2, 3),
  Raincoat: s("Outerwear", "outer", 2, 1),
  Jeans: s("Bottoms", "bottom", 2, 1),
  Chinos: s("Bottoms", "bottom", 3, 1),
  Trousers: s("Bottoms", "bottom", 4, 1),
  Shorts: s("Bottoms", "bottom", 1, 0),
  Skirt: s("Bottoms", "bottom", 3, 0),
  Joggers: s("Bottoms", "bottom", 1, 1),
  Churidar: s("Bottoms", "bottom", 3, 1),
  Dress: s("One-piece", "onepiece", 3, 0),
  Jumpsuit: s("One-piece", "onepiece", 3, 1),
  Saree: s("One-piece", "onepiece", 5, 0),
  Pheran: s("One-piece", "onepiece", 3, 3),
  Suit: s("One-piece", "onepiece", 5, 1),
  Sneakers: s("Footwear", "shoes", 2, 1),
  Loafers: s("Footwear", "shoes", 4, 1),
  "Dress shoes": s("Footwear", "shoes", 5, 1),
  Boots: s("Footwear", "shoes", 3, 2),
  Heels: s("Footwear", "shoes", 4, 0),
  Flats: s("Footwear", "shoes", 3, 0),
  Sandals: s("Footwear", "shoes", 1, 0),
  Tote: s("Bags", "bag", 3, 0),
  Crossbody: s("Bags", "bag", 3, 0),
  Backpack: s("Bags", "bag", 2, 0),
  Briefcase: s("Bags", "bag", 4, 0),
  Clutch: s("Bags", "bag", 5, 0),
  Belt: s("Accessories", "accessory", 3, 0),
  Scarf: s("Accessories", "accessory", 3, 2),
  Shawl: s("Accessories", "accessory", 4, 2),
  Hat: s("Accessories", "accessory", 2, 0),
  Beanie: s("Accessories", "accessory", 2, 2),
  Sunglasses: s("Accessories", "accessory", 2, 0),
  Tie: s("Accessories", "accessory", 5, 0),
  Jewellery: s("Accessories", "accessory", 4, 0),
  Watch: s("Watches", "watch", 3, 0),
};
export const SUBTYPE_NAMES = Object.keys(SUBTYPES);
export const subtypesOf = (c: Category) => SUBTYPE_NAMES.filter((n) => SUBTYPES[n].category === c);
export const slotOf = (subtype: string): Slot => SUBTYPES[subtype]?.slot ?? "accessory";

export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"] as const;
export type Season = (typeof SEASONS)[number];
export const PATTERNS = ["Solid", "Striped", "Checked", "Printed", "Textured", "Embroidered"] as const;
export const FITS = ["Slim", "Regular", "Relaxed", "Oversized", "Tailored", "Cropped"] as const;
export const MATERIALS = ["Cotton", "Linen", "Wool", "Cashmere", "Denim", "Leather", "Suede", "Silk", "Polyester", "Viscose", "Nylon", "Canvas", "Corduroy", "Metal", "Blend"] as const;
export const FORMALITY = ["", "Lounge", "Casual", "Smart casual", "Business", "Formal"] as const;
export const WARMTH = ["Airy", "Light", "Warm", "Winter"] as const;
export const ITEM_STATUS = ["available", "laundry", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUS)[number];

export const OCCASIONS = ["Everyday", "Work", "Meeting", "Date night", "Dinner", "Party", "Wedding", "Festive", "Travel", "Weekend", "Outdoors", "Campus"] as const;
export const OCCASION_FORMALITY: Record<string, number> = {
  Everyday: 2, Work: 3.5, Meeting: 4, "Date night": 3.3, Dinner: 3.5, Party: 3.5, Wedding: 4.6, Festive: 4, Travel: 2, Weekend: 2, Outdoors: 1.8, Campus: 2.2,
};

export const AESTHETICS = [
  { name: "Minimal", line: "Clean lines, few colours", formality: 3 },
  { name: "Smart casual", line: "Polished without a tie", formality: 3.2 },
  { name: "Classic", line: "Tailoring that does not date", formality: 4 },
  { name: "Streetwear", line: "Loose shapes, sneakers", formality: 1.8 },
  { name: "Workwear", line: "Denim, canvas, sturdy boots", formality: 2.2 },
  { name: "Bohemian", line: "Soft drape, print, texture", formality: 2.5 },
  { name: "Sporty", line: "Easy layers that move", formality: 1.5 },
  { name: "Traditional", line: "Kurtas, shawls, craft", formality: 3.5 },
  { name: "Romantic", line: "Light fabrics, gentle colour", formality: 3.2 },
  { name: "Statement", line: "Colour first, always", formality: 3 },
] as const;

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "CAD", "AUD", "SGD", "JPY"] as const;
