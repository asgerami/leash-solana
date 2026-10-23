"use client";

// Runs a transaction from a button, tracks "busy", and reports the result as a toast.
// Errors are decoded into the Leash error name, so the owner sees *why* something failed.

import { useCallback, useState } from "react";
import { describeError } from "@leash/sdk";

export interface Toast {
  id: number;
  kind: "success" | "error";
  text: string;
  signature?: string;
}

let nextId = 1;

export function useAction(onDone: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((toast: Omit<Toast, "id">) => {
    const id = nextId++;
    setToasts((t) => [...t, { ...toast, id }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 8_000);
  }, []);

  /** `label` names the action ("Deposit"); `send` returns a transaction signature. */
  const run = useCallback(
    async (label: string, send: () => Promise<string>) => {
      setBusy(label);
      try {
        const signature = await send();
        push({ kind: "success", text: `${label}: confirmed`, signature });
        onDone();
        return true;
      } catch (e) {
        push({ kind: "error", text: `${label} failed: ${describeError(e)}` });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [onDone, push]
  );

  const fail = useCallback(
    (text: string) => push({ kind: "error", text }),
    [push]
  );

  const notify = useCallback(
    (text: string) => push({ kind: "success", text }),
    [push]
  );

  return { busy, toasts, run, fail, notify };
}
