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
    "Give your AI agent a wallet and keep it on a leash. Spending limits, allowlists, approvals and a kill switch, enforced by a Solana program.",
};

// Matches the page background, so the phone's status bar blends in.
export const viewport: Viewport = {
  themeColor: "#f3f4f6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
