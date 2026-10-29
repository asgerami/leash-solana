// GET  /api/actions/approval?payment=<pending payment address>
//      -> the Blink card: "Approve 8.00 USDC to Compute Market?" with Approve / Reject.
// POST /api/actions/approval?payment=...&decision=approve|reject  { account }
//      -> an unsigned transaction for the owner's wallet to sign.

import {
  actionsError,
  actionsJson,
  ACTIONS_HEADERS,
  buildDecision,
  describeApproval,
} from "@/server/actions";
import { parseKey } from "@/server/http";

export const maxDuration = 30;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const payment = parseKey(url.searchParams.get("payment"));
  if (!payment) return actionsError("Missing or invalid payment address");
  try {
    return actionsJson(await describeApproval(url.origin, payment));
  } catch (e) {
    return actionsError(String((e as Error)?.message ?? e), 500);
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const payment = parseKey(url.searchParams.get("payment"));
  const decision = url.searchParams.get("decision");
  const { account } = await request.json().catch(() => ({}));
  const owner = parseKey(account);
  if (!payment || !owner || (decision !== "approve" && decision !== "reject")) {
    return actionsError(
      "Pass payment, decision (approve or reject) and account"
    );
  }
  try {
    const result = await buildDecision(payment, decision, owner);
    if ("error" in result) return actionsError(result.error, 403);
    return actionsJson({ type: "transaction", ...result });
  } catch (e) {
    return actionsError(String((e as Error)?.message ?? e), 500);
  }
}

// Browsers and wallets send a CORS preflight before POST.
export function OPTIONS() {
  return new Response(null, { headers: ACTIONS_HEADERS });
}
