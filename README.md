# Sind Radio House Storefront

**Sind Radio House & Sind TV House** (10-B Rehman Mansion, Regal Market, Saddar, Karachi) runs this store as a **standalone e-commerce system**: ACs, refrigerators, washing machines, LED TVs, kitchen appliances, solar panels, inverters and AC/DC fans from Gaba National, Haier, Gree, Dawlance, PEL, Samsung, TCL, EcoStar, Kenwood, Midea, Akira, Audionic and more. It doesn't use Shopify or any other hosted platform, and has no per-user or monthly app fees. Products, checkout, orders, staff accounts, and page layout all live in this project.

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · JSON-file data store. You don't need to install a database.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # set ADMIN_SESSION_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD
npm run dev                    # http://localhost:3000   (admin: /admin)
```

Production: `npm run build && npm start`. Requires Node 18.18 or newer (Node 20 or 22 LTS recommended).

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build, including the TypeScript check and ESLint |
| `npm start` | Production server |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript only |
| `npm run test:e2e` | End-to-end checks against a running server (see Testing) |
| `npm run admin:user -- --username=owner --password="…"` | Create or reset a super admin from the server shell. Use this to recover if everyone is locked out. |

## What's in the store

**Storefront**
- **Theme:** royal blue and white, from the shop's visiting card (`src/app/globals.css`; the main colour can also be changed in Site & Checkout). Logo: `public/brand/srh-logo.svg`.
- **Homepage**, built in the Page Builder: info strip, header with search and WhatsApp, the hero banners, trust strip (Original Products · Expert Advice · Competitive Prices · After Sales Support), category cards, **Top Brands**, Best Sellers, Solar, a call/WhatsApp promo banner, AC/DC Fans, ACs, Featured (with the solar banner), TVs, Refrigerators, Washing Machines, Kitchen, New Arrivals, reviews, guides, FAQs, about text and the newsletter. A floating WhatsApp button is on every page.
- **Brands:** `/brands` and `/brands/<slug>` list each brand's products. Brands (name, colour, logo, short line) are managed in **Admin → Site & Checkout → Brands**; a product belongs to a brand when its **Brand** field matches. The shop has a brand filter.
- **Shop and category pages:** live search by name, model, or category, category tabs, sorting, and an in-stock filter.
- **Product pages:** gallery, colour/option picker, specs, quick view, and the cart drawer.
- **Native checkout (`/checkout`):** customer details; payment by Cash on Delivery, bank transfer, or card (a placeholder until a payment gateway is connected); coupons and delivery fees. Prices are always recalculated on the server, and stock is checked and reserved.
- **Receipt** at `/order/<number>?t=<secret>`. Customers track orders at **`/track`** using the order number plus phone, with a status for each item.
- **`/about`**, **`/contact`** (details, contact form and a map of Regal Market, Saddar) and policy pages at **`/policies/<slug>`** (Shipping, Refund, Warranty, Privacy, Terms). All are edited in the Page Builder.

**Admin (`/admin`)**

| Screen | Permission |
| --- | --- |
| Dashboard: orders in the last 30 days, sales, pending orders, low stock | `dashboard` |
| **Orders**: search, filter by status, payment and date; status and payment, courier and tracking, a status and tracking number per item, full history, print. Cancelling or refunding an order returns its stock. | `orders` |
| **Page Builder** (`/admin/builder`): a page selector (Home, Product template, Category template, About, Contact, Blog, Blog post template, Policy pages) with a live preview; drag sections, show or hide them, edit them, add new ones; rich content editor for policy pages | `page_builder` |
| **Messages**: Contact-form messages, mark read, reply by phone, WhatsApp or email | `orders` |
| Hero & Promo Bar: hero slides, the rotating announcement strip, the feature banner | `hero_promo` |
| Products: add, edit and delete products, images, prices and sale prices, options or variants with their own prices, colour swatches, stock, best seller / featured / new flags, **page overrides** (badge, banner, warranty text) | `products` |
| Categories: menu, icons, images, sub-categories | `categories` |
| Blog & Guides, FAQs, **Reviews** (real customer reviews, photos and video links) | `blogs_faqs` |
| Site & Checkout: brand, contact, footer, delivery fee, payment methods, coupons, order-number prefix | `site_settings` |
| **Users & Roles**: as many admin accounts as you need, with permissions per module, role presets, activate or deactivate, password reset | `users` |

Every admin API route checks permissions on the server and returns **403** when you lack access. The admin menu hides screens you can't open, and opening one by URL shows a "No access" page. A super admin has every permission, and the system always keeps at least one active super admin. Staff who hold the Users permission can't create super admins or grant permissions they don't have themselves.

### Page Builder: page selector & templates (`/admin/builder`)

A dropdown at the top of the Page Builder chooses what you're editing. Each choice loads that page's sections in the list, with a **live preview** beside it (Desktop or Mobile). The preview reloads after every save.

| Selector entry | Storefront | Notes |
| --- | --- | --- |
| Home Page | `/` | Hero, category cards, product rows, banners, reviews, FAQs and more |
| **Product Detail Page (Template)** | every `/products/<handle>` | **One layout for all products.** Sections: gallery & buy box (buy box left or right), trust badges, warranty callout, specifications table, description, promotional banner, related products (row or grid, how many) |
| Category / Collection Page | every `/collections/<slug>` | Category header (image on or off), product grid (default sort) |
| About Us Page | `/about` | Page header, rich content, image with text, service highlights… |
| Contact Us Page | `/contact` | Contact details (from Site & Checkout), contact form (phone and email fields on or off), **Google Map** (any address; defaults to the Karachi office) |
| Blog Layout | `/blog` | Header and post grid |
| Blog Post Template | every `/blog/<slug>` | Post header (cover and date on or off), content, more guides |
| Policy Pages | `/policies/<slug>` | Shipping, Refund, Warranty, Privacy and Terms, plus any page you add |

- Every page can also use the common sections: page header, rich content, image with text, banner, service highlights, FAQs, newsletter, product row, reviews and community.
- **Rich content editor** (rich content sections and policy pages): add, reorder and delete blocks: heading, paragraph, bullet or numbered list, image (upload), callout box, button and divider. Text supports `**bold**`, `*italic*` and `[link](/shop)`.
- **Per-product overrides:** in **Products → edit → Page overrides**, give one product its own **badge** (shown on its card and page), **promotional banner** (replaces the template banner; it shows even when the template banner is hidden) and **warranty text**.
- Policy pages can be **Draft** (hidden, returns 404) or **Published**. They are listed in the sitemap. Old `/pages/<slug>` links redirect permanently to `/policies/<slug>`.
- The **Warranty, Privacy and Terms** pages start with a draft text and a yellow "Draft for the Sind Radio House team" note. **Have them checked, then delete the note.**
- Contact-form messages arrive in **Admin → Messages** (needs the Orders permission). The form has a honeypot, a minimum fill time and a rate limit.
- The preview iframe is never counted in Analytics or the Facebook Pixel.

## First sign-in & accounts

**The primary admin comes from `.env.local`:**

```
ADMIN_EMAIL=gaba9211@gmail.com      # test account: swap for the shop's email (e.g. sindradiohouse@gmail.com)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin@123            # test password: swap for a strong one before launch
```

- **Fresh install:** the first sign-in with these values creates the super admin.
- **Existing install:** after changing them, run **`npm run admin:user`**. It finds the admin by email or username and updates them as a super admin: new email and password, re-activated, unlocked, and signed out everywhere. The same command recovers access from the server if needed.

**Sign-in:**
- At `/admin`, sign in with your **email (or username) + password**. There is no code on routine sign-ins.
- 5 wrong passwords lock the account (15 minutes, then longer). Sign-in attempts are rate-limited, and sessions are signed `HttpOnly` cookies lasting 8 hours.
- Optional extra security: in **My account**, anyone can turn on an **authenticator app**, which then asks for its 6-digit code at every sign-in. `ADMIN_LOGIN_OTP=required` asks everyone for an emailed code.

**Forgot password (Admin only):**
- "Forgot password?" on the sign-in page works **only for the primary Admin**: the super admin whose email equals `ADMIN_EMAIL` in `.env.local` (`gaba9211@gmail.com`). Enter that email, receive a 6-digit code (valid 10 minutes, 5 attempts), and set a new password. Every other session is then signed out.
- Entering a **staff** email is refused with: *"Staff passwords are managed by the Admin in /admin → Users."* Any **other super admin** is refused too, and the Admin resets their password in Users.

**Staff passwords (managed in `/admin → Users`):**
- The Admin sets each staff password when creating or editing the user: type one or click **Generate**.
- On the Users list, each staff row has **Password: •••• Show / Hide / Copy**, and the edit form shows the current password. **Only super admins** can view or change staff passwords. Staff who hold the Users permission can set the first password when adding a user, but can't view or change it later.
- Staff can't change their own password; it is always set by the Admin. Super-admin passwords are never shown.
- The viewable copy is encrypted with AES-256-GCM, using a key from the server environment (`ADMIN_PASSWORD_VAULT_KEY`, or derived from `ADMIN_SESSION_SECRET`). Sign-in itself still checks a one-way scrypt hash.
- Staff created before this change show **"Not viewable · set password"**; setting a new password makes it viewable.
- Passwords need at least 8 characters. While any super admin still uses `admin@123`, **Sale readiness** shows a warning.

### Emailing Forgot-password codes (SMTP)

Without SMTP, the code appears in the server terminal (and in `data/dev-otp-outbox.jsonl` in development). Codes have a 30-second resend cooldown and are capped at 5 per account per 15 minutes. To email them:


1. **Gmail:** turn on 2-Step Verification for the Google account. Then go to Google Account → Security → **App passwords**, create one, and copy the 16 characters. Other providers (Zoho, Outlook, your host's mail) work the same way with their SMTP settings.
2. Add to `.env.local` and restart the server:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=gaba9211@gmail.com
   SMTP_PASS=abcdabcdabcdabcd
   SMTP_FROM="Sind Radio House Admin <gaba9211@gmail.com>"
   ```
   With `ADMIN_OTP_PROVIDER=auto` (the default), SMTP is used as soon as `SMTP_HOST` is set.
