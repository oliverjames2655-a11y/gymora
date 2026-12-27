import assert from "node:assert/strict";
import test from "node:test";
import { brandingPatch, publicBrand, slugify } from "../src/vendor/branding.js";

const vdb = { gyms: [{ id: "a", name: "Iron Republic", slug: "iron-republic" }, { id: "b", name: "Old Gym" }] };

test("new gyms get a slug from the name and default colours", () => {
  const patch = brandingPatch({ name: "Fit Nation Gulberg" }, vdb, null, { creating: true });
  assert.equal(patch.slug, "fit-nation-gulberg");
  assert.equal(patch.primaryColor, "#d6ff3f");
  assert.equal(patch.surface, "zinc");
  assert.equal(patch.logo, null);
});

test("slugs are unique, not reserved, and legacy gyms count by name", () => {
  assert.throws(() => brandingPatch({ slug: "Iron Republic" }, vdb, null), /already used/);
  assert.throws(() => brandingPatch({ slug: "old gym" }, vdb, null), /already used/);
  assert.throws(() => brandingPatch({ slug: "vendor" }, vdb, null), /cannot be used/);
  for (const slug of ["about", "contact", "terms", "privacy", "refund-policy", "service-policy"]) assert.throws(() => brandingPatch({ slug }, vdb, null), /cannot be used/);
  assert.equal(brandingPatch({ slug: "iron-republic" }, vdb, "a").slug, "iron-republic");
});

test("colours, surface and logo are validated", () => {
  assert.throws(() => brandingPatch({ primaryColor: "red" }, vdb, "a"), /Primary colour/);
  assert.throws(() => brandingPatch({ surface: "pink" }, vdb, "a"), /surface/);
  assert.throws(() => brandingPatch({ logo: "data:text/html;base64,PGI+" }, vdb, "a"), /Logo/);
  assert.equal(brandingPatch({ logo: "data:image/png;base64,iVBORw0KGgo=" }, vdb, "a").logo, "data:image/png;base64,iVBORw0KGgo=");
  assert.deepEqual(Object.keys(brandingPatch({ secondaryColor: "#ABCDEF" }, vdb, "a")), ["secondaryColor"]);
});

test("public brand hides contact details", () => {
  const brand = publicBrand({ name: "Old Gym", phone: "0300", email: "x@y.z", live: true });
  assert.equal(brand.slug, slugify("Old Gym"));
  assert.equal("phone" in brand || "email" in brand, false);
});
