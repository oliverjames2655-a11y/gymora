import "dotenv/config";
import express from "express";
import cors from "cors";
import { createStore } from "./store.js";
import { ownerOnly, scoped, selfOrStaff, staffOnly } from "./access.js";
import { buildState } from "./state.js";
import { currentGate } from "./gate.js";
import { HttpError } from "./errors.js";
import { createAuth } from "./auth.js";
import { addMember, adjustStock, cancelOrder, checkIn, createOrder, demoPay, editMember, finishOrder, grantMemberLogin, renewMember } from "./actions.js";
import { assignRoutine, createRoutine, deleteRoutine, logExercise, updateRoutine, workoutStreak } from "./routines.js";
import { createProduct, updateProduct } from "./products.js";
import { updateSettings } from "./gym-settings.js";
import { addStaff, updateStaff } from "./gym-users.js";
import { createVendorStore } from "./vendor/store.js";
import { GYM_ROLES } from "./vendor/actions.js";
import { licenseFor } from "./vendor/state.js";
import { publicBrand, slugOf } from "./vendor/branding.js";
import { vendorRouter } from "./vendor/routes.js";
import { publicPlans, signupGym, visitorId } from "./vendor/signup.js";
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
app.use(express.json({ limit: "1mb" })); // room for a base64 gym logo or product photo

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

// The landing page's price list. Cached at the edge: every read loads the whole vendor snapshot.
app.get("/api/plans", async (_req, res, next) => {
  try {
    res.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600").json(publicPlans(await vendorStore.snapshot()));
  } catch (error) {
    next(error);
  }
});

// Public: a visitor creates their own gym. Vercel sets x-real-ip itself, so visitors cannot fake it there.
app.post("/api/signup", async (req, res, next) => {
  try {
    const ip = (process.env.VERCEL && req.get("x-real-ip")) || req.ip;
    res.status(201).json(await signupGym(vendorStore, visitorId(ip), req.body ?? {}, auth));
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
  if (!auth.enabled) return { kind: "staff", role: "owner", demo: true };
  if (!req.user) throw new HttpError(401, "Sign in first.");
  const staff = await auth.staffOf(req.user.id);
  // Staff rows without a gym id belong to the live gym. Users of other gyms never see this gym's data.
  if (staff && (staff.gymId ? staff.gymId === gym.id : gym.live)) return { kind: "staff", role: staff.role, staffId: staff.id };
  const member = (await gymStore.snapshot()).members.find((item) => item.authUserId === req.user.id);
  if (member) return { kind: "member", memberId: member.id };
  throw new HttpError(403, "This account is not linked to this gym.");
}

async function respond(res, { gym, gymStore }, access, extra) {
  const isOwner = access.role === "owner";
  const [db, vdb, users] = await Promise.all([gymStore.snapshot(), vendorStore.snapshot(), isOwner ? auth.listGymStaff(gym) : []]);
  const fresh = vdb.gyms.find((item) => item.id === gym.id) ?? gym;
  res.json({
    ...scoped(buildState(db, gymStore.mode, fresh, isOwner), access),
    ...(isOwner && { users: users.map(({ gymId, ...user }) => ({ ...user, roleLabel: GYM_ROLES[user.role] ?? user.role })) }),
    license: licenseFor(vdb, gym.id),
    ...(extra && typeof extra === "object" ? extra : {}),
  });
}

const gymRoute = (fn) => async (req, res, next) => {
  try {
    const ctx = await gymOf(req);
    const access = await gymAccess(req, ctx.gym, ctx.gymStore);
    if (req.method === "POST") {
      const license = licenseFor(ctx.vdb, ctx.gym.id);
      if (license?.blocked) throw new HttpError(403, `This gym's GymManagement license is ${license.status}. Contact GymManagement support.`);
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

app.post("/api/members/:id", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await editMember(gymStore, req.params.id, req.body ?? {});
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
  await createOrder(gymStore, req.body ?? {}, { byMember: access.kind === "member" });
}));

app.post("/api/orders/:id/done", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await finishOrder(gymStore, req.params.id);
}));

app.post("/api/orders/:id/cancel", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await cancelOrder(gymStore, req.params.id);
}));

app.post("/api/products", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await createProduct(gymStore, req.body ?? {});
}));

app.post("/api/products/:id", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await updateProduct(gymStore, req.params.id, req.body ?? {});
}));

// Public, because <img> cannot send the sign-in. The address changes with every new photo, so it caches forever.
app.get("/api/products/:id/image", async (req, res, next) => {
  try {
    const [, type, data] = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec((await store.productImage(req.params.id)) ?? "") ?? [];
    if (!data) throw new HttpError(404, "No photo.");
    res.set({ "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "X-Content-Type-Options": "nosniff" }).type(type).send(Buffer.from(data, "base64"));
  } catch (error) {
    next(error);
  }
});

app.post("/api/users", gymRoute(async (req, access, { gym }) => {
  ownerOnly(access);
  return addStaff(auth, gym, req.body ?? {});
}));

app.post("/api/users/:id", gymRoute(async (req, access, { gym }) => {
  ownerOnly(access);
  await updateStaff(auth, gym, access.staffId, req.params.id, req.body ?? {});
}));

app.post("/api/settings", gymRoute(async (req, access, { gym }) => {
  ownerOnly(access);
  const me = (await auth.listGymStaff(gym)).find((user) => user.id === access.staffId);
  await updateSettings(vendorStore, gym.id, me?.name ?? gym.ownerName, req.body ?? {});
}));

app.post("/api/products/:id/stock", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await adjustStock(gymStore, req.params.id, req.body?.delta);
}));

app.post("/api/routines", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await createRoutine(gymStore, req.body ?? {});
}));

app.post("/api/routines/assign", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await assignRoutine(gymStore, req.body ?? {});
}));

app.post("/api/routines/:id", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await updateRoutine(gymStore, req.params.id, req.body ?? {});
}));

app.post("/api/routines/:id/delete", gymRoute(async (req, access, { gymStore }) => {
  staffOnly(access);
  await deleteRoutine(gymStore, req.params.id);
}));

app.get("/api/members/:id/streak", async (req, res, next) => {
  try {
    const { gym, gymStore } = await gymOf(req);
    selfOrStaff(await gymAccess(req, gym, gymStore), req.params.id);
    res.json({ streak: await workoutStreak(gymStore, req.params.id) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/members/:id/workout", gymRoute(async (req, access, { gymStore }) => {
  selfOrStaff(access, req.params.id);
  await logExercise(gymStore, req.params.id, req.body ?? {});
}));

app.use((error, _req, res, _next) => {
  const status = error instanceof HttpError ? error.status : 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 && process.env.NODE_ENV === "production" ? "Something went wrong" : error.message || "Something went wrong" });
});

// Vercel runs the exported app as a function; locally we listen on a port.
export default app;

const port = Number(process.env.PORT || 4400);
if (!process.env.VERCEL) app.listen(port, () => {
  console.log(`GymManagement API listening on http://localhost:${port} (${auth.enabled ? "sign-in required" : "demo mode, no sign-in"}${auth.enabled ? `, mail ${mailConfigured() ? "on" : "off"}` : ""})`);
});
