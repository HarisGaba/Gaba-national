import Link from "next/link";
import type { Category, SiteSettings } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { isExternal, telLink, waLink } from "@/lib/utils";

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
  const { contact, footer, socials, brand, brands } = settings;
  return (
    <footer className="mt-20">
      {/* Help band */}
      <div className="container-page relative z-10 -mb-14">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand to-sky px-6 py-8 text-white shadow-[0_24px_60px_-28px_rgba(31,60,153,0.9)] sm:px-10 md:flex md:items-center md:justify-between md:gap-8">
          <span className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Free expert advice</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold leading-tight sm:text-3xl">Not sure which solar system or fan to buy?</h2>
            <p className="mt-1.5 text-sm text-white/85">Tell us your load and budget. We&apos;ll suggest the right panels, inverter and fans.</p>
          </div>
          <div className="relative mt-5 flex flex-wrap gap-3 md:mt-0 md:shrink-0">
            {contact.whatsapp && (
              <a href={waLink(contact.whatsapp, `Hi ${brand.name}, I need advice on a solar system / fans.`)} target="_blank" rel="noopener noreferrer" className="btn bg-white px-5 py-3 text-brand shadow-md hover:bg-brand-soft">
                <Icon name="whatsapp" size={18} /> WhatsApp us
              </a>
            )}
            {contact.phones[0] && (
              <a href={telLink(contact.phones[0])} className="btn border border-white/40 px-5 py-3 text-white hover:bg-white/10">
                <Icon name="phone" size={17} /> {contact.phones[0]}
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="bg-navy bg-[radial-gradient(900px_400px_at_85%_0%,rgba(59,155,227,0.18),transparent_60%)] pt-14 text-white">
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
          <div>
            {brand.logo && (
              <Link href="/" className="inline-block rounded-xl bg-white px-4 py-2.5 shadow-sm">
                <img src={brand.logo} alt={brand.name} className="h-11 w-auto" />
              </Link>
            )}
            <p className="mt-5 text-sm leading-6 text-white/70">{footer.about}</p>
            {socials.length > 0 && (
              <div className="mt-5 flex gap-2">
                {socials.map((s) => (
                  <a
                    key={s.platform + s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.platform}
                    className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition hover:bg-sky"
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
            <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-widest">Visit or call us</h3>
            <ul className="space-y-3.5 text-sm text-white/70">
              {contact.address && (
                <li className="flex gap-3">
                  <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-sky" /> {contact.address}
                </li>
              )}
              {contact.phones.length > 0 && (
                <li className="flex gap-3">
                  <Icon name="phone" size={18} className="mt-0.5 shrink-0 text-sky" />
                  <span>
                    {contact.phones.map((p, i) => (
                      <span key={p}>
                        {i > 0 && " · "}
                        <a href={telLink(p)} className="hover:text-white">
                          {p}
                        </a>
                      </span>
                    ))}
                  </span>
                </li>
              )}
              {contact.whatsapp && (
                <li className="flex gap-3">
                  <Icon name="whatsapp" size={18} className="mt-0.5 shrink-0 text-sky" />
                  <a href={waLink(contact.whatsapp)} className="hover:text-white" target="_blank" rel="noopener noreferrer">
                    WhatsApp {contact.whatsapp}
                  </a>
                </li>
              )}
              {contact.email && (
                <li className="flex gap-3">
                  <Icon name="mail" size={18} className="mt-0.5 shrink-0 text-sky" />
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-white">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.hours && (
                <li className="flex gap-3">
                  <Icon name="sun" size={18} className="mt-0.5 shrink-0 text-sky" /> {contact.hours}
                </li>
              )}
            </ul>
          </div>
        </div>

        {brands.length > 0 && (
          <div className="border-t border-white/10">
            <div className="container-page flex flex-col gap-3 py-6 md:flex-row md:items-center">
              <p className="shrink-0 text-xs font-bold uppercase tracking-[0.2em] text-white/50">Authorised brands</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {brands.map((b) => (
                  <li key={b.slug}>
                    <Link href={`/brands/${b.slug}`} className="font-display text-sm font-extrabold text-white/75 transition hover:text-white">
                      {b.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-4 py-5 text-xs text-white/50 md:flex-row">
            <p>{footer.copyright.replace("{year}", String(new Date().getFullYear()))}</p>
            {footer.paymentBadges.length > 0 && (
              <ul className="flex flex-wrap items-center justify-center gap-2">
                {footer.paymentBadges.map((b) => (
                  <li key={b} className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-semibold uppercase tracking-wide text-white/80">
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
