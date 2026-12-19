import crypto from "crypto";

const WINDOW_MS = 30_000;

const configured = process.env.GATE_SECRET;
if (!configured || /^change/i.test(configured)) {
  console.warn("GATE_SECRET is not set to a random value. Gate QR codes can be forged; set it in backend/.env.");
}

function secret() {
  return configured || "gympulse-demo-gate";
}

function codeFor(bucket) {
  return crypto.createHmac("sha256", secret()).update(String(bucket)).digest("base64url").slice(0, 10);
}

export function currentGate() {
  const bucket = Math.floor(Date.now() / WINDOW_MS);
  const secondsLeft = Math.max(1, Math.ceil((WINDOW_MS - (Date.now() % WINDOW_MS)) / 1000));
  return { code: codeFor(bucket), secondsLeft, windowSeconds: 30 };
}

export function validGate(code) {
  if (!code || typeof code !== "string") return false;
  const bucket = Math.floor(Date.now() / WINDOW_MS);
  return code === codeFor(bucket) || code === codeFor(bucket - 1);
}
