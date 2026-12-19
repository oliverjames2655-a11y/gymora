import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "./seed.js";
import { HttpError } from "./errors.js";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "db.json");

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
  return {
    mode: "local",
    async snapshot() {
      return structuredClone(db);
    },
    async insertMember(row) {
      db.members.push(row);
      save();
    },
    async updateMember(id, patch) {
      const member = db.members.find((item) => item.id === id);
      if (!member) throw new HttpError(404, "Member not found");
      Object.assign(member, patch);
      save();
    },
    async insertPayment(row) {
      db.payments.push(row);
      save();
    },
    async insertCheckin(row) {
      db.checkins.push(row);
      save();
    },
    async insertOrder(row) {
      db.orders.push(row);
      save();
    },
    async updateOrder(id, patch) {
      const order = db.orders.find((item) => item.id === id);
      if (!order) throw new HttpError(404, "Request not found");
      Object.assign(order, patch);
      save();
    },
    async updateProduct(id, patch) {
      const product = db.products.find((item) => item.id === id);
      if (!product) throw new HttpError(404, "Product not found");
      Object.assign(product, patch);
      save();
    },
    async gymOwner() {
      const email = (process.env.GYM_OWNER_EMAIL || process.env.SMTP_USER || "").trim().toLowerCase();
      if (!email) return null;
      return { name: process.env.GYM_OWNER_NAME || "Gym owner", email };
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
    plan: row.plan,
    amount: row.amount,
    method: row.method,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    createdAt: row.created_at,
  };
}

function mapCheckin(row) {
  return { id: row.id, memberId: row.member_id, at: row.at, source: row.source };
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
    await chunkInsert(supabase, "products", seed.products.map((product) => ({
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
    })));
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

  return {
    mode: "supabase",
    async snapshot() {
      const since = new Date(Date.now() - 120 * 86400000).toISOString();
      const [members, payments, checkins, products, orders] = await Promise.all([
        supabase.from("members").select("*"),
        supabase.from("payments").select("*"),
        supabase.from("checkins").select("*").gte("at", since),
        supabase.from("products").select("*"),
        supabase.from("orders").select("*"),
      ]);
      for (const result of [members, payments, checkins, products, orders]) {
        if (result.error) throwDb(result.error);
      }
      return {
        members: members.data.map(mapMember),
        payments: payments.data.map(mapPayment),
        checkins: checkins.data.map(mapCheckin),
        products: products.data.map(mapProduct),
        orders: orders.data.map(mapOrder),
      };
    },
    async insertMember(row) {
      const { error } = await supabase.from("members").insert(memberRow(row));
      if (error) throwDb(error);
    },
    async updateMember(id, patch) {
      const row = {};
      if (patch.plan) row.plan = patch.plan;
      if (patch.startsOn) row.starts_on = patch.startsOn;
      if (patch.endsOn) row.ends_on = patch.endsOn;
      if (patch.email !== undefined) row.email = patch.email;
      if (patch.authUserId !== undefined) row.auth_user_id = patch.authUserId;
      const { error } = await supabase.from("members").update(row).eq("id", id);
      if (error) throwDb(error);
    },
    async insertPayment(row) {
      const { error } = await supabase.from("payments").insert({
        id: row.id,
        member_id: row.memberId,
        plan: row.plan,
        amount: row.amount,
        method: row.method,
        period_start: row.periodStart,
        period_end: row.periodEnd,
        created_at: row.createdAt,
      });
      if (error) throwDb(error);
    },
    async insertCheckin(row) {
      const { error } = await supabase.from("checkins").insert({
        id: row.id,
        member_id: row.memberId,
        at: row.at,
        source: row.source,
      });
      if (error) throwDb(error);
    },
    async insertOrder(row) {
      const { error } = await supabase.from("orders").insert({
        id: row.id,
        member_id: row.memberId,
        product_id: row.productId,
        quantity: row.quantity,
        note: row.note,
        status: row.status,
        amount: row.amount,
        created_at: row.createdAt,
      });
      if (error) throwDb(error);
    },
    async updateOrder(id, patch) {
      const { error } = await supabase.from("orders").update({ status: patch.status }).eq("id", id);
      if (error) throwDb(error);
    },
    async updateProduct(id, patch) {
      const { error } = await supabase.from("products").update({ stock: patch.stock }).eq("id", id);
      if (error) throwDb(error);
    },
    async gymOwner() {
      const { data, error } = await supabase.from("gym_staff").select("name,email,role").eq("status", "active");
      if (error) throwDb(error);
      const owner = data.find((row) => row.role === "owner") ?? data[0];
      if (owner?.email) return { name: owner.name, email: owner.email.toLowerCase() };
      const email = (process.env.GYM_OWNER_EMAIL || process.env.SMTP_USER || "").trim().toLowerCase();
      return email ? { name: process.env.GYM_OWNER_NAME || "Gym owner", email } : null;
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
