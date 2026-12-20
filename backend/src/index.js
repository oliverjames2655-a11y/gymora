import "dotenv/config";
import express from "express";
import cors from "cors";
import { createStore } from "./store.js";
import { buildState } from "./state.js";
import { currentGate } from "./gate.js";
import { HttpError } from "./errors.js";
import { createAuth } from "./auth.js";
import { addMember, adjustStock, cancelOrder, checkIn, createOrder, demoPay, finishOrder, grantMemberLogin, renewMember } from "./actions.js";
import { createVendorStore } from "./vendor/store.js";
import { licenseFor } from "./vendor/state.js";
import { publicBrand, slugOf } from "./vendor/branding.js";
import { vendorRouter } from "./vendor/routes.js";
import { mailConfigured } from "./mail.js";

const auth = createAuth();
if (process.env.NODE_ENV === "production" && (process.env.GATE_SECRET?.trim().length ?? 0) < 32) {
  throw new Error("Set a random GATE_SECRET of at least 32 characters in production.");
}
const store = await createStore();
const vendorStore = await createVendorStore();
const app = express();
const origins = (process.env.CORS_ORIGIN || "http://localhost:3000,http://localhost:3001").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: origins }));
app.use(express.json({ limit: "1mb" })); // room for a base64 gym logo

app.use(async (req, _res, next) => {
  try {
    req.user = await auth.identify(req);
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/api/vendor", vendorRouter(vendorStore, store, auth));

// Public branding for a gym's login screen and theme. No contact details.
app.get("/api/brand/:slug?", async (req, res, next) => {
  try {
    const vdb = await vendorStore.snapshot();
    const slug = String(req.params.slug ?? "").toLowerCase();
    const gym = slug ? vdb.gyms.find((item) => slugOf(item) === slug) : vdb.gyms.find((item) => item.live);
    if (!gym) throw new HttpError(404, "No gym lives at this address.");
    res.json(publicBrand(gym));
  } catch (error) {
    next(error);
  }
});

/** The gym whose address the app is open at (x-gym-slug), or the live gym for old links. */
async function gymOf(req) {
  const vdb = await vendorStore.snapshot();
  const slug = String(req.get("x-gym-slug") ?? "").toLowerCase();
  const gym = slug ? vdb.gyms.find((item) => slugOf(item) === slug) : vdb.gyms.find((item) => item.live);
  if (!gym) throw new HttpError(404, "No gym lives at this address.");
  return { gym, vdb, gymStore: store.forGym(gym) };
}

async function gymAccess(req, gym, gymStore) {
  if (!auth.enabled) return { kind: "staff", demo: true };
  if (!req.user) throw new HttpError(401, "Sign in first.");
  const staff = await auth.staffOf(req.user.id);
  // Staff rows without a gym id belong to the live gym. Users of other gyms never see this gym's data.
  if (staff && (staff.gymId ? staff.gymId === gym.id : gym.live)) return { kind: "staff" };
  const member = (await gymStore.snapshot()).members.find((item) => item.authUserId === req.user.id);
  if (member) return { kind: "member", memberId: member.id };
  throw new HttpError(403, "This account is not linked to this gym.");
}

function scoped(state, access) {
  const viewer = { kind: access.kind, memberId: access.memberId ?? null, demo: Boolean(access.demo) };
  if (access.kind !== "member") return { ...state, viewer };
  const mine = (row) => row.memberId === access.memberId;
  return {
    ...state,
    viewer,
    members: state.members.filter((member) => member.id === access.memberId),
    orders: state.orders.filter(mine),
    payments: state.payments.filter(mine),
    todayCheckins: state.todayCheckins.filter(mine),
    checkins14: [],
    hours: [],
    revenue: { memberships: 0, addons: 0, total: 0 },
  };
}

async function respond(res, { gym, gymStore }, access, extra) {
  const [db, vdb] = await Promise.all([gymStore.snapshot(), vendorStore.snapshot()]);
  res.json({
    ...scoped(buildState(db, gymStore.mode), access),
    license: licenseFor(vdb, gym.id),
    ...(extra && typeof extra === "object" ? extra : {}),
  });
}

function staffOnly(access) {
  if (access.kind !== "staff") throw new HttpError(403, "Only gym staff can do this.");
}

function selfOrStaff(access, memberId) {
  if (access.kind === "member" && access.memberId !== memberId) throw new HttpError(403, "You can only do this for your own account.");
}

const gymRoute = (fn) => async (req, res, next) => {
  try {
    const ctx = await gymOf(req);
    const access = await gymAccess(req, ctx.gym, ctx.gymStore);
    if (req.method === "POST") {
      const license = licenseFor(ctx.vdb, ctx.gym.id);
      if (license?.blocked) throw new HttpError(403, `This gym's Gymora license is ${license.status}. Contact Gymora support.`);
    }
    const extra = await fn(req, access, ctx);
    await respond(res, ctx, access, extra);
  } catch (error) {
    next(error);
  }
};

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, mode: store.mode, auth: auth.enabled, mail: mailConfigured() });
});

