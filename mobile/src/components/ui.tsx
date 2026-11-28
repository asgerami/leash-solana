// Small styled building blocks shared by every screen: text styles, icons, panels, buttons,
// chips, status pills and the result banner. Every screen uses these, so the app has one look.

import { ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { colors, fonts, radius } from "../lib/theme";
import type { Notice } from "../lib/useAction";

// ---------- Motion ----------

// A strong ease-out (Emil Kowalski's curve, the same as the web dashboard): things that
// respond to the user start fast, so the app feels like it is listening.
export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

/** True when the phone asks for less motion; animations then only fade. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce
    );
    return () => sub.remove();
  }, []);
  return reduce;
}

/**
 * A pressable that sinks to 97% while held: the press is acknowledged the moment it happens.
 * Transform only, on the native thread.
 */
export function PressableScale({
  onPress,
  disabled,
  style,
  children,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityHint,
}: {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link";
  accessibilityHint?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number, duration: number) =>
    Animated.timing(scale, {
      toValue: value,
      duration,
      easing: easeOut,
      useNativeDriver: true,
    }).start();
  // The pressable itself is animated, so layout styles (flex, widths) apply to it directly.
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => to(0.97, 100)}
      onPressOut={() => to(1, 160)}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ---------- Text ----------

const TEXT = StyleSheet.create({
  display: {
    fontFamily: fonts.semibold,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.4,
    color: colors.ink,
  },
  headline: {
    fontFamily: fonts.semibold,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink2,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink3,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.ink3,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  monoSmall: {
    fontFamily: fonts.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.ink3,
  },
});

export type TextVariant = keyof typeof TEXT;

/** Text in one of the app's text styles. */
export function Txt({
  variant = "body",
  color,
  style,
  children,
  numberOfLines,
}: {
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[TEXT[variant], color ? { color } : null, style]}
    >
      {children}
    </Text>
  );
}

// ---------- Icons ----------

// Feather icons (MIT, bundled as a font in assets/fonts): the family the web dashboard's
// icons come from. Code points from @expo/vector-icons' Feather glyph map.
const GLYPHS = {
  "activity": 61696,
  "alert-circle": 61698,
  "alert-triangle": 61700,
  "arrow-up-right": 61719,
  "bell": 61726,
  "bell-off": 61727,
  "check": 61739,
  "check-circle": 61740,
  "chevron-right": 61744,
  "clock": 61753,
  "copy": 61767,
  "cpu": 61776,
  "database": 61780,
  "download": 61787,
  "external-link": 61794,
  "key": 61834,
  "link": 61838,
  "lock": 61843,
  "log-out": 61845,
  "pause": 61874,
  "pause-circle": 61875,
  "play": 61886,
  "play-circle": 61887,
  "plus": 61888,
  "power": 61892,
  "radio": 61894,
  "refresh-cw": 61896,
  "share-2": 61909,
  "shield": 61910,
  "shopping-bag": 61912,
  "slash": 61919,
  "sliders": 61920,
  "smartphone": 61921,
  "terminal": 61934,
  "trash-2": 61942,
  "upload": 61955,
  "user-minus": 61959,
  "user-plus": 61960,
  "x": 61974,
  "x-circle": 61975,
  "zap": 61979,
} as const;

export type IconName = keyof typeof GLYPHS;

export function Icon({
  name,
  size = 18,
  color = colors.ink,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      accessible={false}
      importantForAccessibility="no"
      style={[
        { fontFamily: "Feather", fontSize: size, lineHeight: size, color },
        style,
      ]}
    >
      {String.fromCharCode(GLYPHS[name])}
    </Text>
  );
}

/** An icon in a soft circle: marks what a row is about at a glance. */
export function IconBadge({
  name,
  tone = "info",
  size = 32,
}: {
  name: IconName;
  tone?: Tone;
  size?: number;
}) {
  const t = TONES[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={name} size={Math.round(size * 0.5)} color={t.icon} />
    </View>
  );
}

// ---------- Status ----------

export type Tone =
  | "paid"
  | "pending"
  | "blocked"
  | "info"
  | "active"
  | "paused"
  | "accent";

export const TONES: Record<
  Tone,
  { label: string; bg: string; fg: string; icon: string; glyph: IconName }
> = {
  paid: {
    label: "Paid",
    bg: colors.goodSoft,
    fg: colors.goodInk,
    icon: colors.good,
    glyph: "check-circle",
  },
  pending: {
    label: "Needs approval",
    bg: colors.warnSoft,
    fg: colors.warnInk,
    icon: colors.warnInk,
    glyph: "clock",
  },
  blocked: {
    label: "Blocked",
    bg: colors.badSoft,
    fg: colors.badInk,
    icon: colors.bad,
    glyph: "x-circle",
  },
  info: {
    label: "Info",
    bg: colors.sunken,
    fg: colors.ink2,
    icon: colors.ink2,
    glyph: "activity",
  },
  active: {
    label: "Active",
    bg: colors.goodSoft,
    fg: colors.goodInk,
    icon: colors.good,
    glyph: "radio",
  },
  paused: {
    label: "Paused",
    bg: colors.badSoft,
    fg: colors.badInk,
    icon: colors.bad,
    glyph: "pause-circle",
  },
  accent: {
    label: "",
    bg: colors.accentSoft,
    fg: colors.accentInk,
    icon: colors.accent,
    glyph: "zap",
  },
};

/** A status chip: always an icon and a label next to the color, never color alone. */
export function StatusPill({
  tone,
  label,
  icon,
}: {
  tone: Tone;
  label?: string;
  icon?: IconName;
}) {
  const t = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Icon name={icon ?? t.glyph} size={12} color={t.icon} />
      <Text style={[styles.pillText, { color: t.fg }]}>{label ?? t.label}</Text>
    </View>
  );
}