3. Sign in, open **My account**, and click **Send test email**. If anything is wrong, the error message from the mail server is shown, and codes fall back to the server log, so the Admin is never locked out.

**Switching to the client:** change `ADMIN_EMAIL` and `ADMIN_PASSWORD`, plus the `SMTP_*` lines for their mailbox, in `.env.local`. Restart the server, run `npm run admin:user`, sign in with the new email, and use **Send test email** to confirm delivery. On the live server, remove `ADMIN_OTP_DEV_OUTBOX` and the two `RATE_LIMIT_*` test lines.

## Security, SEO, tracking, courier & analytics

### Admin security
- **Optional two-step sign-in:** after the password, a 6-digit code from an authenticator app (TOTP, RFC 6238, replay-protected) or sent by email. How emailed codes are delivered is set by `ADMIN_OTP_PROVIDER`: `smtp` for real email, `console` for the server log, or `file` for the server log plus `data/dev-otp-outbox.jsonl` (local development). Each code lasts 10 minutes and allows 5 attempts.
- **Lockout:** 5 wrong passwords lock the account for 15 minutes, doubling each time, up to 24 hours. Super admins can **Unlock** an account or **Reset 2FA** (lost phone) under Users & Roles. Recovery from the server: `npm run admin:user -- --username=… --password="…"`.
- **Sessions:** signed, `HttpOnly`, `SameSite=Lax`, `Secure` in production, and 8 hours long. A second, 10-minute token covers the OTP step and can't be used as a session.
- **Attack hardening:**
  - Rate limits: all API calls per IP, plus stricter limits on login, OTP, checkout (including per phone number), tracking and analytics.
  - Body size caps: 64 KB, or 8 MB for uploads.
  - Security headers: CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production.
  - Checkout bot checks: a hidden honeypot field and a minimum fill time.
  - The Leopards API password is never sent to the browser.