app.get("/api/session", async (req, res, next) => {
  try {
    if (!auth.enabled) return res.json({ auth: false });
    if (!req.user) throw new HttpError(401, "Sign in first.");
    const [db, vdb] = await Promise.all([store.snapshot(), vendorStore.snapshot()]);
    const vendor = vdb.vendorUsers.find((user) => user.authUserId === req.user.id && user.status === "active");
    const member = db.members.find((item) => item.authUserId === req.user.id);
    const staff = await auth.staffOf(req.user.id);
    // A member opens their own gym's address; staff without a gym id belong to the live gym.
    const homeGymId = staff ? staff.gymId : member?.gymId;
    const staffGym = homeGymId ? vdb.gyms.find((gym) => gym.id === homeGymId) : null;
    res.json({
      auth: true,
      email: req.user.email,
      vendor: vendor ? { id: vendor.id, name: vendor.name, role: vendor.role } : null,
      staff: Boolean(staff),
      gymSlug: staffGym ? slugOf(staffGym) : null,
      member: member ? { id: member.id, name: member.name } : null,
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/state", gymRoute(async () => {}));

app.get("/api/gate", async (req, res, next) => {
  try {
    const { gym, gymStore } = await gymOf(req);
    staffOnly(await gymAccess(req, gym, gymStore));
    res.json(currentGate());
  } catch (error) {
    next(error);
  }
});

app.post("/api/members", gymRoute(async (req, access, { gym, gymStore }) => {
  staffOnly(access);
  return addMember(gymStore, req.body ?? {}, auth, { vendorStore, gymId: gym.id });
}));

app.post("/api/members/:id/login", gymRoute(async (req, access, { gym, gymStore }) => {
  staffOnly(access);
  return grantMemberLogin(gymStore, req.params.id, req.body ?? {}, auth, { vendorStore, gymId: gym.id });
}));

app.post("/api/members/:id/renew", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await renewMember(gymStore, req.params.id, req.body ?? {});
}));

if (!auth.enabled) {
  app.post("/api/members/:id/demo-pay", gymRoute(async (req, _access, { gymStore }) => {
    await demoPay(gymStore, req.params.id);
  }));
}

app.post("/api/members/:id/checkin", gymRoute(async (req, access, { gymStore }) => {
  selfOrStaff(access, req.params.id);
  const body = access.kind === "member" ? { ...req.body, source: "qr" } : req.body ?? {};
  await checkIn(gymStore, req.params.id, body);
}));

app.post("/api/orders", gymRoute(async (req, access, { gymStore }) => {
  selfOrStaff(access, req.body?.memberId);
  await createOrder(gymStore, req.body ?? {});
}));

app.post("/api/orders/:id/done", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await finishOrder(gymStore, req.params.id);
}));

app.post("/api/orders/:id/cancel", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await cancelOrder(gymStore, req.params.id);
}));

app.post("/api/products/:id/stock", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await adjustStock(gymStore, req.params.id, req.body?.delta);
}));

app.use((error, _req, res, _next) => {
  const status = error instanceof HttpError ? error.status : 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 && process.env.NODE_ENV === "production" ? "Something went wrong" : error.message || "Something went wrong" });
});

// Vercel runs the exported app as a function; locally we listen on a port.
export default app;

const port = Number(process.env.PORT || 4000);
if (!process.env.VERCEL) app.listen(port, () => {
  console.log(`Gymora API listening on http://localhost:${port} (${auth.enabled ? "sign-in required" : "demo mode, no sign-in"}${auth.enabled ? `, mail ${mailConfigured() ? "on" : "off"}` : ""})`);
});
