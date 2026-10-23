// POST /api/faucet { wallet } -> tops up a visitor's wallet with test SOL and mock USDC.

import { faucet } from "@/server/demo-agent";
import { errorResponse, parseKey, rateLimited } from "@/server/http";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { wallet } = await request.json().catch(() => ({}));
  const key = parseKey(wallet);
  if (!key)
    return Response.json({ error: "Pass a wallet address" }, { status: 400 });
  if (rateLimited(`faucet:${key.toBase58()}`, 3, 60 * 60_000)) {
    return Response.json(
      { error: "Faucet limit reached for this wallet, try later" },
      { status: 429 }
    );
  }
  try {
    return Response.json(await faucet(key));
  } catch (e) {
    return errorResponse(e);
  }
}
