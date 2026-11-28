// Small styled building blocks shared by every screen: text styles, icons, panels, buttons,
// chips, status pills, the tab bar and the result banner. Every screen uses these, so the app
// has one look.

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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A pressable that sinks to 97% while held: the press is acknowledged the moment it happens.
 * Transform only, on the native thread. The pressable itself is animated, so layout styles
 * (flex, widths) apply to it directly.
 */
export function PressableScale({
  onPress,
  disabled,
  style,
  children,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityHint,
  accessibilityState,
}: {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link" | "tab";
  accessibilityHint?: string;
  accessibilityState?: { selected?: boolean };
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number, duration: number) =>
    Animated.timing(scale, {
      toValue: value,
      duration,
      easing: easeOut,
      useNativeDriver: true,
    }).start();
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => to(0.97, 100)}
      onPressOut={() => to(1, 160)}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, ...accessibilityState }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ---------- Text ----------

const TEXT = StyleSheet.create({
  hero: {
    fontFamily: fonts.semibold,
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.8,
    color: colors.text,
  },
  headline: {
    fontFamily: fonts.semibold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: colors.text,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text2,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text3,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.text3,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  monoSmall: {
    fontFamily: fonts.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.text3,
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
  "arrow-up-right": 61719,
  "bell": 61726,
  "bell-off": 61727,
  "box": 61733,
  "check": 61739,
  "check-circle": 61740,
  "chevron-left": 61743,
  "chevron-right": 61744,
  "clock": 61753,
  "cpu": 61776,
  "download": 61787,
  "external-link": 61794,
  "globe": 61820,
  "home": 61828,
  "info": 61831,
  "key": 61834,
  "link": 61838,
  "list": 61841,
  "lock": 61843,
  "log-out": 61845,
  "pause": 61874,
  "pause-circle": 61875,
  "play": 61886,
  "play-circle": 61887,
  "radio": 61894,
  "refresh-cw": 61896,
  "settings": 61907,
  "share-2": 61909,
  "shield": 61910,
  "shopping-bag": 61912,
  "slash": 61919,
  "sliders": 61920,
  "terminal": 61934,
  "upload": 61955,
  "user-minus": 61959,
  "user-plus": 61960,
  "wifi": 61971,
  "x": 61974,
  "x-circle": 61975,
  "zap": 61979,
} as const;

export type IconName = keyof typeof GLYPHS;

export function Icon({
  name,
  size = 18,
  color = colors.text,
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
    icon: colors.warn,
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
    bg: colors.raised,
    fg: colors.text2,
    icon: colors.text2,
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
    icon: colors.accentInk,
    glyph: "zap",
  },
};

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
      <Icon name={name} size={Math.round(size * 0.48)} color={t.icon} />
    </View>
  );
}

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

/** A heading above a group, with an optional link on the right ("See all"). */
export function SectionHeader({
  title,
  action,
  onAction,
  right,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Txt variant="title" style={{ flex: 1 }}>
        {title}
      </Txt>
      {right}
      {action && onAction && (
        <PressableScale
          onPress={onAction}
          accessibilityLabel={action}
          style={styles.sectionAction}
        >
          <Text style={styles.sectionActionText}>{action}</Text>
          <Icon name="chevron-right" size={15} color={colors.accentInk} />
        </PressableScale>
      )}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/** The connected wallet, as a pill like the web dashboard's wallet button. */
export function AccountPill({ address }: { address: string }) {
  return (
    <View style={styles.account} accessibilityLabel={`Connected as ${address}`}>
      <View style={styles.accountDot} />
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

/** A page title for the inner tabs. */
export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 4, paddingTop: 6, paddingBottom: 4 }}>
      <Txt variant="headline">{title}</Txt>
      {subtitle && <Txt variant="caption">{subtitle}</Txt>}
    </View>
  );
}

// ---------- Buttons ----------

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
  secondary: { bg: colors.raised, fg: colors.text, border: colors.lineStrong },
  ghost: { bg: "transparent", fg: colors.text2, border: "transparent" },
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
          height: small ? 38 : 52,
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

/** A round quick action under the balance, like a wallet's Send / Receive. */
export function RoundAction({
  icon,
  label,
  onPress,
  busy,
  disabled,
  badge,
  tone,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  badge?: number;
  tone?: "accent" | "bad";
}) {
  const fill =
    tone === "accent" ? colors.accent : tone === "bad" ? colors.badSoft : colors.raised;
  const ink =
    tone === "accent" ? colors.onAccent : tone === "bad" ? colors.badInk : colors.text;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      style={[styles.round, (disabled || busy) && { opacity: 0.5 }]}
    >
      <View style={[styles.roundCircle, { backgroundColor: fill }]}>
        {busy ? (
          <ActivityIndicator size="small" color={ink} />
        ) : (
          <Icon name={icon} size={21} color={ink} />
        )}
        {badge ? (
          <View style={styles.roundBadge}>
            <Text style={styles.roundBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.roundLabel} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** A tappable settings row: icon, label, value or chevron. */
export function ListRow({
  icon,
  label,
  value,
  onPress,
  danger,
  first,
}: {
  icon: IconName;
  label: string;
  value?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  first?: boolean;
}) {
  const body = (
    <>
      <Icon name={icon} size={18} color={danger ? colors.badInk : colors.text2} />
      <Text
        style={[styles.rowLabel, danger && { color: colors.badInk }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {typeof value === "string" ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        value
      )}
      {onPress && !danger && (
        <Icon name="chevron-right" size={16} color={colors.text3} />
      )}
    </>
  );
  const style = [styles.listRow, !first && styles.listRowLine];
  return onPress ? (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={style}>
      {body}
    </PressableScale>
  ) : (
    <View style={style}>{body}</View>
  );
}

// ---------- Tab bar ----------

export type TabKey = "home" | "agent" | "activity" | "settings";

const TABS: { key: TabKey; label: string; icon: IconName }[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "agent", label: "Agent", icon: "cpu" },
  { key: "activity", label: "Activity", icon: "list" },
  { key: "settings", label: "Settings", icon: "settings" },
];

export function TabBar({
  tab,
  onTab,
  badges,
}: {
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}) {
  return (
    <View style={styles.tabBar} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.key === tab;
        const badge = badges?.[t.key];
        return (
          <PressableScale
            key={t.key}
            onPress={() => onTab(t.key)}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            style={styles.tab}
          >
            <View>
              <Icon
                name={t.icon}
                size={21}
                color={on ? colors.accentInk : colors.text3}
              />
              {badge ? <View style={styles.tabDot} /> : null}
            </View>
            <Text
              style={[
                styles.tabLabel,
                { color: on ? colors.text : colors.text3 },
              ]}
            >
              {t.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

// ---------- The result banner ----------

/**
 * The result of the last action, floating over the top of the screen. It slides in from
 * above (fades only, with reduced motion) and leaves the same way, faster.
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
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
    marginTop: 8,
  },
  sectionAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
    paddingLeft: 8,
  },
  sectionActionText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.accentInk,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  mark: { width: 30, height: 30, borderRadius: 9 },
  network: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  networkText: { fontFamily: fonts.medium, fontSize: 11, color: colors.text2 },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  // The wallet is connected: a live state, so a dot is meaningful here.
  accountDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.good },
  accountText: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.text },
  button: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  buttonText: { fontFamily: fonts.semibold, letterSpacing: -0.1 },
  round: { alignItems: "center", gap: 8, flex: 1 },
  roundCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  roundBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.warn,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.bg,
  },
  roundBadgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.bg },
  roundLabel: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.text2 },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
  },
  listRowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  rowLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  rowValue: {
    fontFamily: fonts.mono,
    fontSize: 12.5,
    color: colors.text3,
    maxWidth: "50%",
  },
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
    backgroundColor: colors.raised,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.text3 },
  chipValue: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.text },
  tabBar: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tab: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 4 },
  tabLabel: { fontFamily: fonts.medium, fontSize: 11.5 },
  // Something waits for the owner on that tab (an approval): a real state, not decoration.
  tabDot: {
    position: "absolute",
    top: -1,
    right: -5,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.warn,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: colors.raised,
    borderRadius: radius.inner,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  noticeText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
});
