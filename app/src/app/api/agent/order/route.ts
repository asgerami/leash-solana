// POST /api/agent/order { owner, orderId, paymentId } -> has the owner approved or rejected
// the payment for this order yet? (The merchant's on-chain check.)

import { checkOrder } from "@/server/demo-agent";
import { errorResponse, parseKey } from "@/server/http";

export const maxDuration = 30;

export async function POST(request: Request) {
  const { owner, orderId, paymentId } = await request.json().catch(() => ({}));
  const key = parseKey(owner);
  if (!key || typeof orderId !== "string" || !Number.isInteger(paymentId)) {
    return Response.json(
      { error: "Pass owner, orderId and paymentId" },
      { status: 400 }
    );
  }
  try {
    return Response.json(await checkOrder(key, orderId, paymentId));
  } catch (e) {
    return errorResponse(e);
  }
}
