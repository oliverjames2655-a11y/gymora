"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { api } from "@/lib/api";
import { visitLabel } from "@/lib/format";
import { currentPosition } from "@/lib/location";
import { useBrand, useReloadBrand } from "./BrandProvider";
import { useGym } from "./GymProvider";
import { Card, Switch, inputClass } from "./ui";
import { BrandingFields, type BrandingForm } from "./vendor/BrandingFields";

/** The owner's own gym settings. Each card saves on its own and sends only its own fields. */
export function SettingsView() {
  const { data } = useGym();
  const brand = useBrand();
  if (!data || !brand) return null;
  const { gym } = data;
  const fee = (id: string) => String(data.plans.find((plan) => plan.id === id)?.price ?? "");
  const { slug, logo, primaryColor, secondaryColor, surface } = brand;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-4xl font-black tracking-tight">Settings</h1>
        <p className="text-white/50">Your gym&apos;s details, look, fees and store</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <Section title="Gym profile" hint="Your mobile and email are for GymManagement only. Your sign-in email does not change here." initial={{ name: gym.name, city: gym.city, ownerName: gym.ownerName ?? "", phone: gym.phone ?? "", email: gym.email ?? "" }}>
          {(form, set) => (
            <>
              <Text label="Gym name" required maxLength={60} value={form.name} onValue={(name) => set({ name })} />
              <Text label="City" required maxLength={40} value={form.city} onValue={(city) => set({ city })} />
              <Text label="Owner name" required maxLength={60} value={form.ownerName} onValue={(ownerName) => set({ ownerName })} />
              <Text label="Owner mobile" required inputMode="tel" placeholder="0300-1234567" value={form.phone} onValue={(phone) => set({ phone })} />
              <Text label="Contact email" required type="email" value={form.email} onValue={(email) => set({ email })} />
            </>
          )}
        </Section>
        <div className="space-y-4 lg:space-y-6">
          <LocationCard />
          <Section title="Shown to members" hint="Members see these in their Account tab. Leave a box empty to hide it." initial={{ hours: gym.hours, address: gym.address, deskPhone: gym.deskPhone }}>
            {(form, set) => (
              <>
                <Text label="Timings" maxLength={120} placeholder="Mon to Sat, 6 am to 11 pm" value={form.hours} onValue={(hours) => set({ hours })} />
                <Text label="Address" maxLength={160} value={form.address} onValue={(address) => set({ address })} />
                <Text label="Front desk WhatsApp" inputMode="tel" placeholder="0300-1234567" value={form.deskPhone} onValue={(deskPhone) => set({ deskPhone })} />
              </>
            )}
          </Section>
          <Section title="Membership fees" hint="Used for new members and renewals from now on. Past payments stay as they are." initial={{ monthly: fee("monthly"), quarterly: fee("quarterly"), annual: fee("annual") }} body={(fees) => ({ fees })}>
            {(form, set) => (
              <div className="grid gap-3 sm:grid-cols-3">
                <Money label="Monthly (Rs)" value={form.monthly} onValue={(monthly) => set({ monthly })} />
                <Money label="Quarterly (Rs)" value={form.quarterly} onValue={(quarterly) => set({ quarterly })} />
                <Money label="Annual (Rs)" value={form.annual} onValue={(annual) => set({ annual })} />
              </div>
            )}
          </Section>
          <Section title="Store" initial={{ storeOpen: gym.storeOpen, lowStockAt: String(gym.lowStockAt) }}>
            {(form, set) => (
              <>
                <Switch label="Members can buy in the app" hint="Off keeps the store visible but closes ordering" checked={form.storeOpen} onChange={(storeOpen) => set({ storeOpen })} />
                <Text label="Show low stock when this many are left" required type="number" min={0} max={1000} value={form.lowStockAt} onValue={(lowStockAt) => set({ lowStockAt })} />
              </>
            )}
          </Section>
        </div>
        <div className="lg:col-span-2">
          <Section<BrandingForm> title="Logo and theme" initial={{ slug, logo, primaryColor, secondaryColor, surface }}>
            {(form, set) => <BrandingFields value={form} name={brand.name} onChange={set} lockSlug />}
          </Section>
        </div>
      </div>
    </div>
  );
}

