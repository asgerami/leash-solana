// Props shared by every card that can send a transaction.
export interface ActionProps {
  /** Sends a transaction, shows a toast, refreshes the data. Resolves to true on success. */
  run: (label: string, send: () => Promise<string>) => Promise<boolean>;
  /** Label of the action in flight, or null. */
  busy: string | null;
  /** Shows an error toast (for input validation). */
  fail: (text: string) => void;
}
