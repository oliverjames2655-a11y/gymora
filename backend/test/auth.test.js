import assert from "node:assert/strict";
import test from "node:test";
import { provisionLogin } from "../src/auth.js";

test("provisioning returns the newly created Auth account", async () => {
  const admin = { auth: { admin: {
    async createUser(input) {
      assert.deepEqual(input, { email: "coach@example.com", password: "example-password", email_confirm: true });
      return { data: { user: { id: "new-account" } } };
    },
  } } };
  assert.deepEqual(await provisionLogin(admin, "coach@example.com", "example-password"), { id: "new-account", existing: false });
});

test("existing verified accounts are linked without replacing their password", async () => {
  const pages = [];
  const admin = { auth: { admin: {
    async createUser() {
      return { error: { code: "email_exists" } };
    },
    async listUsers({ page }) {
      pages.push(page);
      return page === 1
        ? { data: { nextPage: 2, users: [] } }
        : { data: { nextPage: null, users: [{ id: "existing", email: "Coach@example.com", email_confirmed_at: "verified" }] } };
    },
  } } };
  assert.deepEqual(await provisionLogin(admin, "coach@example.com", "example-password"), { id: "existing", existing: true });
  assert.deepEqual(pages, [1, 2]);
});

test("mustBeNew refuses an email that already has a login", async () => {
  const admin = { auth: { admin: {
    async createUser() {
      return { error: { code: "email_exists" } };
    },
  } } };
  await assert.rejects(() => provisionLogin(admin, "coach@example.com", "example-password", { mustBeNew: true }), { status: 409 });
});

test("an unverified account cannot be linked", async () => {
  const admin = { auth: { admin: {
    listUsers: async () => ({ data: { nextPage: null, users: [{ id: "unverified", email: "coach@example.com" }] } }),
  } } };
  await assert.rejects(() => provisionLogin(admin, "coach@example.com"), { status: 409 });
  await assert.rejects(() => provisionLogin(admin, "missing@example.com"), { status: 404 });
});
