import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "./seed.js";
import { PRODUCTS } from "./catalog.js";
import { addDays, karachiDateKey, weekMonday } from "./dates.js";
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
    return { routines: [], workouts: [], productImages: [], ...parsed };
  } catch {
    const seeded = buildSeed();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(seeded, null, 2));
    return { routines: [], workouts: [], productImages: [], ...seeded };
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
    productImage: async (productId) => db.productImages.find((item) => item.productId === productId)?.image ?? null,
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
        gym,
        async snapshot() {
          if (!gym.live && !db.products.some(mine)) {
            db.products.push(...starterProducts(gym));
            save();
          }
          const pick = (table) => structuredClone(db[table].filter(mine));
          return { members: pick("members"), payments: pick("payments"), checkins: pick("checkins"), products: pick("products"), orders: pick("orders"), routines: pick("routines"), workouts: pick("workouts") };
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
        insertProduct: async (row) => push("products", row),
        async saveProductImage(productId, image) {
          db.productImages = db.productImages.filter((item) => item.productId !== productId);
          if (image) push("productImages", { productId, image });
          else save();
        },
        async updateProduct(id, patch) {
          Object.assign(find("products", id, "Product"), patch);
          save();
        },
        insertRoutine: async (row) => push("routines", row),
        async updateRoutine(id, patch) {
          Object.assign(find("routines", id, "Routine"), patch);
          save();
        },
        async deleteRoutine(id) {
          const row = find("routines", id, "Routine");
          db.routines = db.routines.filter((item) => item !== row);
          for (const member of db.members) if (member.routineId === id) Object.assign(member, { routineId: null, routineAssignedOn: null });
          save();
        },
        async assignRoutine(memberIds, patch) {
          for (const id of memberIds) Object.assign(find("members", id, "Member"), patch);
          save();
        },
        async assignTrainer(memberIds, trainerId) {
          for (const id of memberIds) find("members", id, "Member").trainerId = trainerId;
          save();
        },
        workoutDates: async (memberId) => db.workouts.filter((item) => mine(item) && item.memberId === memberId && item.done.length).map((item) => item.date),
        async saveWorkout(row) {
          const existing = db.workouts.find((item) => item.memberId === row.memberId && item.date === row.date);
          if (!existing) return push("workouts", row);
          existing.done = row.done;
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
    routineId: row.routine_id ?? null,
    routineAssignedOn: row.routine_assigned_on ?? null,
    trainerId: row.trainer_id ?? null,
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
    active: row.active ?? true,
    stockStatus: row.stock_status ?? "auto",
    imageVersion: row.image_version ?? null,
    gymId: row.gym_id ?? null,
  };
}

function mapOrder(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    productId: row.product_id,
    productName: row.product_name ?? null,
    quantity: row.quantity,
    note: row.note ?? "",
    status: row.status,
    amount: row.amount,
    createdAt: row.created_at,
    gymId: row.gym_id ?? null,
  };
}

function mapRoutine(row) {
  return { id: row.id, gymId: row.gym_id, name: row.name, level: row.level, note: row.note, days: row.days, createdAt: row.created_at, updatedAt: row.updated_at };
}

function routineRow(patch) {
  return { name: patch.name, level: patch.level, note: patch.note, days: patch.days, updated_at: patch.updatedAt };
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

const PRODUCT_COLUMNS = {
  name: "name", category: "category", description: "description", price: "price", unit: "unit", emoji: "emoji",
  trackStock: "track_stock", stock: "stock", active: "active", stockStatus: "stock_status", imageVersion: "image_version",
};

/** Only the columns in the patch, so a stock change works before store-settings-migration.sql is run. */
function productColumns(patch) {
  return Object.fromEntries(Object.entries(PRODUCT_COLUMNS).filter(([key]) => patch[key] !== undefined).map(([key, column]) => [column, patch[key]]));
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
    ...(member.routineId ? { routine_id: member.routineId, routine_assigned_on: member.routineAssignedOn } : {}),
  };
}

const noTable = (error) => ["PGRST205", "42P01"].includes(error.code);

