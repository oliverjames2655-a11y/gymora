import { randomUUID } from "crypto";
import { HttpError } from "./errors.js";

// PT sessions and diet plans are services: they never run out, so only the other categories count stock.
export const CATEGORIES = { pt: "🏋️", diet: "🥗", protein: "🥛", gear: "🎽" };
const SERVICES = new Set(["pt", "diet"]);
const STOCK_STATUS = ["auto", "low", "out"];
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const MAX_PHOTO = 400 * 1024; // characters of the data URL, about 300 KB of image

const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

function whole(value, min, max, message) {
  const number = typeof value === "string" && !value.trim() ? NaN : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new HttpError(400, message);
  return number;
}

/** Units not already promised to open requests; null when the item has no stock count. */
export function unitsLeft(product, orders) {
  if (!product.trackStock) return null;
  const reserved = orders
    .filter((order) => order.productId === product.id && order.status === "requested")
    .reduce((sum, order) => sum + order.quantity, 0);
  return Math.max(0, (product.stock ?? 0) - reserved);
}

/** "in", "low" or "out". The owner's switches win; otherwise the count decides. */
export function availability(product, left, lowStockAt) {
  if (product.stockStatus === "out" || left === 0) return "out";
  if (product.stockStatus === "low" || (left !== null && left <= lowStockAt)) return "low";
  return "in";
}

/** Checks the fields present in input against the product being edited (null when adding). */
export function productPatch(input, current) {
  const patch = {};
  const has = (key) => input[key] !== undefined || !current;
  if (has("name")) {
    patch.name = text(input.name, 80);
    if (patch.name.length < 2) throw new HttpError(400, "Enter the product name.");
  }
  if (has("category")) {
    if (!Object.hasOwn(CATEGORIES, input.category)) throw new HttpError(400, "Pick a category.");
    patch.category = input.category;
    patch.trackStock = !SERVICES.has(input.category);
    if (input.category !== current?.category) patch.emoji = CATEGORIES[input.category];
  }
  if (has("description")) patch.description = text(input.description, 300);
  if (has("price")) patch.price = whole(input.price, 1, 10_000_000, "Enter the price in whole rupees.");
  if (has("unit")) patch.unit = text(input.unit, 30) || "1 piece";
  const counted = patch.trackStock ?? current?.trackStock;
  if (!counted) {
    if (patch.trackStock === false) patch.stock = null;
  } else if (input.stock !== undefined || !current || current.stock == null) {
    patch.stock = whole(input.stock, 0, 100_000, "Enter how many you have in stock.");
  }
  if (input.stockStatus !== undefined) {
    if (!STOCK_STATUS.includes(input.stockStatus)) throw new HttpError(400, "Stock status must be auto, low or out.");
    patch.stockStatus = input.stockStatus;
  }
  if (input.active !== undefined) patch.active = Boolean(input.active);
  return patch;
}

/** undefined leaves the photo alone, null removes it. */
async function savePhoto(store, id, image) {
  if (image === undefined) return {};
  if (image !== null && (typeof image !== "string" || image.length > MAX_PHOTO || !PHOTO.test(image))) {
    throw new HttpError(400, "The photo must be a PNG, JPG or WebP image under 300 KB.");
  }
  await store.saveProductImage(id, image);
  return { imageVersion: image ? randomUUID().slice(0, 8) : null };
}

export async function createProduct(store, input) {
  const patch = productPatch(input, null);
  const db = await store.snapshot();
  if (db.products.length >= 300) throw new HttpError(400, "A store can have 300 products at most.");
  const id = randomUUID();
  const photo = await savePhoto(store, id, input.image ?? undefined);
  await store.insertProduct({
    id,
    active: true,
    stockStatus: "auto",
    imageVersion: null,
    ...patch,
    ...photo,
    sortOrder: Math.max(0, ...db.products.map((product) => product.sortOrder)) + 1,
  });
}

export async function updateProduct(store, id, input) {
  const current = (await store.snapshot()).products.find((product) => product.id === id);
  if (!current) throw new HttpError(404, "Product not found");
  const patch = productPatch(input, current);
  Object.assign(patch, await savePhoto(store, id, input.image));
  if (Object.keys(patch).length) await store.updateProduct(id, patch);
}
