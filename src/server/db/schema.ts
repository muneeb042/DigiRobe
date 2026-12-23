import { boolean, date, doublePrecision, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

/**
 * Every table that holds a user's data carries user_id, and rows that point at
 * another table do it through (user_id, id). The database itself therefore
 * refuses an outfit, calendar entry or wear that refers to someone else's item.
 * Row level security is switched on with no policies, so on Supabase the public
 * data API can read nothing: only this server's own connection can.
 */
const id = () => uuid("id").primaryKey().defaultRandom();
const owner = () => uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" });
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const strings = (name: string) => jsonb(name).$type<string[]>().notNull().default([]);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: created(),
}).enableRLS();

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie value, so a database leak does not leak sessions. */
  id: text("id").primaryKey(),
  userId: owner(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
}, (t) => [index("sessions_user").on(t.userId)]).enableRLS();

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
}).enableRLS();

export const profiles = pgTable("style_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  aesthetics: strings("aesthetics"),
  lovedColors: strings("loved_colors"),
  avoidedColors: strings("avoided_colors"),
  fits: strings("fits"),
  occasions: strings("occasions"),
  about: text("about").notNull().default(""),
  formality: doublePrecision("formality"),
  repeatDays: integer("repeat_days").notNull().default(10),
  currency: text("currency").notNull().default("INR"),
  units: text("units").$type<"C" | "F">().notNull().default("C"),
  place: text("place"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  /** Whether clothes and photos may be sent to the AI model. Null until asked. The iPhone app sends nothing until this is true. */
  aiConsent: boolean("ai_consent"),
}).enableRLS();

export const images = pgTable("images", {
  id: id(),
  userId: owner(),
  storageKey: text("storage_key").notNull(),
  contentType: text("content_type").notNull(),
  bytes: integer("bytes").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdAt: created(),
}, (t) => [unique("images_owner").on(t.userId, t.id)]).enableRLS();

const garment = {
  name: text("name").notNull(),
  category: text("category").notNull(),
  subtype: text("subtype").notNull(),
  colorName: text("color_name").notNull(),
  colorHex: text("color_hex").notNull(),
  accents: strings("accents"),
  brand: text("brand").notNull().default(""),
  material: text("material").notNull().default(""),
  pattern: text("pattern").notNull().default("Solid"),
  fit: text("fit").notNull().default("Regular"),
  formality: integer("formality").notNull(),
  warmth: integer("warmth").notNull(),
  seasons: strings("seasons"),
  notes: text("notes").notNull().default(""),
  imageId: uuid("image_id"),
  /** Path of a bundled illustration, used by demo wardrobes only. */
  stockImage: text("stock_image"),
};

