// Payments above the approval threshold wait here for the owner. Approving pays the merchant
// straight from the vault; rejecting cancels the payment. Both are owner-only on-chain.

import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { Share, StyleSheet, View } from "react-native";
import {
  approvalBlink,
  describeTimeLeft,
  formatUsdc,
  LeashClient,
  PendingPaymentAccount,
  secondsUntilExpiry,
  shortKey,
} from "@leash/sdk";
import { DEMO, WEB_URL } from "../lib/config";
import { colors, radius } from "../lib/theme";
import { Button, Card, Icon, StatusPill, Txt } from "./ui";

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
          <Icon name="check-circle" size={16} color={colors.ink3} />
          <Txt variant="label">Nothing to approve</Txt>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {pending.map(({ publicKey, account }) => {
            const id = account.paymentId.toNumber();
            const amount = formatUsdc(account.amount);
            const demoMerchant = account.merchant.equals(DEMO.merchant);
            const to = demoMerchant
              ? "Compute Market (demo)"
              : shortKey(account.merchant);
            // Payments the owner doesn't decide on within a day expire (on-chain rule).
            const left = secondsUntilExpiry(account);
            const expired = left <= 0;
            return (
              <View key={publicKey.toBase58()} style={styles.item}>
                <View style={styles.top}>
                  <View style={styles.amountRow}>
                    <Txt variant="headline" style={styles.amount}>
                      {amount}
                    </Txt>
                    <Txt variant="label">USDC</Txt>
                  </View>
                  <Txt variant="monoSmall">#{id}</Txt>
                </View>

                <View style={styles.facts}>
                  <Fact icon="shopping-bag" text={`To ${to}`} />
                  {account.memo ? (
                    <Fact icon="link" text={account.memo} mono />
                  ) : null}
                  <Fact
                    icon="clock"
                    text={
                      expired
                        ? "Expired: it waited more than a day"
                        : `Expires in ${describeTimeLeft(left)}`
                    }
                    color={expired ? colors.badInk : undefined}
                  />
                </View>

                {expired ? (
                  <Button
                    label="Close expired payment"
                    variant="secondary"
                    icon="x"
                    busy={busy === `Close #${id}`}
                    disabled={busy !== null}
                    onPress={() =>
                      run(
                        `Close #${id}`,
                        () => client.expirePayment(vaultAddress, publicKey),
                        "Closed: nothing was paid"
                      )
                    }
                  />
                ) : (
                  <>
                    <View style={styles.actions}>
                      <Button
                        label="Approve"
                        icon="check"
                        style={{ flex: 1 }}
                        busy={busy === `Approve #${id}`}
                        disabled={busy !== null}
                        onPress={() =>
                          run(
                            `Approve #${id}`,
                            () =>
                              client.approvePayment(vaultAddress, publicKey),
                            `Approved: ${amount} USDC paid`
                          )
                        }
                      />
                      <Button
                        label="Reject"
                        variant="secondary"
                        icon="x"
                        style={{ flex: 1 }}
                        busy={busy === `Reject #${id}`}
                        disabled={busy !== null}
                        onPress={() =>
                          run(
                            `Reject #${id}`,
                            () =>
                              client.rejectPayment(vaultAddress, publicKey),
                            "Rejected: no money moved"
                          )
                        }
                      />
                    </View>
                    {/* A Blink: lets someone else (or another device) approve with any wallet. */}
                    <Button
                      label="Share approval link"
                      variant="ghost"
                      size="sm"
                      icon="share-2"
                      style={{ alignSelf: "center" }}
                      onPress={() =>
                        Share.share({
                          message: `Approve ${amount} USDC for my AI agent: ${approvalBlink(
                            WEB_URL,
                            publicKey
                          )}`,
                        })
                      }
                    />
                  </>
                )}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

function Fact({
  icon,
  text,
  mono,
  color,
}: {
  icon: "shopping-bag" | "link" | "clock";
  text: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={14} color={color ?? colors.ink3} />
      <Txt
        variant={mono ? "mono" : "caption"}
        color={color ?? colors.ink2}
        style={{ flex: 1, fontSize: mono ? 12 : 13 }}
        numberOfLines={1}
      >
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    borderRadius: radius.inner,
    paddingVertical: 18,
  },
  item: {
    backgroundColor: colors.warnSoft,
    borderRadius: radius.inner,
    borderWidth: 1,
    borderColor: colors.warnLine,
    padding: 14,
    gap: 12,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  amount: { fontSize: 28, lineHeight: 32, fontVariant: ["tabular-nums"] },
  facts: { gap: 6 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", gap: 10 },
});
