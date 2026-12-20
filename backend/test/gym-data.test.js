import assert from "node:assert/strict";
import test from "node:test";
import { ownedBy, starterProducts } from "../src/store.js";
import { licenseFor } from "../src/vendor/state.js";

const live = { id: "live-gym", live: true, name: "Live", status: "active" };
const fresh = { id: "new-gym", live: false, name: "New", status: "trial" };

test("rows without a gym id belong to the live gym only", () => {
  assert.equal(ownedBy(live)({ gymId: null }), true);
  assert.equal(ownedBy(fresh)({ gymId: null }), false);
  assert.equal(ownedBy(fresh)({ gymId: "new-gym" }), true);
  assert.equal(ownedBy(live)({ gymId: "new-gym" }), false);
});

test("a new gym gets its own price list with no stock", () => {
  const products = starterProducts(fresh);
  assert.ok(products.length > 0);
  assert.ok(products.every((product) => product.gymId === "new-gym" && product.id.startsWith("new-gym-")));
  assert.ok(products.filter((product) => product.trackStock).every((product) => product.stock === 0));
});

test("license is read for the gym asked for", () => {
  const vdb = { gyms: [live, { ...fresh, status: "suspended" }] };
  assert.equal(licenseFor(vdb).gymId, "live-gym");
  assert.equal(licenseFor(vdb, "new-gym").blocked, true);
});
