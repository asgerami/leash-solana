// Turns a failed transaction into a readable reason, e.g. 6007 -> "ExceedsDailyCap:
// Payment would exceed the daily cap". Used to show *why* the chain blocked a payment.

import {
  AnchorError,
  LangErrorCode,
  LangErrorMessage,
} from "@anchor-lang/core";
import idl from "./idl/leash.json";

export interface LeashErrorInfo {
  /** Numeric error code (6000+ are Leash errors, below that Anchor's own). */
  code: number;
  /** Error name, e.g. "MerchantNotAllowed". */
  name: string;
  /** Human-readable message. */
  message: string;
}

/** Leash's custom errors, from the IDL (6000 NotOwner, 6001 NotAgent, ...). */
const LEASH_ERRORS = new Map<number, LeashErrorInfo>(
  idl.errors.map((e) => [
    e.code,
    { code: e.code, name: e.name, message: e.msg },
  ])
);

/** Anchor's built-in error names by code, e.g. 2015 -> "ConstraintTokenOwner". */
const LANG_ERROR_NAMES = new Map<number, string>(
  Object.entries(LangErrorCode).map(([name, code]) => [code as number, name])
);

/** Looks up an error code from either Leash or Anchor. */
export function errorFromCode(code: number): LeashErrorInfo {
  const leash = LEASH_ERRORS.get(code);
  if (leash) return leash;
  const name = LANG_ERROR_NAMES.get(code) ?? `Error${code}`;
  return {
    code,
    name,
    message: LangErrorMessage.get(code) ?? `Program error ${code}`,
  };
}

/**
 * Decodes the `err` field of a confirmed transaction (`tx.meta.err`).
 * Program errors look like `{ InstructionError: [index, { Custom: 6007 }] }`.
 */
export function errorFromTxErr(txErr: unknown): LeashErrorInfo | null {
  const ix = (txErr as { InstructionError?: [number, unknown] } | null)
    ?.InstructionError;
  const detail = ix?.[1] as { Custom?: number } | string | undefined;
  if (
    detail &&
    typeof detail === "object" &&
    typeof detail.Custom === "number"
  ) {
    return errorFromCode(detail.Custom);
  }
  if (txErr) {
    const text = typeof detail === "string" ? detail : JSON.stringify(txErr);
    return { code: -1, name: text, message: text };
  }
  return null;
}

/** A transaction that was sent and failed on-chain. Keeps the signature for explorers. */
export class LeashTransactionError extends Error {
  readonly info: LeashErrorInfo | null;

  constructor(readonly signature: string, txErr: unknown) {
    const info = errorFromTxErr(txErr);
    super(
      info
        ? `${info.name} (${info.code}): ${info.message}`
        : `Transaction failed: ${JSON.stringify(txErr)}`
    );
    this.name = "LeashTransactionError";
    this.info = info;
  }
}

/** Decodes an error thrown by `.rpc()` (simulation or send failure). */
export function decodeLeashError(err: unknown): LeashErrorInfo | null {
  if (err instanceof LeashTransactionError) return err.info;
  if (err instanceof AnchorError)
    return errorFromCode(err.error.errorCode.number);

  // Errors that weren't translated still carry the program logs.
  const logs = (err as { logs?: string[] })?.logs;
  if (Array.isArray(logs)) {
    const parsed = AnchorError.parse(logs);
    if (parsed) return errorFromCode(parsed.error.errorCode.number);
  }

  // Fall back to the code in the message: "custom program error: 0x1777" (simulation) or
  // {"Custom":6007} (a transaction that was sent with skipPreflight and failed on-chain).
  const message = String((err as Error)?.message ?? err);
  const hex = message.match(/custom program error: (0x[0-9a-f]+)/i);
  if (hex) return errorFromCode(parseInt(hex[1], 16));
  const custom = message.match(/"Custom":\s*(\d+)/);
  if (custom) return errorFromCode(Number(custom[1]));
  return null;
}

/**
 * Plain-language versions of common wallet and network failures. These are not Leash
 * errors, but they are what a first-time user hits (e.g. an empty wallet on devnet).
 */
const COMMON_FAILURES: [RegExp, string][] = [
  [
    /no record of a prior credit|insufficient lamports|insufficient funds for (fee|rent)/i,
    "Your wallet doesn't have enough devnet SOL to pay the network fee. Get test funds first.",
  ],
  [
    /Error: insufficient funds/i,
    "There isn't enough test USDC for this transfer.",
  ],
  [/user rejected|rejected the request/i, "You cancelled the request in your wallet."],
  [
    /blockhash not found|block height exceeded/i,
    "The transaction expired before it landed. Please try again.",
  ],
  [
    /\b429\b|too many requests/i,
    "The Solana RPC is rate-limiting requests. Wait a few seconds and try again.",
  ],
];

/** Matches a failure against COMMON_FAILURES, looking at its message and program logs. */
export function describeCommonFailure(err: unknown): string | null {
  const logs = (err as { logs?: unknown })?.logs;
  const text = [
    String((err as Error)?.message ?? err),
    ...(Array.isArray(logs) ? logs.map(String) : []),
  ].join("\n");
  for (const [pattern, friendly] of COMMON_FAILURES) {
    if (pattern.test(text)) return friendly;
  }
  return null;
}

/** One line for logs and toasts: "ExceedsDailyCap (6007): Payment would exceed the daily cap". */
export function describeError(err: unknown): string {
  // Leash and Anchor errors carry their own codes, so check the common failures first:
  // an SPL Token "insufficient funds" (0x1) would otherwise be misread as error code 1.
  const common = describeCommonFailure(err);
  if (common) return common;
  const info = decodeLeashError(err);
  if (info) return `${info.name} (${info.code}): ${info.message}`;
  return String((err as Error)?.message ?? err);
}
