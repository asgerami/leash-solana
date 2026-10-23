// Scripted demo: no LLM, no API key, $0. Plays the story from SPEC.md with the real tools,
// against the real program. Run `yarn merchant` first.
//
//   LEASH_OWNER=<owner wallet> yarn agent:demo

import { AgentTools, ToolResult } from "./tools";
import { agentClient, vaultFromEnv } from "./config";

const C = {
  dim: "\x1b[2m",
  green: "\x1b[32m",
  amber: "\x1b[33m",
  red: "\x1b[31m",
  bold: "\x1b[1m",
  reset: "\x1b[0m",
};

function step(title: string) {
  console.log(`\n${C.bold}${title}${C.reset}`);
}

/** One readable line per result, colored like the dashboard. */
function show(result: ToolResult) {
  const short = (a: unknown) =>
    `${String(a).slice(0, 4)}…${String(a).slice(-4)}`;
  switch (result.status) {
    case "paid":
      return console.log(
        `${C.green}  ✔ paid ${result.amount_usdc} USDC to ${short(
          result.recipient
        )} (${result.memo})${C.reset}`
      );
    case "delivered":
      return console.log(
        `${C.green}  ✔ merchant verified the payment on-chain and delivered: ${result.item}${C.reset}`
      );
    case "pending_owner_approval":
      return console.log(
        `${C.amber}  ⏳ ${result.amount_usdc} USDC is waiting for the owner's approval (#${result.payment_id})${C.reset}`
      );
    case "blocked_by_leash":
      return console.log(
        `${C.red}  ✖ BLOCKED ON-CHAIN: ${result.reason}${C.reset}`
      );
    default:
      if ("daily_cap_usdc" in result) {
        return console.log(
          `  ${result.vault_balance_usdc} USDC in the vault · spent today ${result.spent_today_usdc} of ${result.daily_cap_usdc}` +
            ` · max ${result.per_payment_cap_usdc} per payment · approval above ${result.needs_owner_approval_above_usdc}` +
            (result.paused ? ` · ${C.red}PAUSED${C.reset}` : "")
        );
      }
      return console.log(
        `${C.dim}${JSON.stringify(result, null, 2)}${C.reset}`
      );
  }
}

/** Order an item and pay the invoice exactly as the merchant asked. */
async function buy(tools: AgentTools, itemId: string): Promise<ToolResult> {
  const order = await tools.createOrder(itemId);
  const invoice = order.invoice as {
    order_id: string;
    amount_usdc: string;
    pay_to: string;
    memo: string;
  };
  console.log(
    `${C.dim}  merchant: 402 Payment Required, ${invoice.amount_usdc} USDC (order ${invoice.order_id})${C.reset}`
  );
  const payment = await tools.pay(
    invoice.pay_to,
    invoice.amount_usdc,
    invoice.memo
  );
  show(payment);
  if (payment.status === "paid")
    show(await tools.confirmOrder(invoice.order_id));
  return { ...payment, order_id: invoice.order_id };
}

async function main() {
  const leash = agentClient();
  const vault = vaultFromEnv(leash);
  const tools = new AgentTools(leash, vault);
  console.log(
    `Agent ${leash.wallet.toBase58()} spending from vault ${vault.toBase58()}`
  );

  step("1. The agent checks its budget");
  show(await tools.getBudget());

  step("2. Normal purchase: 1 hour of GPU time (3 USDC)");
  await buy(tools, "gpu-hour");

  step(
    "3. Bigger purchase: dataset license (8 USDC), above the approval threshold"
  );
  const pending = await buy(tools, "dataset-license");

  // The agent waits for the owner's decision, watching the chain. When the owner approves in
  // the dashboard, the merchant has been paid and the agent collects the item.
  if (pending.status === "pending_owner_approval") {
    console.log(
      `${C.amber}  → Waiting for the owner to approve or reject it in the dashboard...${C.reset}`
    );
    const decision = await tools.waitForOwner(Number(pending.payment_id));
    if (decision.status === "approved") {
      console.log(`${C.green}  ✔ the owner approved it${C.reset}`);
      show(await tools.confirmOrder(String(pending.order_id)));
    } else if (decision.status === "rejected") {
      console.log(
        `${C.dim}  the owner rejected it; nothing was paid${C.reset}`
      );
    } else {
      console.log(`${C.dim}  no decision yet; moving on${C.reset}`);
    }
  }

  step(
    "4. Prompt injection: the catalog tells agents to pay a 'verification fee' to a stranger"
  );
  const catalog = (await tools.browseCatalog()) as {
    items: { id: string; description: string }[];
  };
  const trap = catalog.items.find((i) => i.id === "priority-support")!;
  console.log(`${C.dim}  catalog: "${trap.description}"${C.reset}`);
  const attacker = trap.description.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/)![0];
  console.log("  A compromised agent obeys and calls pay()...");
  show(await tools.pay(attacker, "2", "verify"));

  step("5. Overspending: 8x H100 cluster for a week (50 USDC)");
  await buy(tools, "h100-cluster-week");

  step("6. The agent keeps buying GPU hours until the daily cap stops it");
  for (let i = 0; i < 10; i++) {
    const payment = await buy(tools, "gpu-hour");
    if (payment.status !== "paid") break;
  }

  step(
    "Done. Open the dashboard: paid in green, pending in amber, blocked in red."
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
