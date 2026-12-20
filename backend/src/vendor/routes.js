import express from "express";
import { HttpError } from "../errors.js";
import { buildVendorState } from "./state.js";
import * as actions from "./actions.js";

export function vendorRouter(vendorStore, gymStore, auth) {
  const router = express.Router();

  async function actorFor(req, required) {
    if (auth.enabled && !req.user) throw new HttpError(401, "Sign in first.");
    const vdb = await vendorStore.snapshot();
    if (auth.enabled) {
      const actor = vdb.vendorUsers.find((user) => user.authUserId === req.user.id);
      if (!actor) throw new HttpError(403, "This account is not on the vendor team.");
      if (actor.status !== "active") throw new HttpError(403, `${actor.name}'s access is disabled.`);
      return actor;
    }
    const id = req.get("x-vendor-user");
    let actor = id ? vdb.vendorUsers.find((user) => user.id === id) : null;
    if (id && !actor && required) throw new HttpError(401, "That team member no longer exists. Pick another user.");
    if (actor && actor.status !== "active") throw new HttpError(401, `${actor.name}'s access is disabled.`);
    if (!actor) {
      if (required) throw new HttpError(401, "Pick who is signed in first.");
      actor = vdb.vendorUsers.find((user) => user.role === "owner" && user.status === "active");
    }
    return actor;
  }

  async function state(actor) {
    const [vdb, gymDb] = await Promise.all([vendorStore.snapshot(), gymStore.snapshot()]);
    const fresh = vdb.vendorUsers.find((user) => user.id === actor.id && user.status === "active");
    if (!fresh) throw new HttpError(403, "This account no longer has vendor access.");
    const live = vdb.gyms.find((gym) => gym.live);
    const gymUsers = (await auth.listGymStaff()).map((user) => ({ ...user, gymId: user.gymId ?? live?.id ?? null, roleLabel: actions.GYM_ROLES[user.role] ?? user.role }));
    return { ...buildVendorState(vdb, gymDb, fresh, vendorStore.mode), auth: auth.enabled, gymUsers };
  }

  const mutate = (fn) => async (req, res, next) => {
    try {
      const actor = await actorFor(req, true);
      const extra = await fn(actor, req);
      res.json({ ...(await state(actor)), ...(extra && typeof extra === "object" ? extra : {}) });
    } catch (error) {
      next(error);
    }
  };

  router.get("/state", async (req, res, next) => {
    try {
      res.json(await state(await actorFor(req, false)));
    } catch (error) {
      next(error);
    }
  });

  const body = (req) => req.body ?? {};
  router.post("/gyms", mutate((actor, req) => actions.onboardGym(vendorStore, actor, body(req), auth)));
  router.post("/gyms/:id/users", mutate((actor, req) => actions.addGymUser(vendorStore, actor, req.params.id, body(req), auth)));
  router.patch("/gyms/:id", mutate((actor, req) => actions.updateGym(vendorStore, actor, req.params.id, body(req))));
  router.post("/gyms/:id/plan", mutate((actor, req) => actions.changePlan(vendorStore, actor, req.params.id, body(req))));
  router.post("/gyms/:id/renew", mutate((actor, req) => actions.renew(vendorStore, actor, req.params.id, body(req))));
  router.post("/gyms/:id/suspend", mutate((actor, req) => actions.suspend(vendorStore, actor, req.params.id, body(req))));
  router.post("/gyms/:id/reactivate", mutate((actor, req) => actions.reactivate(vendorStore, actor, req.params.id)));
  router.post("/gyms/:id/cancel", mutate((actor, req) => actions.cancel(vendorStore, actor, req.params.id, body(req))));
  router.post("/gyms/:id/notes", mutate((actor, req) => actions.addNote(vendorStore, actor, req.params.id, body(req))));
  router.post("/invoices/:id/pay", mutate((actor, req) => actions.payInvoice(vendorStore, actor, req.params.id, body(req))));
  router.post("/invoices/:id/void", mutate((actor, req) => actions.voidInvoice(vendorStore, actor, req.params.id)));
  router.patch("/plans/:id", mutate((actor, req) => actions.updatePlan(vendorStore, actor, req.params.id, body(req))));
  router.post("/users", mutate((actor, req) => actions.addUser(vendorStore, actor, body(req), auth)));
  router.patch("/users/:id", mutate((actor, req) => actions.updateUser(vendorStore, actor, req.params.id, body(req))));
  router.delete("/users/:id", mutate((actor, req) => actions.removeUser(vendorStore, actor, req.params.id)));

  return router;
}
