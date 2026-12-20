import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "./seed.js";
import { PRODUCTS } from "./catalog.js";
import { HttpError } from "./errors.js";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "db.json");

// Rows from before per-gym data have no gym id: they belong to the live gym.
export const ownedBy = (gym) => (row) => (row.gymId ? row.gymId === gym.id : Boolean(gym.live));

/** A new gym's store starts with the standard price list and no stock. */
export function starterProducts(gym) {
  return PRODUCTS.map((product) => ({ ...product, id: `${gym.id}-${product.id}`, stock: product.trackStock ? 0 : null, gymId: gym.id }));
}

function readLocal() {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(parsed.members) || parsed.members.length === 0) throw new Error("empty");
    return parsed;
  } catch {
    const seeded = buildSeed();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(seeded, null, 2));
    return seeded;
  }
}

function createMemoryStore() {
  let db = readLocal();
  const save = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  };
  const envOwner = () => {
    const email = (process.env.GYM_OWNER_EMAIL || process.env.SMTP_USER || "").trim().toLowerCase();
    return email ? { name: process.env.GYM_OWNER_NAME || "Gym owner", email } : null;
  };
  return {
    mode: "local",
    /** Every gym's rows, each with its gymId (null = live gym). */
    async snapshot() {
      return structuredClone(db);
    },
    /** The same store, limited to one gym's rows. */
    forGym(gym) {
      const mine = ownedBy(gym);
      const find = (table, id, label) => {
        const row = db[table].find((item) => item.id === id && mine(item));
        if (!row) throw new HttpError(404, `${label} not found`);
        return row;
      };
      const push = (table, row) => {
        db[table].push({ ...row, gymId: gym.id });
        save();
      };
      return {
        mode: "local",
        async snapshot() {
          if (!gym.live && !db.products.some(mine)) {
            db.products.push(...starterProducts(gym));
            save();
          }
          const pick = (table) => structuredClone(db[table].filter(mine));
          return { members: pick("members"), payments: pick("payments"), checkins: pick("checkins"), products: pick("products"), orders: pick("orders") };
        },
        insertMember: async (row) => push("members", row),
        insertPayment: async (row) => push("payments", row),
        insertCheckin: async (row) => push("checkins", row),
        insertOrder: async (row) => push("orders", row),
        async updateMember(id, patch) {
          Object.assign(find("members", id, "Member"), patch);
          save();
        },
        async updateOrder(id, patch) {
          Object.assign(find("orders", id, "Request"), patch);
          save();
        },
        async updateProduct(id, patch) {
          Object.assign(find("products", id, "Product"), patch);
          save();
        },
        gymOwner: async () => envOwner(),
      };
    },
  };
}

function mapMember(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    authUserId: row.auth_user_id,
    gymId: row.gym_id ?? null,
    gender: row.gender,
    joinedOn: row.joined_on,
    plan: row.plan,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
  };
}

function mapPayment(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    gymId: row.gym_id ?? null,
    plan: row.plan,
    amount: row.amount,
    method: row.method,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    createdAt: row.created_at,
  };
}

function mapCheckin(row) {
  return { id: row.id, memberId: row.member_id, gymId: row.gym_id ?? null, at: row.at, source: row.source };
}

function mapProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: row.price,
    unit: row.unit,
    emoji: row.emoji,
    trackStock: row.track_stock,
    stock: row.stock,
    sortOrder: row.sort_order,
    gymId: row.gym_id ?? null,
  };
}

function mapOrder(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    productId: row.product_id,
    quantity: row.quantity,
    note: row.note ?? "",
    status: row.status,
    amount: row.amount,
    createdAt: row.created_at,
    gymId: row.gym_id ?? null,
  };
}

function productRow(product) {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    description: product.description,
    price: product.price,
    unit: product.unit,
    emoji: product.emoji,
    track_stock: product.trackStock,
    stock: product.stock,
    sort_order: product.sortOrder,
    ...(product.gymId ? { gym_id: product.gymId } : {}),
  };
}

function memberRow(member) {
  return {
    id: member.id,
    name: member.name,
    phone: member.phone,
    email: member.email,
    gender: member.gender,
    joined_on: member.joinedOn,
    plan: member.plan,
    starts_on: member.startsOn,
    ends_on: member.endsOn,
    ...(member.authUserId ? { auth_user_id: member.authUserId } : {}),
  };
}

function throwDb(error) {
  if (/gym_id/.test(error.message || "")) {
    throw new HttpError(500, `Gym data columns are missing. Run supabase/gym-data-migration.sql in the Supabase SQL editor, then restart the API. (${error.code ?? "no code"}: ${error.message})`);
  }
  const missing = /relation|does not exist|Could not find the table/i.test(error.message || "");
  const rls = /row-level security|permission denied/i.test(error.message || "");
  const hint = missing
    ? "Supabase tables are missing. Run supabase/schema.sql in the SQL editor, then restart the API."
    : rls
      ? "Supabase refused the write. SUPABASE_SERVICE_ROLE_KEY must be the secret key (sb_secret_...), not the publishable key."
      : "Supabase error.";
  throw new HttpError(500, `${hint} (${error.code ?? "no code"}: ${error.message})`);
}

async function chunkInsert(supabase, table, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + 200));
    if (error) throwDb(error);
  }
}

