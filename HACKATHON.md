# Hackathon context

Leash on Solana is being built for the **Dev3Pack Hackathon 2026**. The goal is to win.

## The event

- Dev3Pack is the largest Solana university hackathon. Last edition: 4,000+ applications,
  380+ projects, 89 countries.
- Dates: **27-29 Nov 2026**. Submission is on **Sunday 29 Nov 2026**.
- We are building early. That is allowed as long as the project is Solana-related and our own work.
- We participate from the **Addis Ababa Build Station, Ethiopia**.

## Prizes

| Prize | Amount |
| --- | --- |
| Best App Overall on Solana | $10,000+ |
| Local track prizes (selected countries) | $500 |
| Best Mobile App on Solana Mobile | Seeker phones |
| Partner tracks | TBA |

Every project is entered in the main Solana university track.

Top teams are invited to the **Bridge Accelerator** (starting 7 Dec 2026). The project should
look like something that can keep growing into a product, not a throwaway demo.

## Rules

- The project **must be open source** (MIT, see `LICENSE`).
  **The GitHub repo is private until the deadline** so the idea is not copied.
  **Make it public before submitting on 29 Nov 2026** (Settings → Danger Zone → Change visibility).
- AI-generated code is allowed, but the team must be able to **demo and explain** every part of it.
  Keep the code simple and well commented.

## Constraints

- Everything runs on **devnet**.
- Budget is **$0**: devnet SOL and USDC from faucets, free RPC, free hosting.

## The pitch

Leash is an Anchor program that holds USDC in a PDA vault and lets an AI agent spend it only
within on-chain rules. **The chain enforces the limits, not a server**, so a compromised or
misbehaving agent cannot overspend.

Rules: per-transaction cap, daily cap (rolling by unix day), merchant allowlist, approval
threshold (bigger payments wait for the owner), and a pause/kill switch.

**Key demo moment:** the agent tries to overspend or pay an unknown merchant, and the chain
blocks it.

## Roadmap (by session)

1. Spec, Anchor program, tests (this session).
2. Devnet deploy.
3. Next.js dashboard with wallet adapter: create vault, set limits, spend log, approve
   pending payments, kill switch.
4. Demo AI agent with a `pay` tool buying from a mock merchant API. Stretch: x402.
5. Possible mobile angle (Solana Mobile / Seeker): the owner approves pending payments from
   their phone.
