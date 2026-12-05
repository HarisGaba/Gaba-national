import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { getSettings } from "@/lib/content";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-montserrat", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.seo.title, template: `%s | ${s.brand.name}` },
    description: s.seo.description,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    openGraph: { siteName: s.brand.name, type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#ec2422" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <html lang="en" className={`${inter.variable} ${montserrat.variable}`} style={{ ["--color-brand" as string]: s.brand.primaryColor }}>
      <body>{children}</body>
    </html>
  );
}
