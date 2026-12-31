import { getLayoutData } from "@/lib/content";
import { StoreProvider } from "@/components/cart/StoreProvider";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { QuickViewModal } from "@/components/product/QuickViewModal";
import { JsonLd } from "@/components/ui/JsonLd";
import { siteJsonLd } from "@/lib/seo";
import { Tracking } from "@/components/layout/Tracking";

// Sale-day friendly: pages are cached and re-rendered at most once a minute.
// Admin saves (and products selling out) refresh the cache immediately via revalidatePath.
export const revalidate = 60;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { settings, categories } = await getLayoutData();
  const main = categories.filter((c) => c.group === "main");
  const nav = main.map((c) => ({ ...c, children: categories.filter((s) => s.group === "sub" && s.parent === c.slug) }));

  return (
    <StoreProvider
      categoryIcons={Object.fromEntries(categories.map((c) => [c.slug, c.icon]))}
      phone={settings.contact.phones[0]}
    >
      <JsonLd data={siteJsonLd(settings)} />
      <AnnouncementBar messages={settings.announcements} phone={settings.contact.phones[0]} email={settings.contact.email} />
      <Header brandName={settings.brand.name} logo={settings.brand.logo} phone={settings.contact.phones[0]} nav={nav} />
      <main className="min-h-[50vh]">{children}</main>
      <Footer settings={settings} categories={main} />
      <CartDrawer />
      <QuickViewModal />
      <Tracking pixelId={settings.tracking?.facebookPixelId} />
    </StoreProvider>
  );
}
