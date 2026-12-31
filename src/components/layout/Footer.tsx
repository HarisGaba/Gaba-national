import Link from "next/link";
import type { Category, SiteSettings } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { isExternal, waLink } from "@/lib/utils";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const cls = "text-sm text-white/70 transition hover:text-white";
  return isExternal(href) ? (
    <a href={href} className={cls} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

export function Footer({ settings, categories }: { settings: SiteSettings; categories: Category[] }) {
  const { contact, footer, socials, brand } = settings;
  return (
    <footer className="mt-16">
      <div className="bg-[#111113] text-white">
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
          <div>
            {brand.logo && (
              <div className="inline-block rounded-md bg-white px-3 py-2">
                <SmartImage src={brand.logo} alt={`${brand.name} logo`} sizes="134px" width={300} height={72} className="h-8 w-auto" />
              </div>
            )}
            <p className="mt-4 text-sm leading-6 text-white/70">{footer.about}</p>
            {socials.length > 0 && (
              <div className="mt-5 flex gap-2">
                {socials.map((s) => (
                  <a
                    key={s.platform + s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.platform}
                    className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition hover:bg-brand"
                  >
                    <Icon name={s.platform} size={17} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Categories</h3>
            <ul className="space-y-2.5">
              {categories.map((c) => (
                <li key={c.id}>
                  <FooterLink href={`/collections/${c.slug}`}>{c.name}</FooterLink>
                </li>
              ))}
            </ul>
          </div>

          {footer.columns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">{col.title}</h3>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label + l.href}>
                    <FooterLink href={l.href}>{l.label}</FooterLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Contact us</h3>
            <ul className="space-y-3.5 text-sm text-white/70">
              {contact.address && (
                <li className="flex gap-3">
                  <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-brand" /> {contact.address}
                </li>
              )}
              {contact.phones.length > 0 && (
                <li className="flex gap-3">
                  <Icon name="phone" size={18} className="mt-0.5 shrink-0 text-brand" />
                  <span>
                    {contact.phones.map((p, i) => (
                      <span key={p}>
                        {i > 0 && " · "}
                        <a href={`tel:${p.replace(/[^0-9+]/g, "")}`} className="hover:text-white">
                          {p}
                        </a>
                      </span>
                    ))}
                  </span>
                </li>
              )}
              {contact.email && (
                <li className="flex gap-3">
                  <Icon name="mail" size={18} className="mt-0.5 shrink-0 text-brand" />
                  <a href={`mailto:${contact.email}`} className="hover:text-white">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.whatsapp && (
                <li className="flex gap-3">
                  <Icon name="whatsapp" size={18} className="mt-0.5 shrink-0 text-brand" />
                  <a href={waLink(contact.whatsapp)} className="hover:text-white" target="_blank" rel="noopener noreferrer">
                    WhatsApp {contact.whatsapp}
                  </a>
                </li>
              )}
              {contact.hours && <li className="pl-[30px]">{contact.hours}</li>}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-4 py-5 text-xs text-white/50 md:flex-row">
            <p>{footer.copyright.replace("{year}", String(new Date().getFullYear()))}</p>
            {footer.paymentBadges.length > 0 && (
              <ul className="flex flex-wrap items-center justify-center gap-2">
                {footer.paymentBadges.map((b) => (
                  <li key={b} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 font-semibold uppercase tracking-wide text-white/80">
                    {b}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