async function createSupabaseStore() {
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (/^sb_publishable_/.test(process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new HttpError(500, "SUPABASE_SERVICE_ROLE_KEY is the publishable key. Use the secret key (sb_secret_...) from Project Settings > API Keys.");
  }
  const { data: existing, error } = await supabase.from("members").select("id").limit(1);
  if (error) throwDb(error);
  if (!existing.length) {
    const seed = buildSeed();
    await chunkInsert(supabase, "members", seed.members.map(memberRow));
    await chunkInsert(supabase, "payments", seed.payments.map((payment) => ({
      id: payment.id,
      member_id: payment.memberId,
      plan: payment.plan,
      amount: payment.amount,
      method: payment.method,
      period_start: payment.periodStart,
      period_end: payment.periodEnd,
      created_at: payment.createdAt,
    })));
    await chunkInsert(supabase, "checkins", seed.checkins.map((checkin) => ({
      id: checkin.id,
      member_id: checkin.memberId,
      at: checkin.at,
      source: checkin.source,
    })));
    await chunkInsert(supabase, "products", seed.products.map(productRow));
    await chunkInsert(supabase, "orders", seed.orders.map((order) => ({
      id: order.id,
      member_id: order.memberId,
      product_id: order.productId,
      quantity: order.quantity,
      note: order.note,
      status: order.status,
      amount: order.amount,
      created_at: order.createdAt,
    })));
    console.log("Seeded empty Supabase project with GymPulse demo data.");
  }

  const since = () => new Date(Date.now() - 120 * 86400000).toISOString();
  const read = async (queries) => {
    const results = await Promise.all(queries);
    for (const result of results) if (result.error) throwDb(result.error);
    const [members, payments, checkins, products, orders] = results.map((result) => result.data);
    return {
      members: members.map(mapMember),
      payments: payments.map(mapPayment),
      checkins: checkins.map(mapCheckin),
      products: products.map(mapProduct),
      orders: orders.map(mapOrder),
    };
  };

  return {
    mode: "supabase",
    /** Every gym's rows, each with its gymId (null = live gym). */
    async snapshot() {
      return read([
        supabase.from("members").select("*"),
        supabase.from("payments").select("*"),
        supabase.from("checkins").select("*").gte("at", since()),
        supabase.from("products").select("*"),
        supabase.from("orders").select("*"),
      ]);
    },
    /** The same store, limited to one gym's rows. */
    forGym(gym) {
      // gym.id is a uuid from our own gyms table, safe inside the filter string.
      const mine = (query) => (gym.live ? query.or(`gym_id.eq.${gym.id},gym_id.is.null`) : query.eq("gym_id", gym.id));
      const insert = async (table, row) => {
        const { error } = await supabase.from(table).insert({ ...row, gym_id: gym.id });
        if (error) throwDb(error);
      };
      const update = async (table, id, row) => {
        const { error } = await mine(supabase.from(table).update(row).eq("id", id));
        if (error) throwDb(error);
      };
      return {
        mode: "supabase",
        async snapshot() {
          const db = await read([
            mine(supabase.from("members").select("*")),
            mine(supabase.from("payments").select("*")),
            mine(supabase.from("checkins").select("*").gte("at", since())),
            mine(supabase.from("products").select("*")),
            mine(supabase.from("orders").select("*")),
          ]);
          if (!gym.live && !db.products.length) {
            const starter = starterProducts(gym);
            const { error } = await supabase.from("products").upsert(starter.map(productRow), { onConflict: "id", ignoreDuplicates: true });
            if (error) throwDb(error);
            db.products = starter;
          }
          return db;
        },
        insertMember: (row) => insert("members", memberRow(row)),
        async updateMember(id, patch) {
          const row = {};
          if (patch.plan) row.plan = patch.plan;
          if (patch.startsOn) row.starts_on = patch.startsOn;
          if (patch.endsOn) row.ends_on = patch.endsOn;
          if (patch.email !== undefined) row.email = patch.email;
          if (patch.authUserId !== undefined) row.auth_user_id = patch.authUserId;
          await update("members", id, row);
        },
        insertPayment: (row) => insert("payments", {
          id: row.id,
          member_id: row.memberId,
          plan: row.plan,
          amount: row.amount,
          method: row.method,
          period_start: row.periodStart,
          period_end: row.periodEnd,
          created_at: row.createdAt,
        }),
        insertCheckin: (row) => insert("checkins", { id: row.id, member_id: row.memberId, at: row.at, source: row.source }),
        insertOrder: (row) => insert("orders", {
          id: row.id,
          member_id: row.memberId,
          product_id: row.productId,
          quantity: row.quantity,
          note: row.note,
          status: row.status,
          amount: row.amount,
          created_at: row.createdAt,
        }),
        updateOrder: (id, patch) => update("orders", id, { status: patch.status }),
        updateProduct: (id, patch) => update("products", id, { stock: patch.stock }),
        async gymOwner() {
          const { data: rows, error } = await supabase.from("gym_staff").select("name,email,role,gym_id").eq("status", "active");
          if (error) throwDb(error);
          const data = rows.filter((row) => (row.gym_id ? row.gym_id === gym.id : gym.live));
          const owner = data.find((row) => row.role === "owner") ?? data[0];
          if (owner?.email) return { name: owner.name, email: owner.email.toLowerCase() };
          const email = (process.env.GYM_OWNER_EMAIL || process.env.SMTP_USER || "").trim().toLowerCase();
          return email ? { name: process.env.GYM_OWNER_NAME || "Gym owner", email } : null;
        },
      };
    },
  };
}

export async function createStore() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log("GymPulse API using Supabase.");
    return createSupabaseStore();
  }
  console.log("SUPABASE_URL is not set. GymPulse API is using the local JSON database.");
  return createMemoryStore();
}
