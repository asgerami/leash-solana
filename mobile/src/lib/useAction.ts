// Runs one owner action (approve, pause, ...) at a time, shows the outcome in a banner and
// gives haptic feedback.

import { useCallback, useEffect, useState } from "react";
import * as Haptics from "expo-haptics";
import { describeError } from "@leash/sdk";

export interface Notice {
  tone: "good" | "bad";
  text: string;
}

export function useAction(onDone?: () => Promise<void> | void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Hide the banner after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  /**
   * `success` is the message shown when the action works: a fixed text, or one built from
   * the action's result (the demo agent reports whether the chain paid or blocked it). A
   * function may return a tone with no text: the screen shows the result itself (the agent
   * console), so only the haptic plays.
   */
  const run = useCallback(
    async <T>(
      label: string,
      action: () => Promise<T>,
      success?: string | ((result: T) => Notice)
    ) => {
      setBusy(label);
      try {
        const result = await action();
        const shown: Notice =
          typeof success === "function"
            ? success(result)
            : { tone: "good", text: success ?? `${label}: done` };
        if (shown.text) setNotice(shown);
        Haptics.notificationAsync(
          shown.tone === "good"
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning
        );
        await onDone?.();
      } catch (e) {
        // describeError turns program errors and wallet failures into plain words.
        setNotice({
          tone: "bad",
          text: `${label} failed: ${describeError(e)}`,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setBusy(null);
      }
    },
    [onDone]
  );

  return { busy, notice, run };
}
