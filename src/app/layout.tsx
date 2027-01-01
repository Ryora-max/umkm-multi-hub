import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  applicationName: "UMKM Multi Hub",
  title: "UMKM Multi Hub by Ryora",
  description: "Platform multi-toko UMKM: etalase anonim, dashboard pembeli & admin, stok, invoice, keuangan.",
  keywords: ["UMKM", "etalase online", "manajemen toko", "invoice", "stok", "QRIS"],
  authors: [{ name: "Ryora" }],
  creator: "Ryora",
  publisher: "Ryora",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "UMKM Multi Hub by Ryora",
    title: "UMKM Multi Hub by Ryora",
    description: "Etalase anonim, dashboard pembeli, dan dashboard admin untuk operasional UMKM.",
  },
  twitter: {
    card: "summary",
    title: "UMKM Multi Hub by Ryora",
    description: "Etalase anonim, dashboard pembeli, dan dashboard admin untuk operasional UMKM.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Anti-flash: terapkan tema simpanan sebelum body dirender */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("toko_theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark")}}catch(e){}})()`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
