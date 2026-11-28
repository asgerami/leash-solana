import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// Solana's own site uses ABC Diatype, Diatype Mono and the wide Monument (paid fonts).
// These are free stand-ins from Google Fonts. Archivo has a width axis, so one family
// gives us normal-width text for the UI and an expanded cut for headlines.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

// For addresses, amounts in inputs and the agent console.
const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Leash: on-chain spending limits for AI agents",
  description:
    "Give your AI agent a wallet and keep it on a leash. x402-style agent payments in USDC from a non-custodial vault, with spending limits, allowlists, human approvals and a kill switch enforced by a Solana program.",
  keywords: [
    "AI agent wallet",
    "agentic payments",
    "x402",
    "HTTP 402",
    "USDC",
    "Solana",
    "spending limits",
    "non-custodial",
    "Solana Actions",
    "Blinks",
    "Mobile Wallet Adapter",
  ],
};

// Matches the dark page background, so the phone's status bar blends in. The theme script
// below updates it when the visitor picked light.
export const viewport: Viewport = {
  themeColor: "#0a0c14",
};

// Runs while the HTML is parsed, before the first paint: applies the theme the visitor chose
// last time (the header's toggle saves it), so a light-theme visitor never sees a dark flash.
// The server always renders dark, the default. See Next's "Preventing Flash" guide.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("leash-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?"#f3f4f6":"#0a0c14")}}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      // The theme script may change data-theme before React hydrates; the DOM wins.
      suppressHydrationWarning
      className={`${archivo.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
