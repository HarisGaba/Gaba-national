import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { getSettings } from "@/lib/content";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-montserrat", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.seo.title, template: `%s | ${s.brand.name}` },
    description: s.seo.description,
    metadataBase: new URL(SITE_URL),
    openGraph: { siteName: s.brand.name, type: "website", locale: "en_PK" },
    applicationName: s.brand.name,
    formatDetection: { telephone: false },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  };
}

export const viewport: Viewport = { themeColor: "#ec2422" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <html lang="en-PK" className={`${inter.variable} ${montserrat.variable}`} style={{ ["--color-brand" as string]: s.brand.primaryColor }}>
      <body>{children}</body>
    </html>
  );
}
