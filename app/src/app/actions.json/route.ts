// /actions.json: tells wallets and Blink clients which URLs on this site are Solana Actions.

import { actionsJson, ACTIONS_HEADERS } from "@/server/actions";

export function GET() {
  return actionsJson({
    rules: [{ pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }],
  });
}

export function OPTIONS() {
  return new Response(null, { headers: ACTIONS_HEADERS });
}
