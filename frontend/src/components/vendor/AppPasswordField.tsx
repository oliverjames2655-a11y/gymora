import { Field, Input } from "./kit";

/** Optional: with it, the gym's member emails go out from the gym's own Gmail instead of ours. */
export function AppPasswordField({ value, onValue, email, label = "Email app password (optional)" }: { value: string; onValue: (value: string) => void; email: string; label?: string }) {
  return (
    <div>
      <Field label={label} hint={`Only if member emails should go directly from ${email.trim() || "the gym's email"}. Leave it empty and we send them for you, with the gym's name and email shown.`}>
        <Input type="password" value={value} onChange={(e) => onValue(e.target.value)} placeholder="16 letters from Google" pattern="\s*([A-Za-z]\s*){16}" title="The 16 letters Google shows for an app password, not the normal email password" autoComplete="new-password" />
      </Field>
      <p className="mt-1 text-xs text-white/40">
        For Gmail or Google Workspace, with 2-Step Verification on. <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="font-bold text-brand-ink underline underline-offset-2">Make one here</a>. We keep it encrypted.
      </p>
    </div>
  );
}
