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
import { Button, Icon, IconName, StatusPill, Txt } from "./ui";

/** The payments waiting for the owner, one card each. */
export function Approvals({
  client,
  vaultAddress,
  pending,
  busy,
  run,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  pending: ProgramAccount<PendingPaymentAccount>[];
  busy: string | null;
  run: (label: string, action: () => Promise<string>, success?: string) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      {pending.map(({ publicKey, account }) => {
        const id = account.paymentId.toNumber();
        const amount = formatUsdc(account.amount);
        const to = account.merchant.equals(DEMO.merchant)
          ? "Compute Market (demo)"
          : shortKey(account.merchant);
        // Payments the owner doesn't decide on within a day expire (on-chain rule).
        const left = secondsUntilExpiry(account);
        const expired = left <= 0;
        return (
          <View key={publicKey.toBase58()} style={styles.item}>
            <View style={styles.top}>
              <StatusPill
                tone={expired ? "blocked" : "pending"}
                label={expired ? "Expired" : "Your agent asks"}
              />
              <Txt variant="monoSmall">#{id}</Txt>
            </View>

            <View style={styles.amountRow}>
              <Txt variant="headline" style={styles.amount}>
                {amount}
              </Txt>
              <Txt variant="label">USDC</Txt>
            </View>

            <View style={styles.facts}>
              <Fact icon="shopping-bag" text={`To ${to}`} />
              {account.memo ? <Fact icon="link" text={account.memo} mono /> : null}
              <Fact
                icon="clock"
                text={
                  expired
                    ? "Waited more than a day: it can no longer be approved"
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
                        () => client.approvePayment(vaultAddress, publicKey),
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
                        () => client.rejectPayment(vaultAddress, publicKey),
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
  );
}

function Fact({
  icon,
  text,
  mono,
  color,
}: {
  icon: IconName;
  text: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={14} color={color ?? colors.text3} />
      <Txt
        variant={mono ? "mono" : "caption"}
        color={color ?? colors.text2}
        style={{ flex: 1, fontSize: mono ? 12 : 13 }}
        numberOfLines={1}
      >
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.warnSoft,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.warnLine,
    padding: 16,
    gap: 12,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  amount: { fontSize: 34, lineHeight: 38, fontVariant: ["tabular-nums"] },
  facts: { gap: 7 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", gap: 10 },
});