- **Sale-day caching:** storefront pages are cached and re-rendered at most once a minute. Admin saves, and products selling out, refresh the cache immediately. On top of this, put the site behind **Cloudflare (free)** with Bot Fight Mode.

### Product SEO & sitemap
- In each product (Admin → Products), set the SEO title, meta description, URL slug and per-image alt text. A Google-style preview shows how it will look.
- Product pages include OpenGraph and Twitter tags, a canonical URL, and JSON-LD `Product` data (price in PKR, stock, brand, SKU/model).
- `/sitemap.xml` lists every live product, category, post and info page. `/robots.txt` keeps admin, the API, checkout and order pages out of search engines.

### Facebook (Meta) Pixel
Enter the Pixel ID in **Admin → Site & Checkout → Facebook Pixel**. The site then fires:

| Event | When |
| --- | --- |
| `PageView` | Every page |
| `ViewContent` | Product page |
| `AddToCart` | Item added to cart |
| `InitiateCheckout` | Checkout page opened |
| `Purchase` | Receipt page, once per order; carries the order ID, value in PKR and items, and uses the order number as the event ID for deduplication |

To check it, use Meta Pixel Helper or **Events Manager → Test events**.

### Leopard Courier
Open any order and use the **Leopard Courier** panel:
- **Book:** enter the weight, pieces, COD amount, destination city and notes. You get a consignment number, with copy, track and print-slip buttons.
- **Refresh tracking:** pulls the latest status. Statuses run Booked → In transit → Out for delivery → Delivered (or Returned / Cancelled). They update the order and its items automatically, and every step is recorded in the order history.
- **Set the status manually** at any time, or **cancel** a booking before pickup.

