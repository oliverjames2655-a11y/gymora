import { HttpError } from "../errors.js";

// Keep in sync with frontend/src/lib/theme.ts SURFACES.
export const SURFACES = ["slate", "gray", "zinc", "neutral", "stone", "soho", "viva", "ocean"];
export const BRAND_DEFAULTS = { primaryColor: "#d6ff3f", secondaryColor: "#38bdf8", surface: "zinc" };

// Top-level app routes a gym slug must not shadow.
const RESERVED = new Set(["api", "login", "logout", "vendor", "reset-password", "check-in", "gate", "admin", "_next", "favicon.ico", "app", "signup", "pricing", "about", "contact", "terms", "privacy", "refund-policy", "service-policy", "help", "blog"]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-z0-9+/]+=*$/i;
const MAX_LOGO = 400 * 1024; // characters of the data URL, about 300 KB of image

export const slugify = (name) => String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export const slugOf = (gym) => gym.slug || slugify(gym.name);

function slugFrom(value, vdb, selfId) {
  const slug = slugify(value);
  if (slug.length < 2) throw new HttpError(400, "Enter a web address of at least 2 letters or numbers.");
  if (!SLUG.test(slug) || RESERVED.has(slug)) throw new HttpError(400, `"${slug}" cannot be used as a gym address. Pick another.`);
  if (vdb.gyms.some((gym) => gym.id !== selfId && slugOf(gym) === slug)) throw new HttpError(400, `/${slug} is already used by another gym.`);
  return slug;
}

function color(value, label) {
  const hex = String(value ?? "").trim().toLowerCase();
  if (!HEX.test(hex)) throw new HttpError(400, `${label} must be a colour like #22c55e.`);
  return hex;
}

/** Validates the branding fields present in input. Returns only those keys. */
export function brandingPatch(input, vdb, selfId, { creating = false } = {}) {
  const patch = {};
  if (input.slug !== undefined || creating) patch.slug = slugFrom(input.slug || input.name, vdb, selfId);
  if (input.primaryColor !== undefined || creating) patch.primaryColor = color(input.primaryColor ?? BRAND_DEFAULTS.primaryColor, "Primary colour");
  if (input.secondaryColor !== undefined || creating) patch.secondaryColor = color(input.secondaryColor ?? BRAND_DEFAULTS.secondaryColor, "Secondary colour");
  if (input.surface !== undefined || creating) {
    const surface = input.surface ?? BRAND_DEFAULTS.surface;
    if (!SURFACES.includes(surface)) throw new HttpError(400, "Pick a surface palette.");
    patch.surface = surface;
  }
  if (input.logo !== undefined || creating) {
    const logo = input.logo ? String(input.logo) : null;
    if (logo && (logo.length > MAX_LOGO || !LOGO.test(logo))) throw new HttpError(400, "Logo must be a PNG, JPG, WebP or SVG image under 300 KB.");
    patch.logo = logo;
  }
  return patch;
}

/** The public, unauthenticated view of a gym: only what the login screen and theme need. */
export function publicBrand(gym) {
  return {
    slug: slugOf(gym),
    name: gym.name,
    logo: gym.logo ?? null,
    primaryColor: gym.primaryColor ?? BRAND_DEFAULTS.primaryColor,
    secondaryColor: gym.secondaryColor ?? BRAND_DEFAULTS.secondaryColor,
    surface: gym.surface ?? BRAND_DEFAULTS.surface,
    live: Boolean(gym.live),
  };
}
