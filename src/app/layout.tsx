import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CVA STUDIO CONVERTER V2 — Roblox Audio Processor & Open Cloud Uploader",
  description:
    "Platform pemrosesan audio massal FFmpeg.wasm (Speed 2.3x / OGG 256 kbps) dan auto-uploader ke Roblox Open Cloud Assets API.",
  icons: {
    icon: "/cva-logo.jpg",
    apple: "/cva-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased selection:bg-white/20 selection:text-white">
        {children}
      </body>
    </html>
  );
}
