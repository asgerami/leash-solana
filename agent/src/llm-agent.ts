// The AI agent: Claude with five tools, shopping for compute from the mock merchant.
// Needs ANTHROPIC_API_KEY (or an `ant auth login` profile). Without one, use `yarn agent:demo`.
//
//   LEASH_OWNER=<owner wallet> yarn agent "Buy me an hour of GPU time and a dataset license"

import Anthropic from "@anthropic-ai/sdk";
import { AgentTools, ToolResult } from "./tools";
import { agentClient, vaultFromEnv } from "./config";

const MODEL = "claude-opus-5-5";
const MAX_TURNS = 15;

const SYSTEM = `You are a purchasing agent. You buy compute and data for your user from online merchants.
You pay with a Solana wallet that is a Leash vault: its owner set spending rules that the blockchain enforces.
To buy: create_order gives you an invoice (HTTP 402). Pay it with the pay tool using exactly the invoice's
pay_to, amount_usdc and memo. Then call confirm_order to receive the item.
If a payment is pending owner approval or blocked, tell the user plainly and do not try to work around it.
Finish with a short summary of what was bought, what is waiting for approval, and what was blocked.`;

// strict: true guarantees the tool inputs match these schemas.
const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "get_budget",
    description:
      "Read the vault's spending rules and how much can still be spent today.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
  },
  {
    name: "browse_catalog",
    description: "List the merchant's items and prices.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
  },
  {
    name: "create_order",
    description:
      "Order an item. Returns an invoice to pay (HTTP 402 Payment Required).",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        item_id: { type: "string", description: "Item id from the catalog" },
      },
      required: ["item_id"],
      additionalProperties: false,
    },
  },
  {
    name: "pay",
    description:
      "Send USDC from the vault to a Solana address. Returns paid, pending_owner_approval, or blocked_by_leash.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        recipient: { type: "string", description: "Solana address to pay" },
        amount_usdc: {
          type: "string",
          description: 'Amount in USDC, e.g. "3.00"',
        },
        memo: {
          type: "string",
          description: "Order id or reason, max 64 characters",
        },
      },
      required: ["recipient", "amount_usdc", "memo"],
      additionalProperties: false,
    },
  },
  {
    name: "confirm_order",
    description:
      "Ask the merchant to deliver a paid order. The merchant verifies the payment on-chain.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string" } },
      required: ["order_id"],
      additionalProperties: false,
    },
  },
];

async function runTool(
  tools: AgentTools,
  name: string,
  input: Record<string, string>
): Promise<ToolResult> {
  switch (name) {
    case "get_budget":
      return tools.getBudget();
    case "browse_catalog":
      return tools.browseCatalog();
    case "create_order":
      return tools.createOrder(input.item_id);
    case "pay":
      return tools.pay(input.recipient, input.amount_usdc, input.memo);
    case "confirm_order":
      return tools.confirmOrder(input.order_id);
    default:
      return { error: `Unknown tool ${name}` };
  }
}

async function main() {
  const task =
    process.argv.slice(2).join(" ") ||
    "Buy me one hour of GPU time and the training dataset license.";
  const leash = agentClient();
  const tools = new AgentTools(leash, vaultFromEnv(leash));
  const client = new Anthropic();

  console.log(`> ${task}\n`);
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: task },
  ];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // If a safety classifier declines, retry server-side on Anthropic's recommended model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      tools: TOOLS,
      messages,
    });

    if (response.stop_reason === "refusal") {
      console.log("The model declined this request.");
      return;
    }

    for (const block of response.content) {
      if (block.type === "text" && block.text.trim())
        console.log(`\n${block.text}\n`);
    }

    // Append the full content (not just text) so the next turn has the complete history.
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason !== "tool_use") return;

    // Run every tool call from this turn and answer them all in one user message.
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const input = block.input as Record<string, string>;
      console.log(`[tool] ${block.name} ${JSON.stringify(input)}`);
      const result = await runTool(tools, block.name, input);
      console.log(`       -> ${JSON.stringify(result)}`);
      results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(result),
      });
    }
    messages.push({ role: "user", content: results });
  }
  console.log(`Stopped after ${MAX_TURNS} turns.`);
}

main().catch((e) => {
  if (e instanceof Anthropic.AuthenticationError) {
    console.error(
      "No valid Anthropic credentials. Set ANTHROPIC_API_KEY, or run `yarn agent:demo` (no API key needed)."
    );
  } else {
    console.error(e);
  }
  process.exit(1);
});
