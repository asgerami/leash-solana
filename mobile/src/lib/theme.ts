// Leash for Android: a dark wallet. The same brand as the web dashboard (cobalt accent, Archivo
// and JetBrains Mono), on the dark surfaces of the dashboard's agent console. Green, amber and
// red only mean payment status (paid / waiting / blocked) and always come with an icon and a
// label.

export const colors = {
  // Surfaces, darkest to lightest: the page, panels, controls inside panels.
  bg: "#0a0c14",
  surface: "#121521",
  raised: "#1b1f30",
  line: "#242a40",
  lineStrong: "#343b58",

  // Text, strongest to quietest.
  text: "#f3f4fa",
  text2: "#b3b8cc",
  text3: "#7d8299",

  // The brand accent (cobalt, lifted to read on dark) and text that sits on it.
  accent: "#5465ff",
  accentInk: "#aeb6ff",
  accentSoft: "#1b2150",
  onAccent: "#ffffff",

  // Status: icon/fill, readable text, and a soft background.
  good: "#34c46a",
  goodInk: "#7be3a3",
  goodSoft: "#11291c",
  warn: "#f5b324",
  warnInk: "#fcd27a",
  warnSoft: "#2a210d",
  warnLine: "#4a3a14",
  bad: "#ef5350",
  badInk: "#fca5a5",
  badSoft: "#2d1417",

  // The agent console: darker than the page, the agent's own world.
  console: "#05060c",
  consoleLine: "#1c2033",
  consoleText: "#c9cde0",
  consoleGood: "#4ade80",
  consoleBad: "#f87171",
};

// Fonts bundled with the app (assets/fonts, embedded by the expo-font plugin in app.json). On
// Android a bundled font is named after its file, and each weight is its own family.
export const fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
};

/** One corner scale for the whole app: panels 20, inner panels 14, controls are pills. */
export const radius = { panel: 20, inner: 14, pill: 999 };
