"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { MODE_KEY, type Mode } from "@/lib/theme";

const EVENT = "gymora-mode";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const read = (): Mode => (document.documentElement.dataset.mode === "light" ? "light" : "dark");

function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** Pill switch with a sliding knob; the choice is saved on this device. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const mode = useSyncExternalStore(subscribe, read, () => "dark" as Mode);
  const light = mode === "light";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      title={light ? "Dark mode" : "Light mode"}
      onClick={() => setMode(light ? "dark" : "light")}
      className={`relative inline-flex h-8 w-[60px] shrink-0 items-center rounded-full border border-white/10 bg-white/[0.06] p-0.5 transition-colors hover:border-white/20 ${className}`}
    >
      <Moon size={13} aria-hidden className={`absolute left-2 transition-opacity ${light ? "opacity-50" : "opacity-0"}`} />
      <Sun size={13} aria-hidden className={`absolute right-2 transition-opacity ${light ? "opacity-0" : "opacity-50"}`} />
      <span
        className={`relative z-10 grid h-[26px] w-[26px] place-items-center rounded-full bg-brand text-on-brand shadow-md transition-transform duration-300 ease-out ${light ? "translate-x-[28px]" : "translate-x-0"}`}
      >
        {light ? <Sun size={14} strokeWidth={2.5} /> : <Moon size={14} strokeWidth={2.5} />}
      </span>
    </button>
  );
}