/** A small fact, like the web dashboard's chips: "Max per payment 10.00". */
export function Chip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipLabel}>{label}</Text>
      <Text style={styles.chipValue}>{value}</Text>
    </View>
  );
}

// ---------- Layout ----------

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
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      {(title || right) && (
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, gap: 2 }}>
            {title && <Txt variant="title">{title}</Txt>}
            {subtitle && <Txt variant="caption">{subtitle}</Txt>}
          </View>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/** The connected wallet, as a dark pill like the web dashboard's wallet button. */
export function AccountPill({ address }: { address: string }) {
  return (
    <View style={styles.account} accessibilityLabel={`Connected as ${address}`}>
      <Text style={styles.accountText}>{address}</Text>
    </View>
  );
}

/** The app bar: the Leash mark, the network, and whatever goes on the right. */
export function Header({ right }: { right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Image
          source={require("../../assets/icon.png")}
          style={styles.mark}
          accessibilityIgnoresInvertColors
        />
        <Txt variant="title" style={{ fontSize: 18 }}>
          Leash
        </Txt>
        <View style={styles.network}>
          <Text style={styles.networkText}>Devnet</Text>
        </View>
      </View>
      {right}
    </View>
  );
}

// ---------- Buttons ----------

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.ink, fg: "#ffffff", border: colors.ink },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.lineStrong },
  ghost: { bg: "transparent", fg: colors.ink2, border: "transparent" },
  danger: { bg: colors.bad, fg: "#ffffff", border: colors.bad },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  disabled,
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: "md" | "sm";
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = VARIANTS[variant];
  const small = size === "sm";
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      style={[
        styles.button,
        {
          height: small ? 38 : 50,
          paddingHorizontal: small ? 14 : 20,
          backgroundColor: v.bg,
          borderColor: v.border,
        },
        (disabled || busy) && { opacity: 0.45 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={v.fg} size="small" />
      ) : (
        <View style={styles.buttonInner}>
          {icon && <Icon name={icon} size={small ? 15 : 17} color={v.fg} />}
          <Text
            numberOfLines={1}
            style={[
              styles.buttonText,
              { color: v.fg, fontSize: small ? 14 : 15.5 },
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

// ---------- The result banner ----------

/**
 * The result of the last action, floating over the top of the screen. It slides in from
 * above (fades only, with reduced motion) and leaves the same way.
 */
export function NoticeBanner({ notice }: { notice: Notice | null }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<Notice | null>(notice);
  const progress = useRef(new Animated.Value(notice ? 1 : 0)).current;

  useEffect(() => {
    if (notice) {
      setShown(notice);
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 240,
        easing: easeOut,
        useNativeDriver: true,
      }).start();
    } else {
      // Leaving is quicker than arriving: the system is done, get out of the way.
      Animated.timing(progress, {
        toValue: 0,
        duration: 160,
        easing: easeOut,
        useNativeDriver: true,
      }).start(({ finished }) => finished && setShown(null));
    }
  }, [notice, progress]);

  if (!shown) return null;
  const good = shown.tone === "good";
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          opacity: progress,
          transform: reduce
            ? []
            : [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-12, 0],
                  }),
                },
              ],
        },
      ]}
    >
      <Icon
        name={good ? "check-circle" : "alert-circle"}
        size={17}
        color={good ? colors.good : colors.bad}
        style={{ marginTop: 1 }}
      />
      <Text style={styles.noticeText}>{shown.text}</Text>
    </Animated.View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  mark: { width: 28, height: 28, borderRadius: 8 },
  network: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  networkText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.ink2,
  },
  account: {
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  accountText: { fontFamily: fonts.monoMedium, fontSize: 12, color: "#ffffff" },
  button: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  buttonText: { fontFamily: fonts.semibold, letterSpacing: -0.1 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillText: { fontFamily: fonts.medium, fontSize: 12 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.sunken,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.ink3 },
  chipValue: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.ink },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.inner,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    // A soft, ink-tinted lift so the banner reads as floating over the page.
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  noticeText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
});

/** Kept for callers that only want a status color. */
export function toneDot(tone: Tone): string {
  return TONES[tone].icon;
}
