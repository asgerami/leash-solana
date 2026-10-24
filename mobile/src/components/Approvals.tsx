// Payments above the approval threshold wait here for the owner. Approving pays the merchant
// straight from the vault; rejecting cancels the payment. Both are owner-only on-chain.

import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { StyleSheet, Text, View } from "react-native";
import {
  formatUsdc,
  LeashClient,
  PendingPaymentAccount,
  shortKey,
} from "@leash/sdk";
import { DEMO } from "../lib/config";
import { colors } from "../lib/theme";
import { Button, Card, StatusPill } from "./ui";

export function Approvals({
  client,
  vaultAddress,
  pending,
  threshold,
  busy,
  run,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  pending: ProgramAccount<PendingPaymentAccount>[];
  threshold: string;
  busy: string | null;
  run: (label: string, action: () => Promise<string>, success?: string) => void;
}) {
  return (
    <Card
      title="Approvals"
      subtitle={`Payments above ${threshold} USDC wait here for you.`}
      right={
        pending.length > 0 ? (
          <StatusPill tone="pending" label={`${pending.length} waiting`} />
        ) : undefined
      }
    >
      {pending.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nothing to approve.</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {pending.map(({ publicKey, account }) => {
            const id = account.paymentId.toNumber();
            const amount = formatUsdc(account.amount);
            const to = account.merchant.equals(DEMO.merchant)
              ? "Compute Market (demo)"
              : shortKey(account.merchant);
            return (
              <View key={publicKey.toBase58()} style={styles.item}>
                <View style={styles.row}>
                  <Text style={styles.amount}>{amount} USDC</Text>
                  <Text style={styles.id}>#{id}</Text>
                </View>
                <Text style={styles.meta}>
                  To {to}
                  {account.memo ? ` for “${account.memo}”` : ""}
                </Text>
                <View style={styles.actions}>
                  <Button
                    label="Approve"
                    style={{ flex: 1 }}
                    busy={busy === `Approve #${id}`}
                    disabled={busy !== null}
                    onPress={() =>
                      run(
                        `Approve #${id}`,
                        () => client.approvePayment(vaultAddress, publicKey),
                        `Approved: ${amount} USDC paid`
                      )
                    }
                  />
                  <Button
                    label="Reject"
                    variant="secondary"
                    style={{ flex: 1 }}
                    busy={busy === `Reject #${id}`}
                    disabled={busy !== null}
                    onPress={() =>
                      run(
                        `Reject #${id}`,
                        () => client.rejectPayment(vaultAddress, publicKey),
                        `Rejected: no money moved`
                      )
                    }
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
  },
  emptyText: { color: colors.ink3, fontSize: 14 },
  item: {
    backgroundColor: colors.paper,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  amount: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.ink,
  },
  id: { fontSize: 12, color: colors.ink3, fontFamily: "monospace" },
  meta: { fontSize: 13, color: colors.ink3 },
  actions: { flexDirection: "row", gap: 10, marginTop: 6 },
});
