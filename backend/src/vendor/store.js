import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { HttpError } from "../errors.js";
import { buildVendorSeed } from "./seed.js";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "vendor.json");

const TABLES = {
  saasPlans: "saas_plans",
  vendorUsers: "vendor_users",
  gyms: "gyms",
  subscriptions: "subscriptions",
  vendorInvoices: "vendor_invoices",
  gymStats: "gym_stats",
  vendorActivity: "vendor_activity",
};

const SEED_ORDER = ["saasPlans", "vendorUsers", "gyms", "subscriptions", "vendorInvoices", "gymStats", "vendorActivity"];

const toSnake = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (key) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const toRow = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [toSnake(k), v]));
const fromRow = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamel(k), v]));

function createLocalStore() {
  let db;
  try {
    db = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(db.gyms) || db.gyms.length === 0) throw new Error("empty");
  } catch {
    db = buildVendorSeed();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  }
  const save = () => fs.writeFileSync(file, JSON.stringify(db, null, 2));
  const rows = (table) => {
    if (!TABLES[table]) throw new Error(`Unknown table ${table}`);
    db[table] ??= [];
    return db[table];
  };

  return {
    mode: "local",
    async snapshot() {
      return structuredClone(db);
    },
    async insert(table, row) {
      rows(table).push(row);
      save();
    },
    async update(table, id, patch) {
      const row = rows(table).find((item) => item.id === id);
      if (!row) throw new HttpError(404, "Record not found");
      Object.assign(row, patch);
      save();
    },
    async remove(table, id) {
      db[table] = rows(table).filter((item) => item.id !== id);
      save();
    },
  };
}

function fail(error) {
  if (/'settings' column/.test(error.message || "")) throw new HttpError(503, "These settings are not set up yet. Run supabase/store-settings-migration.sql in the Supabase SQL editor.");
  const missing = /relation|does not exist|Could not find the table/i.test(error.message || "");
  const hint = missing ? "Vendor tables are missing in Supabase. Run supabase/schema.sql, then restart the API." : "Supabase error.";
  throw new HttpError(500, `${hint} (${error.code ?? "no code"}: ${error.message})`);
}

async function createSupabaseStore() {
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existing, error } = await supabase.from("saas_plans").select("id").limit(1);
  if (error) fail(error);
  if (!existing.length) {
    const seed = buildVendorSeed();
    for (const table of SEED_ORDER) {
      const list = seed[table].map(toRow);
      for (let i = 0; i < list.length; i += 200) {
        const { error: insertError } = await supabase.from(TABLES[table]).insert(list.slice(i, i + 200));
        if (insertError) fail(insertError);
      }
    }
    console.log("Seeded Supabase with vendor demo data.");
  }

  return {
    mode: "supabase",
    async snapshot() {
      const entries = await Promise.all(
        Object.entries(TABLES).map(async ([key, table]) => {
          let query = supabase.from(table).select("*");
          if (table === "vendor_activity") query = query.order("created_at", { ascending: false }).limit(500);
          const { data, error: readError } = await query;
          if (readError) fail(readError);
          return [key, data.map(fromRow)];
        }),
      );
      return Object.fromEntries(entries);
    },
    async insert(table, row) {
      const { error: insertError } = await supabase.from(TABLES[table]).insert(toRow(row));
      if (insertError) fail(insertError);
    },
    async update(table, id, patch) {
      const { error: updateError } = await supabase.from(TABLES[table]).update(toRow(patch)).eq("id", id);
      if (updateError) fail(updateError);
    },
    async remove(table, id) {
      const { error: deleteError } = await supabase.from(TABLES[table]).delete().eq("id", id);
      if (deleteError) fail(deleteError);
    },
  };
}

export async function createVendorStore() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) return createSupabaseStore();
  return createLocalStore();
}
