"use client";

// Switches between the dark theme (the default, like the Android app) and light. The choice
// lives on <html data-theme> and in localStorage; the script in layout.tsx applies it before
// the first paint on the next visit.
//
// The icon is picked with CSS from data-theme, not React state, so the server-rendered button
// already shows the right icon and nothing changes on hydration.

import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "leash-theme";
const THEME_COLOR = { dark: "#0a0c14", light: "#f3f4f6" } as const;

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    // The phone's status bar follows the page.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", THEME_COLOR[next]);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode or storage off: the theme still switches for this visit.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between dark and light theme"
      title="Switch theme"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 transition-[transform,background-color,color] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {/* Shows the theme you would switch to */}
      <Sun className="hidden h-[18px] w-[18px] dark:block" aria-hidden />
      <Moon className="h-[18px] w-[18px] dark:hidden" aria-hidden />
    </button>
  );
}