export const items = pgTable("items", {
  id: id(),
  userId: owner(),
  ...garment,
  size: text("size").notNull().default(""),
  /** Minor units (paise, cents) in the profile's currency. */
  price: integer("price"),
  purchasedOn: date("purchased_on"),
  originalImageId: uuid("original_image_id"),
  /** Wears from before the item was added here. */
  priorWears: integer("prior_wears").notNull().default(0),
  favourite: boolean("favourite").notNull().default(false),
  status: text("status").$type<"available" | "laundry" | "archived">().notNull().default("available"),
  taggedBy: text("tagged_by").notNull().default("you"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("items_owner").on(t.userId, t.id),
  index("items_category").on(t.userId, t.category),
  foreignKey({ columns: [t.userId, t.imageId], foreignColumns: [images.userId, images.id], name: "items_image_fk" }),
  foreignKey({ columns: [t.userId, t.originalImageId], foreignColumns: [images.userId, images.id], name: "items_original_fk" }),
]).enableRLS();

export const outfits = pgTable("outfits", {
  id: id(),
  userId: owner(),
  name: text("name").notNull(),
  notes: text("notes").notNull().default(""),
  occasions: strings("occasions"),
  tags: strings("tags"),
  background: text("background").notNull().default("wall"),
  favourite: boolean("favourite").notNull().default(false),
  source: text("source").$type<"studio" | "stylist">().notNull().default("studio"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("outfits_owner").on(t.userId, t.id)]).enableRLS();

export const outfitItems = pgTable("outfit_items", {
  outfitId: uuid("outfit_id").notNull(),
  itemId: uuid("item_id").notNull(),
  userId: uuid("user_id").notNull(),
  /** Centre and width as a share of the canvas, so a layout fits any size. */
  x: doublePrecision("x").notNull(),
  y: doublePrecision("y").notNull(),
  w: doublePrecision("w").notNull(),
  rotation: doublePrecision("rotation").notNull().default(0),
  z: integer("z").notNull().default(0),
}, (t) => [
  primaryKey({ columns: [t.outfitId, t.itemId] }),
  index("outfit_items_item").on(t.userId, t.itemId),
  foreignKey({ columns: [t.userId, t.outfitId], foreignColumns: [outfits.userId, outfits.id], name: "outfit_items_outfit_fk" }).onDelete("cascade"),
  foreignKey({ columns: [t.userId, t.itemId], foreignColumns: [items.userId, items.id], name: "outfit_items_item_fk" }).onDelete("cascade"),
]).enableRLS();

export const collections = pgTable("collections", {
  id: id(),
  userId: owner(),
  name: text("name").notNull(),
  createdAt: created(),
}, (t) => [unique("collections_owner").on(t.userId, t.id)]).enableRLS();

export const collectionOutfits = pgTable("collection_outfits", {
  collectionId: uuid("collection_id").notNull(),
  outfitId: uuid("outfit_id").notNull(),
  userId: uuid("user_id").notNull(),
}, (t) => [
  primaryKey({ columns: [t.collectionId, t.outfitId] }),
  foreignKey({ columns: [t.userId, t.collectionId], foreignColumns: [collections.userId, collections.id], name: "co_collection_fk" }).onDelete("cascade"),
  foreignKey({ columns: [t.userId, t.outfitId], foreignColumns: [outfits.userId, outfits.id], name: "co_outfit_fk" }).onDelete("cascade"),
]).enableRLS();

export type DayWeather = { high: number; low: number; code: number; rain: number; source: "live" | "estimate" };

export const calendarEntries = pgTable("calendar_entries", {
  id: id(),
  userId: owner(),
  day: date("day").notNull(),
  /** Null once the outfit is deleted; the name and items below keep the history readable. */
  outfitId: uuid("outfit_id"),
  outfitName: text("outfit_name").notNull(),
  itemIds: strings("item_ids"),
  occasion: text("occasion").notNull().default("Everyday"),
  notes: text("notes").notNull().default(""),
  status: text("status").$type<"planned" | "worn" | "skipped">().notNull().default("planned"),
  weather: jsonb("weather").$type<DayWeather>(),
  createdAt: created(),
}, (t) => [
  unique("calendar_owner").on(t.userId, t.id),
  index("calendar_day").on(t.userId, t.day),
  foreignKey({ columns: [t.userId, t.outfitId], foreignColumns: [outfits.userId, outfits.id], name: "calendar_outfit_fk" }),
]).enableRLS();

export const wears = pgTable("wears", {
  id: id(),
  userId: uuid("user_id").notNull(),
  itemId: uuid("item_id").notNull(),
  day: date("day").notNull(),
  entryId: uuid("entry_id"),
}, (t) => [
  unique("wears_once_a_day").on(t.userId, t.itemId, t.day),
  index("wears_entry").on(t.entryId),
  foreignKey({ columns: [t.userId, t.itemId], foreignColumns: [items.userId, items.id], name: "wears_item_fk" }).onDelete("cascade"),
  foreignKey({ columns: [t.userId, t.entryId], foreignColumns: [calendarEntries.userId, calendarEntries.id], name: "wears_entry_fk" }).onDelete("cascade"),
]).enableRLS();

export const wishlist = pgTable("wishlist", {
  id: id(),
  userId: owner(),
  ...garment,
  price: integer("price"),
  url: text("url").notNull().default(""),
  status: text("status").$type<"wanted" | "purchased">().notNull().default("wanted"),
  purchasedItemId: uuid("purchased_item_id"),
  purchasedOn: date("purchased_on"),
  createdAt: created(),
}, (t) => [
  index("wishlist_user").on(t.userId),
  foreignKey({ columns: [t.userId, t.imageId], foreignColumns: [images.userId, images.id], name: "wishlist_image_fk" }),
]).enableRLS();

export const feedback = pgTable("feedback", {
  id: id(),
  userId: owner(),
  /** Sorted item ids joined with "+": one opinion per combination. */
  signature: text("signature").notNull(),
  itemIds: strings("item_ids"),
  verdict: integer("verdict").notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: created(),
}, (t) => [unique("feedback_once").on(t.userId, t.signature)]).enableRLS();

export const boards = pgTable("boards", {
  id: id(),
  userId: owner(),
  name: text("name").notNull(),
  createdAt: created(),
}, (t) => [unique("boards_owner").on(t.userId, t.id)]).enableRLS();

export const pins = pgTable("pins", {
  id: id(),
  userId: uuid("user_id").notNull(),
  boardId: uuid("board_id").notNull(),
  imageId: uuid("image_id"),
  stockImage: text("stock_image"),
  colorHex: text("color_hex"),
  note: text("note").notNull().default(""),
  createdAt: created(),
}, (t) => [
  foreignKey({ columns: [t.userId, t.boardId], foreignColumns: [boards.userId, boards.id], name: "pins_board_fk" }).onDelete("cascade"),
  foreignKey({ columns: [t.userId, t.imageId], foreignColumns: [images.userId, images.id], name: "pins_image_fk" }),
]).enableRLS();

export const chats = pgTable("chats", {
  id: id(),
  userId: owner(),
  title: text("title").notNull(),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("chats_owner").on(t.userId, t.id)]).enableRLS();

export const messages = pgTable("messages", {
  id: id(),
  userId: uuid("user_id").notNull(),
  chatId: uuid("chat_id").notNull(),
  role: text("role").$type<"user" | "assistant">().notNull(),
  content: text("content").notNull(),
  payload: jsonb("payload").$type<StylistPayload>(),
  createdAt: created(),
}, (t) => [
  index("messages_chat").on(t.chatId, t.createdAt),
  foreignKey({ columns: [t.userId, t.chatId], foreignColumns: [chats.userId, chats.id], name: "messages_chat_fk" }).onDelete("cascade"),
]).enableRLS();

export type StylistPayload = {
  engine: "claude" | "rules";
  /** Why the rules answered instead of Claude, when they did. */
  note?: string;
  outfits: { title: string; itemIds: string[]; why: string[]; occasion: string }[];
  purchases: { name: string; subtype: string; color: string; why: string }[];
  request?: unknown;
};
export type Item = typeof items.$inferSelect;
export type Outfit = typeof outfits.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Wish = typeof wishlist.$inferSelect;
export type CalendarEntry = typeof calendarEntries.$inferSelect;