/** Members' scans count only near this spot. */
function LocationCard() {
  const { data, pending, run } = useGym();
  const [finding, setFinding] = useState(false);
  const [typed, setTyped] = useState("");
  const { location } = data!.gym;
  const save = async () => {
    setFinding(true);
    await run(async () => api.saveSettings({ location: await currentPosition() }), "Gym location saved");
    setFinding(false);
  };
  const saveTyped = async () => {
    const [, lat, lng] = /^\s*\(?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\)?\s*$/.exec(typed) ?? [];
    const ok = await run(async () => {
      if (!lat) throw new Error("Paste both numbers, like 24.8138, 67.0672");
      return api.saveSettings({ location: { lat: Number(lat), lng: Number(lng), accuracy: 0 } });
    }, "Gym location saved");
    if (ok) setTyped("");
  };
  return (
    <Card className="p-4 lg:p-6">
      <h2 className="text-lg font-black">Gym location</h2>
      <p className="text-sm text-white/50">Stand inside the gym with your phone and press the button. Members can mark attendance only near this spot.</p>
      {location ? (
        <p className="mt-4 text-sm">
          <span className="font-bold text-emerald-300">Location set</span> <span className="text-white/50">· {visitLabel(location.setAt, data!.today)} ·</span>{" "}
          <a href={`https://www.google.com/maps?q=${location.lat},${location.lng}`} target="_blank" rel="noreferrer" className="font-semibold text-brand-ink">See on map</a>
        </p>
      ) : <p className="mt-4 text-sm font-bold text-amber-300">Not set yet</p>}
      {(location?.accuracy ?? 0) > 100 && <p className="mt-2 text-sm text-amber-300">Saved, but it may be off by about {Math.round(location!.accuracy!)} m. Check it on the map. If the point is wrong, paste the right one below.</p>}
      <button type="button" disabled={pending || finding} onClick={() => void save()} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3 text-on-brand disabled:opacity-40 sm:w-auto sm:px-8">
        <MapPin size={18} /> <span className="font-black">{finding ? "Finding your location…" : location ? "Update to my current location" : "Use my current location"}</span>
      </button>
      <form
        className="mt-4 border-t border-white/10 pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void saveTyped();
        }}
      >
        <Text label="Or paste the exact point" required placeholder="24.8138, 67.0672" value={typed} onValue={setTyped} />
        <p className="mt-1 text-xs text-white/45">In Google Maps, press and hold on your gym, then copy the two numbers.</p>
        <button type="submit" disabled={pending || finding || !typed.trim()} className="mt-3 w-full rounded-2xl bg-white/10 py-3 disabled:opacity-40 sm:w-auto sm:px-8"><span className="font-bold">Save this point</span></button>
      </form>
    </Card>
  );
}

function Section<T extends object>({ title, hint, initial, body, children }: { title: string; hint?: string; initial: T; body?: (form: T) => unknown; children: (form: T, set: (patch: Partial<T>) => void) => ReactNode }) {
  const { pending, run } = useGym();
  const reloadBrand = useReloadBrand();
  const [edits, setEdits] = useState<Partial<T>>({});
  const form = { ...initial, ...edits };
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  return (
    <Card className="p-4 lg:p-6">
      <h2 className="text-lg font-black">{title}</h2>
      {hint && <p className="text-sm text-white/50">{hint}</p>}
      <form
        className="mt-4 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!(await run(() => api.saveSettings(body ? body(form) : form), `${title} saved`))) return;
          await reloadBrand().catch(() => {}); // saved already; the new look shows on the next load
          setEdits({});
        }}
      >
        {children(form, (patch) => setEdits((current) => ({ ...current, ...patch })))}
        <button type="submit" disabled={pending || !dirty} className="w-full rounded-2xl bg-brand py-3 text-on-brand disabled:opacity-40 sm:w-auto sm:px-8"><span className="font-black">Save</span></button>
      </form>
    </Card>
  );
}

function Text({ label, onValue, ...input }: { label: string; onValue: (value: string) => void } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm text-white/55">
      {label}
      <input {...input} onChange={(event) => onValue(event.target.value)} className={inputClass} />
    </label>
  );
}

const Money = (props: { label: string; value: string; onValue: (value: string) => void }) => <Text {...props} required type="number" inputMode="numeric" min={1} step={1} />;
