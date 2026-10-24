// Small styled building blocks shared by every screen.

import { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { colors } from "../lib/theme";
import type { Notice } from "../lib/useAction";

export function Card({
  title,
  subtitle,
  right,
  children,
  style,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children?: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.card, style]}>
      {(title || right) && (
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            {title && <Text style={styles.cardTitle}>{title}</Text>}
            {subtitle && <Text style={styles.cardSubtitle}>{subtitle}</Text>}
          </View>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

type Variant = "primary" | "secondary" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border },
        // A slight press-in, like the web dashboard's buttons.
        pressed && { transform: [{ scale: 0.97 }] },
        (disabled || busy) && { opacity: 0.45 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[styles.buttonText, { color: v.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.ink, fg: "#fff", border: colors.ink },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.lineStrong },
  danger: { bg: colors.bad, fg: "#fff", border: colors.bad },
};

export type Tone =
  | "paid"
  | "pending"
  | "blocked"
  | "info"
  | "active"
  | "paused";

const TONES: Record<
  Tone,
  { label: string; bg: string; fg: string; dot: string }
> = {
  paid: {
    label: "Paid",
    bg: colors.goodSoft,
    fg: colors.goodInk,
    dot: colors.good,
  },
  pending: {
    label: "Needs approval",
    bg: colors.warnSoft,
    fg: colors.warnInk,
    dot: colors.warn,
  },
  blocked: {
    label: "Blocked",
    bg: colors.badSoft,
    fg: colors.badInk,
    dot: colors.bad,
  },
  info: { label: "Info", bg: colors.sunken, fg: colors.ink2, dot: colors.ink3 },
  active: {
    label: "Active",
    bg: colors.goodSoft,
    fg: colors.goodInk,
    dot: colors.good,
  },
  paused: {
    label: "Paused",
    bg: colors.badSoft,
    fg: colors.badInk,
    dot: colors.bad,
  },
};

/** A status chip: always a label next to the color, never color alone. */
export function StatusPill({ tone, label }: { tone: Tone; label?: string }) {
  const t = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <View style={[styles.dot, { backgroundColor: t.dot }]} />
      <Text style={[styles.pillText, { color: t.fg }]}>{label ?? t.label}</Text>
    </View>
  );
}

export function toneDot(tone: Tone): string {
  return TONES[tone].dot;
}

/** The result of the last action, shown at the top of the screen. */
export function NoticeBanner({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  const good = notice.tone === "good";
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          backgroundColor: good ? colors.goodSoft : colors.badSoft,
          borderColor: good ? colors.good : colors.bad,
        },
      ]}
    >
      <Text
        style={{ color: good ? colors.goodInk : colors.badInk, fontSize: 14 }}
      >
        {notice.text}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  cardSubtitle: {
    marginTop: 3,
    fontSize: 13,
    color: colors.ink3,
    lineHeight: 18,
  },
  button: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 15, fontWeight: "600" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 12, fontWeight: "600" },
  notice: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
