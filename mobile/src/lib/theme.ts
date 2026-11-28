// Leash design tokens, the same as the web dashboard (app/src/app/globals.css): cool paper,
// blue-black ink, one cobalt accent. Green, amber and red only mean payment status (paid /
// waiting / blocked) and always come with an icon and a label.

export const colors = {
  paper: "#f3f4f6",
  surface: "#ffffff",
  sunken: "#eceef2",
  ink: "#0f1222",
  ink2: "#464b5c",
  ink3: "#7f8597",
  line: "#e2e5ea",
  lineStrong: "#cfd3db",
  accent: "#2a3cff",
  accentInk: "#1a27c9",
  accentSoft: "#e4e7ff",
  good: "#0ca30c",
  goodInk: "#006300",
  goodSoft: "#e6f6e6",
  warn: "#fab219",
  warnInk: "#7a5300",
  warnSoft: "#fff4d9",
  warnLine: "#f3dd9e",
  bad: "#d03b3b",
  badInk: "#a32525",
  badSoft: "#fbe9e9",
  // The agent's world is dark, like the web dashboard's agent console.
  console: "#0d1020",
  consoleLine: "#22263a",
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

/** One corner scale for the whole app: panels 16, inner panels 12, controls are pills. */
export const radius = { panel: 16, inner: 12, pill: 999 };

/** Kept for older imports: the monospace family for addresses and numbers. */
export const mono = fonts.mono;