Credentials go in `LEOPARDS_API_KEY` / `LEOPARDS_API_PASSWORD` (preferred), or under Site & Checkout → Leopard Courier. **Mock mode** (the default until keys are set) simulates bookings so staff can practise. All API field names are in `src/lib/leopards.ts`. **Check them against the API document from your Leopards merchant account, and do the first live booking with the staging URL.**

### Analytics, customers & abandoned carts
- **Admin → Analytics:** sessions, visitors, add-to-cart rate, conversion rate, revenue and average order value. Also breakdowns by channel (direct, search, social, paid ads), UTM source, medium and campaign, city, landing page and device, plus daily charts with a table view. City data for visits needs Cloudflare (or a host that adds city headers); order cities always come from checkout.
- **Admin → Abandoned Carts:** shows each visitor who added to cart but didn't order within the abandon window (default 45 minutes, configurable). Each entry has the items and model codes, value, city, source/UTM, and any phone or email typed at checkout, with click-to-call and WhatsApp links. You can filter by Active cart, Abandoned, Recovered or Ordered, and use **Mark recovered**. **Facebook audience CSV** is in Meta's customer-list format (email, phone as 92…, fn, ln, ct, country, value); the full CSV is for the sales team.
- **Admin → Customers:** everyone who ordered, with orders, total spent and last order, plus CSV and Facebook-audience exports.
- Data is first-party: one file per day in `data/analytics/`, with no IP addresses stored. Raw events are deleted after 180 days (configurable). Checkout tells customers their cart details may be used to follow up.
- The **dashboard Sale readiness** widget checks the Pixel, OTP delivery, Leopards live mode, the session secret, the site URL and products without a price. It also lists best seller, featured and new products that are sold out or low on stock.

## Testing the main workflows