function throwDb(error) {
  if (/routine|workouts/.test(error.message || "") && (noTable(error) || ["PGRST204", "42703"].includes(error.code))) {
    throw new HttpError(503, `Exercise routines are not set up yet. Run supabase/routines-migration.sql in the Supabase SQL editor. (${error.code})`);
  }
  if (/product_images|image_version|stock_status|'active' column|products_category_check/.test(error.message || "")) {
    throw new HttpError(503, `The new store options are not set up yet. Run supabase/store-settings-migration.sql in the Supabase SQL editor. (${error.code})`);
  }
  if (/trainer_id/.test(error.message || "")) {
    throw new HttpError(503, `Trainers are not set up yet. Run supabase/roles-migration.sql in the Supabase SQL editor. (${error.code})`);
  }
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
    const [members, payments, checkins, products, orders = []] = results.map((result) => result.data);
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
    async productImage(productId) {
      const { data, error } = await supabase.from("product_images").select("image").eq("product_id", productId).limit(1);
      if (error) throwDb(error);
      return data[0]?.image ?? null;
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
      // Until routines-migration.sql is run, the rest of the app works and routines are simply empty.
      const readRoutines = async () => {
        const { data, error } = await mine(supabase.from("routines").select("*"));
        if (error && !noTable(error)) throwDb(error);
        return (data ?? []).map(mapRoutine);
      };
      const readOrders = async () => {
        const rows = [];
        for (let start = 0; ; start += 1000) { // the API returns 1,000 rows at most
          const { data, error } = await mine(supabase.from("orders").select("*")).order("id").range(start, start + 999);
          if (error) throwDb(error);
          rows.push(...data.map(mapOrder));
          if (data.length < 1000) return rows;
        }
      };
      const readWorkouts = async () => {
        const rows = [];
        const from = weekMonday(karachiDateKey());
        for (let start = 0; ; start += 1000) { // the API returns 1,000 rows at most
          const { data, error } = await mine(supabase.from("workouts").select("*").gte("date", from).lte("date", addDays(from, 6)))
            .order("member_id").order("date").range(start, start + 999);
          if (error && !noTable(error)) throwDb(error);
          rows.push(...(data ?? []).map((row) => ({ memberId: row.member_id, date: row.date, done: row.done })));
          if ((data ?? []).length < 1000) return rows;
        }
      };
      return {
        mode: "supabase",
        gym,
        async snapshot() {
          const [db, orders, routines, workouts] = await Promise.all([read([
            mine(supabase.from("members").select("*")),
            mine(supabase.from("payments").select("*")),
            mine(supabase.from("checkins").select("*").gte("at", since())),
            mine(supabase.from("products").select("*")),
          ]), readOrders(), readRoutines(), readWorkouts()]);
          Object.assign(db, { orders, routines, workouts });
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
          if (patch.name) row.name = patch.name;
          if (patch.phone) row.phone = patch.phone;
          if (patch.gender) row.gender = patch.gender;
          if (patch.routineId !== undefined) Object.assign(row, { routine_id: patch.routineId, routine_assigned_on: patch.routineAssignedOn });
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
        async insertOrder(row) {
          const order = {
            id: row.id,
            member_id: row.memberId,
            product_id: row.productId,
            quantity: row.quantity,
            note: row.note,
            status: row.status,
            amount: row.amount,
            created_at: row.createdAt,
            gym_id: gym.id,
          };
          let { error } = await supabase.from("orders").insert({ ...order, product_name: row.productName });
          // Until store-settings-migration.sql is run, members can still buy; only the saved name is missing.
          if (error?.code === "PGRST204") ({ error } = await supabase.from("orders").insert(order));
          if (error) throwDb(error);
        },
        updateOrder: (id, patch) => update("orders", id, { status: patch.status }),
        updateProduct: (id, patch) => update("products", id, productColumns(patch)),
        insertProduct: (row) => insert("products", { ...productRow(row), ...productColumns(row) }),
        async saveProductImage(productId, image) {
          const { error } = image
            ? await supabase.from("product_images").upsert({ product_id: productId, gym_id: gym.id, image }, { onConflict: "product_id" })
            : await mine(supabase.from("product_images").delete().eq("product_id", productId));
          if (error) throwDb(error);
        },
        insertRoutine: (row) => insert("routines", { id: row.id, ...routineRow(row), created_at: row.createdAt }),
        updateRoutine: (id, patch) => update("routines", id, routineRow(patch)),
        async deleteRoutine(id) {
          // Members on it are taken off by the foreign key (on delete set null).
          const { error } = await mine(supabase.from("routines").delete().eq("id", id));
          if (error) throwDb(error);
        },
        async assignRoutine(memberIds, patch) {
          for (let i = 0; i < memberIds.length; i += 100) {
            const { error } = await mine(supabase.from("members")
              .update({ routine_id: patch.routineId, routine_assigned_on: patch.routineAssignedOn })
              .in("id", memberIds.slice(i, i + 100)));
            if (error) throwDb(error);
          }
        },
        async assignTrainer(memberIds, trainerId) {
          for (let i = 0; i < memberIds.length; i += 100) {
            const { error } = await mine(supabase.from("members").update({ trainer_id: trainerId }).in("id", memberIds.slice(i, i + 100)));
            if (error) throwDb(error);
          }
        },
        /** The days a member ticked something, newest first. The API returns 1,000 rows at most, plenty for a streak. */
        async workoutDates(memberId) {
          const { data, error } = await mine(supabase.from("workouts").select("date,done").eq("member_id", memberId)).order("date", { ascending: false }).limit(1000);
          if (error) throwDb(error);
          return data.filter((row) => row.done.length).map((row) => row.date);
        },
        async saveWorkout(row) {
          const { error } = await supabase.from("workouts")
            .upsert({ member_id: row.memberId, date: row.date, done: row.done, gym_id: gym.id }, { onConflict: "member_id,date" });
          if (error) throwDb(error);
        },
        async gymOwner() {
          const { data: rows, error } = await supabase.from("gym_staff").select("name,email,role,gym_id").eq("status", "active").order("created_at");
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
