// Activity: every transaction the vault has seen, filterable by status and grouped by day.

import { ActivityPage } from "../../components/Activity";
import { PageTitle } from "../../components/ui";
import type { Wallet } from "../WalletScreen";

export function ActivityTab({ wallet }: { wallet: Wallet }) {
  return (
    <>
      <PageTitle
        title="Activity"
        subtitle="Every payment, approval and blocked attempt, read from the chain. Tap one to open it in Explorer."
      />
      <ActivityPage items={wallet.state.activity} />
    </>
  );
}
