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
app.use(express.json());

app.use(async (req, _res, next) => {
  try {
    req.user = await auth.identify(req);
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/api/vendor", vendorRouter(vendorStore, store, auth));

async function gymAccess(req, db) {
  if (!auth.enabled) return { kind: "staff", demo: true };
  if (!req.user) throw new HttpError(401, "Sign in first.");
  if (await auth.isGymStaff(req.user.id)) return { kind: "staff" };
  const member = db.members.find((item) => item.authUserId === req.user.id);
  if (member) return { kind: "member", memberId: member.id };
  throw new HttpError(403, "This account is not linked to the gym.");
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

async function respond(res, access, extra) {
  const [db, vdb] = await Promise.all([store.snapshot(), vendorStore.snapshot()]);
  res.json({
    ...scoped(buildState(db, store.mode), access),
    license: licenseFor(vdb),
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
    const access = await gymAccess(req, await store.snapshot());
    if (req.method === "POST") {
      const license = licenseFor(await vendorStore.snapshot());
      if (license?.blocked) throw new HttpError(403, `This gym's Gymora license is ${license.status}. Contact Gymora support.`);
    }
    const extra = await fn(req, access);
    await respond(res, access, extra);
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
    res.json({
      auth: true,
      email: req.user.email,
      vendor: vendor ? { id: vendor.id, name: vendor.name, role: vendor.role } : null,
      staff: await auth.isGymStaff(req.user.id),
      member: member ? { id: member.id, name: member.name } : null,
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/state", gymRoute(async () => {}));

app.get("/api/gate", async (req, res, next) => {
  try {
    staffOnly(await gymAccess(req, await store.snapshot()));
    res.json(currentGate());
  } catch (error) {
    next(error);
  }
});

app.post("/api/members", gymRoute(async (req, access) => {
  staffOnly(access);
  return addMember(store, req.body ?? {}, auth, { vendorStore });
}));

app.post("/api/members/:id/login", gymRoute(async (req, access) => {
  staffOnly(access);
  return grantMemberLogin(store, req.params.id, req.body ?? {}, auth, { vendorStore });
}));

app.post("/api/members/:id/renew", gymRoute(async (req, access) => {
  staffOnly(access);
  await renewMember(store, req.params.id, req.body ?? {});
}));

if (!auth.enabled) {
  app.post("/api/members/:id/demo-pay", gymRoute(async (req) => {
    await demoPay(store, req.params.id);
  }));
}

app.post("/api/members/:id/checkin", gymRoute(async (req, access) => {
  selfOrStaff(access, req.params.id);
  const body = access.kind === "member" ? { ...req.body, source: "qr" } : req.body ?? {};
  await checkIn(store, req.params.id, body);
}));

app.post("/api/orders", gymRoute(async (req, access) => {
  selfOrStaff(access, req.body?.memberId);
  await createOrder(store, req.body ?? {});
}));

app.post("/api/orders/:id/done", gymRoute(async (req, access) => {
  staffOnly(access);
  await finishOrder(store, req.params.id);
}));

app.post("/api/orders/:id/cancel", gymRoute(async (req, access) => {
  staffOnly(access);
  await cancelOrder(store, req.params.id);
}));

app.post("/api/products/:id/stock", gymRoute(async (req, access) => {
  staffOnly(access);
  await adjustStock(store, req.params.id, req.body?.delta);
}));

app.use((error, _req, res, _next) => {
  const status = error instanceof HttpError ? error.status : 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 && process.env.NODE_ENV === "production" ? "Something went wrong" : error.message || "Something went wrong" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Gymora API listening on http://localhost:${port} (${auth.enabled ? "sign-in required" : "demo mode, no sign-in"}${auth.enabled ? `, mail ${mailConfigured() ? "on" : "off"}` : ""})`);
});
