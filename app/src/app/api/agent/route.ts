// POST /api/agent { owner, step } -> the shared demo agent performs one action against the
// owner's vault. The Leash program decides whether it goes through.

import { DEMO_STEPS, DemoStep } from "@/lib/demo";
import { runAgentStep } from "@/server/demo-agent";
import { errorResponse, parseKey, rateLimited } from "@/server/http";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { owner, step } = await request.json().catch(() => ({}));
  const key = parseKey(owner);
  if (!key)
    return Response.json(
      { error: "Pass the vault owner's address" },
      { status: 400 }
    );
  if (!(step in DEMO_STEPS))
    return Response.json({ error: "Unknown step" }, { status: 400 });
  if (rateLimited(`agent:${key.toBase58()}`, 30, 10 * 60_000)) {
    return Response.json(
      { error: "Too many demo actions, wait a few minutes" },
      { status: 429 }
    );
  }
  try {
    return Response.json(
      await runAgentStep(key, step as DemoStep, new URL(request.url).origin)
    );
  } catch (e) {
    return errorResponse(e);
  }
}
