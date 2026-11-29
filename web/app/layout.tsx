import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { BRAND, BRAND_TAGLINE } from "../lib/brand";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND} · ${BRAND_TAGLINE}`,
  description:
    "Crie músicas completas com IA a partir de um texto e da sua letra. Open source, rodando o ACE-Step 1.5 no Google Colab.",
  keywords: ["música com IA", "gerador de música", "ACE-Step", "open source", "text to music"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#08080a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-dvh bg-ink-950 font-sans text-[15px] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