Start the server, then run `npm run test:e2e` (set `E2E_BASE=http://localhost:3100` if it isn't on port 3000). It signs in with `ADMIN_EMAIL` and needs `ADMIN_OTP_DEV_OUTBOX=true` in `.env.local` (to read sign-in codes). The suite runs **172 checks**:

- **The store is standalone:** no Shopify links, IDs or images anywhere, all pages render, and images are self-hosted.
- **The Page Builder:** moves New Arrivals between Best Sellers and Featured, and checks that hiding a section and renaming one take effect. Your own layout is restored afterwards.
- **Page selector & templates:**
  - Every selector entry loads, and `/admin/layout` redirects to the builder.
  - The Product template change (buy box left, specs hidden, banner on, new warranty text) appears on sampled product pages across the catalogue.
  - A product's own badge, banner and warranty replace the template's on that product only, and its banner still shows when the template banner is hidden.
  - About and Contact edits go live, the map and CSP are checked, and a contact message reaches Messages.
  - A policy edit goes live, drafts return 404, `/pages/…` redirects, and the sitemap lists `/about` and `/policies/…`.
  - The blog post template is checked, staff without the Page Builder permission are refused, and everything is restored afterwards.
- **Passwords:** only super admins view or change staff passwords. Forgot password is refused for staff and for a second super admin. The primary Admin's reset flow is run end to end, resetting to the **same** password, so your login doesn't change.
- **Checkout and orders:**
  - Prices are recalculated on the server, and stock limits are enforced.
  - Orders get numbers like `SRH-<year>-0001`.
  - The receipt needs its secret token, and tracking needs the matching phone number.
  - The status flow runs Confirmed, then per-item Dispatched, then Delivered and paid. Cancelling returns stock, only once.
- **Access control:** each permission returns 403 when missing and hides its menu items; staff can't escalate themselves; deactivation signs a user out at once.
- **Security:**
  - Security headers are present.
  - A correct password alone doesn't give a session; a wrong code is rejected, an emailed code works, and the cookie has the right flags.
  - An account locks after 5 wrong passwords, and an admin can unlock it.
  - An authenticator app can be enrolled, signs in, and its codes can't be replayed; 2FA can be reset.
  - Oversized requests get 413, the honeypot and fill-time checks block bots, and rate limits return 429.
- **SEO and Pixel:** custom title and description, OpenGraph and canonical tags, JSON-LD in PKR, the sitemap and robots files, Pixel ID validation, and the Pixel turning on and off.
- **Leopard Courier (mock):** a booking gets a CN and the order becomes Packed. Tracking moves it to In transit (order Dispatched), then Out for delivery, then Delivered (order and items Delivered). Double-booking is blocked, the history is complete, and customer tracking shows the CN.
- **Analytics:** a session with UTM tags, bots ignored, a cart with contact details shown as an Active cart, a cart linked to an order shown as Ordered, and an abandoned cart. Also both CSV formats, Mark recovered, dashboard source/campaign/city figures, the customer CSV, and export permissions.

The tests create their own products, orders, users and analytics events, and remove them afterwards. Rate limits are in memory, so restart the server between back-to-back test runs.

**By hand:**
1. **OTP:** sign out and sign in. After the password, enter the 6-digit code; in local development it is printed in the server terminal and in `data/dev-otp-outbox.jsonl`. Then go to My account → **Set up an authenticator app**, scan the QR code, confirm, sign out, and sign in with the app code.
2. **Lockout:** create a test user, enter a wrong password 5 times, then the right one. The account is locked; unlock it from Users & Roles.
3. **SEO:** edit a product's SEO title and description, save, and view the page source. The `<title>`, `og:*` and JSON-LD reflect the change. Then open `/sitemap.xml` and `/robots.txt`.
4. **Pixel:** add your Pixel ID in Site & Checkout. With Meta Pixel Helper installed, browse a product, add to cart, check out and complete an order: you should see PageView, ViewContent, AddToCart, InitiateCheckout and Purchase.
5. **Leopards:** open an order, go to the Leopard Courier panel, click **Book (mock)**, then **Refresh tracking** three times. The order moves Packed → Dispatched → Delivered.
6. **Abandoned carts:** in a private window, add a product to the cart, go to checkout, type a phone number and leave. After the abandon time (lower it to 10 minutes in Site & Checkout to test), the cart appears under Abandoned Carts. Then **export the Facebook audience CSV**.
7. **Page Builder:** open **/admin/builder** and choose **Product Detail Page (Template)**. Edit *Gallery & buy box*, set the buy box to the left, and save. The preview and every product page change. Switch the *Preview with* product to confirm. Then choose **About Us Page** or **Contact Us Page** and edit the text, and **Policy Pages** to edit Shipping or Warranty with the block editor.
8. **Restricted staff:** add a user with the **Order Manager** preset and sign in as them in a private window. Only Dashboard, Orders and Customers appear, and `/admin/products` shows **No access**.

**Mobile vs desktop:** in Chrome or Edge, press F12, then Ctrl+Shift+M. Try 360–430px, 768–1024px and 1280px and up.

## Data & persistence

Every piece of content is a JSON file in `data/`, accessed through one storage interface (`src/lib/store/types.ts`). Writes are atomic (a temp file, then a rename) and queued, so two saves can't overwrite each other.

| File | Contents |
| --- | --- |
| `products.json`, `categories.json` | Catalog. Images are in `data/uploads/catalog/` and `data/uploads/<month>/` |
| `orders.json` | Orders with per-item status, Leopard shipment and history (**customer PII: not in git**) |
| `analytics/*.jsonl`, `cartFlags.json` | Visits, carts and abandoned-cart leads, one file per day (**PII: not in git**) |
| `users.json` | Admin users and permission maps (**password hashes: not in git**) |
| `sections.json` | Homepage layout (order, visibility, settings) |
| `settings.json` | Brand, contact, footer, info pages, checkout and payments |
| `hero.json`, `posts.json`, `faqs.json`, `testimonials.json`, `subscribers.json` | Content |

**Back up the whole `data/` folder daily**, for example with a cron job running `tar czf backup-$(date +%F).tgz data` copied to Google Drive or Dropbox via rclone.

To move to a database later (SQLite, Postgres or Supabase, MongoDB), implement the `ContentStore` interface in one new file and switch it in `src/lib/store/index.ts`. Pages, admin screens and APIs don't change. Consider this once orders reach roughly 20,000 or more, or if you run more than one server.

## Hosting on a tight budget (~30,000 PKR for several years)

What the app needs: **one always-on Node.js process with a writable disk**, about 512 MB to 1 GB of RAM and 1–2 GB of storage, including about 60 MB of product images. It doesn't need a database server.

| Option | Approx. cost* | Notes |
| --- | --- | --- |
| **Pakistani cPanel hosting with "Setup Node.js App"** | ~5–12k PKR/year | Cheapest workable option. Check that the plan supports Node 20+, SSH, and long-running apps, and that it has at least 1 GB RAM. Run `npm run build` on your PC and upload the project. |
| **Small VPS** (1–2 GB RAM: Hetzner CX22, Contabo, or a local provider) | ~1,200–2,500 PKR/month | Most reliable and fastest. Run `npm start` under pm2, behind Nginx, with a free Let's Encrypt SSL certificate. 2 years is roughly 30k. |
| Oracle Cloud "Always Free" VM | 0 | Works, but signup and capacity are unpredictable. Good for staging or backup. |
| Vercel/Netlify free tiers | — | **Not suitable as-is**: their filesystem is read-only, and the free plans exclude commercial use. They would need the database switch above. |

- **Domain:** a `.pk` or `.com` domain costs about 3–5k PKR/year. Put DNS on **Cloudflare's free plan**, which adds a CDN and caching and reduces server load.
- **Email:** use the domain registrar's free forwarding, or Zoho Mail's free tier, rather than paid hosting email.
- **Rough plan within 30k:** a cPanel Node plan for 3 years (~25k) plus Cloudflare (free), with the domain paid separately. Or a VPS for about 2 years. Prefer annual billing, and avoid add-ons such as paid SSL, "site builders", or paid backups. The backup command above is free.

\*Prices change. Confirm current prices with the provider before buying.

## Image sizes (shown in the admin)

Every upload field in the admin shows its recommended size, and warns after upload when a picture has the wrong shape or is too small. The sizes live in `src/lib/image-sizes.ts`:

| Where | Size |
| --- | --- |
| Product images | **1000 × 1000 px** square, white/transparent background |
| Hero banner (desktop / mobile) | **1600 × 500** / **900 × 600** |
| Promo banner (desktop / mobile) | 1600 × 400 / 900 × 600 |
| Feature banner (beside Featured) | 725 × 800 |
| Category image | 600 × 600 |
| Brand logo | 400 × 160 transparent PNG |
| Site logo | 600 × 144 transparent PNG |
| Blog cover | 1200 × 675 |
| Page header background | 1920 × 600 |
| Image with text | 1200 × 900 |
| Customer photo (reviews) | 900 × 1200 |

The starter banners (`public/banners/`) and the product pictures of the non-Gaba products (`public/products/`) are drawn illustrations. Replace product pictures with real photos in Products → edit → Images as they become available. **Prices of the starter products are estimates: check every price in Admin → Products before launch.**

## Project structure

```
data/                     JSON store + uploads (see above)
public/                   logo, starter banners, product & category illustrations
scripts/                  e2e.mjs (tests), admin-user.mjs (recover/create super admin)
src/app/(store)/          storefront: home, shop, collections, products, checkout, order, track, contact, pages, blog
src/app/admin/            login + admin panel screens (each guarded by requirePage)
src/app/api/              checkout, quote, track, newsletter + /api/admin/* (each guarded by requireApi)
src/components/           home sections, product, cart, shop, orders, layout, admin
src/lib/                  store/, orders.ts, users.ts, admin-session.ts (auth/RBAC), permissions.ts, validate.ts
src/middleware.ts         blocks unsigned requests to /admin and /api/admin
src/types/catalog.ts      data model
```
