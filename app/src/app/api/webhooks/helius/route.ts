// POST /api/webhooks/helius
// Helius calls this for every transaction that touches the Leash program (webhook type "raw",
// devnet). When an agent asks for approval, the vault's owner gets an alert on every device
// they signed up. Helius sends the secret we gave it in the Authorization header.

import { timingSafeEqual } from "crypto";
import { alertApprovalRequest } from "@/server/alerts/approval";
import { approvalRequests } from "@/server/alerts/events";

export const maxDuration = 30;

function authorized(request: Request): boolean {
  const secret = process.env.HELIUS_WEBHOOK_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

export async function POST(request: Request) {
  if (!process.env.HELIUS_WEBHOOK_SECRET) {
    return Response.json(
      { error: "Alerts are not configured" },
      { status: 503 }
    );
  }
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requests = approvalRequests(await request.json().catch(() => null));
  const origin = new URL(request.url).origin;
  const totals = { requests: requests.length, sent: 0, failed: 0, skipped: 0 };

  for (const r of requests) {
    const result = await alertApprovalRequest(r, origin);
    totals.sent += result.sent;
    totals.failed += result.failed;
    totals.skipped += result.skipped;
  }
  return Response.json(totals);
}
