"use client";

import { useEffect } from "react";

/**
 * Calls `fn` now and then every `ms` after the previous call finished (so slow RPC calls never
 * pile up). Restarts when `fn` changes.
 */
export function usePolling(fn: () => Promise<void>, ms: number) {
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      await fn();
      if (!stopped) timer = setTimeout(tick, ms);
    };
    timer = setTimeout(tick, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [fn, ms]);
}
