// Converting between human amounts ("12.50") and base units (12_500_000).
// Done with strings and BN, never floats, so there is no rounding.

import { BN } from "@anchor-lang/core";
import { USDC_DECIMALS } from "./constants";

/** "12.5" -> 12_500_000. Throws on anything that is not a plain non-negative number. */
export function parseUsdc(text: string, decimals = USDC_DECIMALS): BN {
  const trimmed = text.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed))
    throw new Error(`Not a valid amount: "${text}"`);
  const [whole, fraction = ""] = trimmed.split(".");
  if (fraction.length > decimals)
    throw new Error(`At most ${decimals} decimals`);
  return new BN(whole + fraction.padEnd(decimals, "0"));
}

/** 12_500_000 -> "12.50" (at least 2 decimals, trailing zeros trimmed after that). */
export function formatUsdc(
  amount: BN | bigint | number | string,
  decimals = USDC_DECIMALS
): string {
  const s = amount.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, -decimals);
  const fraction = s.slice(-decimals).replace(/0+$/, "").padEnd(2, "0");
  return `${whole}.${fraction}`;
}
