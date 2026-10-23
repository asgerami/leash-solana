// Props shared by every card that can send a transaction.
export interface ActionProps {
  /** Sends a transaction, shows a toast, refreshes the data. Resolves to true on success. */
  run: (label: string, send: () => Promise<string>) => Promise<boolean>;
  /** Label of the action in flight, or null. */
  busy: string | null;
  /** Shows an error toast (for input validation). */
  fail: (text: string) => void;
  /** Shows a success toast (for results that are not a single transaction). */
  notify: (text: string) => void;
}
