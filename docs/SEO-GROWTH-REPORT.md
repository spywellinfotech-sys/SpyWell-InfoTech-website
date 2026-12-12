# LiveCard.in – Organic Growth & Analytics (branch `seo-growth`)

Status: **built and tested on a branch. Not deployed.** Production deploys only from `main` (the `livecard` repo workflow also runs every 3 hours), so nothing reaches livecard.in until this branch is merged.

---

## 1. Existing system audit

| Area | What exists | Finding |
|---|---|---|
| Hosting / build | GitHub Pages. The `livecard` repo builds `SpyWell-InfoTech-website@main`, copies `public/dyname/*` to the site root, rewrites `/dyname/` → `/`, adds per-card OG pages, cache-busting and a `check-dist` safety gate | Sound. The architecture was kept as is. |
| Marketing pages | Homepage plus 13 landing pages (generator `scripts/make-landing.mjs`), plans and legal pages | Good base: unique titles, canonical, OG, Breadcrumb and FAQ schema |
| App | `/studio/*` (Supabase auth, Studio, editors, Lite CRM, views) | Most tool pages are `noindex` |
| Analytics | Homepage called `gtag()` but **no GA tag was loaded anywhere** on livecard.in. Only first-party live-visitor tracking (`lc-t.js`, `lc-live.js`) | All marketing events were being lost |
| Search Console | Verification file `googlebabc3bdce0957a5e.html` is present; robots.txt points to the sitemap | OK |
| Deep links | `/studio/?go=visiting / invitation / greeting / address / car` is remembered across login | Not used by the marketing CTAs before this change |

## 2. SEO problems found

1. No GA4 at all: conversions could not be measured.
2. **App tool pages were indexable** with thin, login-walled content that competes with the landing pages: `/studio/address/`, `/studio/carqr/`, `/studio/greeting/`, `/studio/places/`.
3. Weak meta descriptions:
   - Terms: 25 characters.
   - Disclaimer: 24 characters.
   - Privacy: grammar error.
4. Plans title "Free Plan" did not match how people search.
5. No Open Graph tags on the plans and legal pages, so WhatsApp and Facebook showed bare links.
6. Several of the requested target keywords had no page:
   - Free Digital Business Card
   - Online Visiting Card
   - Business Card Maker
   - Personal Website
   - Invitation Card Maker
   - Wedding Invitation Card
   - Digital Address Card
   - Free Greeting Card
7. Landing-page CTAs said "Start free" and sent everyone to the generic Studio home, which adds an extra step after login.
8. **Not changed, recommended:** public cards (`/v/<slug>`) are `noindex` redirect pages, so customer businesses cannot rank by their own name. Making them indexable should be opt-in per user.

**No problems found in:**
- Broken internal links: 0 across all marketing pages.
- Canonical tags: all correct after the `/dyname/` rewrite.
- Sitemap: every URL resolves.
- robots.txt: OK.

## 3. Files changed and why

| File | Change |
|---|---|
| `public/studio/lc-ga.js` (new) | GA4 layer: config, privacy guards, SPA page views and all events (see §4) |
| 53 HTML pages (`public/dyname/**`, `public/studio/**`) | One `<script src="/studio/lc-ga.js">`. On Supabase pages it goes right after supabase-js. No other code changed |
| `public/dyname/index.html` | The old raw `gtag(data-t)` call is replaced by standard `cta_click`. Other changes: <ul><li>Main CTAs go straight to new-card creation (`?go=visiting`).</li><li>New "Make any card in 2 minutes" section linking the 8 new pages.</li><li>Footer links to the new pages.</li><li>Mobile sticky "Create Free Digital Card" bar after scrolling.</li></ul> |
| `public/dyname/i18n.js` | `lang_hi` event → `language_change {language}` |
| 12 existing landing pages | "Start free" → **"Create Free Card"**, which deep-links into the right creator. Also added: a trust line, a mobile sticky CTA, and links to the new related pages |
| 8 new landing pages + `scripts/make-landing-growth.mjs` | See §5 |
| `public/dyname/sitemap.xml` | 20 → 28 URLs. Existing URLs kept |
| `plans`, `terms`, `disclaimer`, `privacy` | Better titles and descriptions; OG tags |
| `studio/address`, `carqr`, `greeting`, `places` | `noindex` |
| `public/studio/lc-quickpub.js` | Post-publish sheet: added **"Share to other apps"** (native share: Instagram, Facebook, SMS…) and `share_card` events for WhatsApp, copy link and native share |
| `scripts/make-landing.mjs` | Template now includes the GA script, so regenerating keeps it |

**Not touched:**
- Supabase schema, RLS, auth flow.
- Card rendering, Studio, Lite CRM logic.
- Payments, the app, and the deploy workflow.

## 4. GA4 setup and verification

**Setup (5 minutes):**
1. analytics.google.com → Admin → Create property "LiveCard" (India, INR) → Web stream `https://livecard.in`.
2. Copy the Measurement ID (`G-XXXXXXX`).
3. Put it in `public/studio/lc-ga.js`, line `var GA_ID = '';`. While it is empty, analytics stays fully off.
4. In GA4 → Admin → Events, mark **sign_up, card_create, card_publish, invitation_create** as key events (conversions).
5. Optional: Admin → Custom definitions → add event-scoped dimensions `product_type`, `cta_id`, `method`, `occasion`, `lc_area`, and the user-scoped dimension `lc_shell`.
6. Link Search Console: GA4 → Admin → Search Console links.

**Events and parameters (no personal data):**

| Event | When | Parameters |
|---|---|---|
| page_view | Every page, plus SPA `pushState` / `popstate` | page_location (query and hash stripped, `utm_*` kept), page_title |
| sign_up | First sign-in of an account created within the last 10 minutes | method (phone / google / email) |
| login | A new sign-in (deduped by `last_sign_in_at`, so reloads and tab refocus do not count) | method |
| card_create | A `studio_designs` insert succeeds (any creator page) | product_type |
| invitation_create | Same, when product_type = invitation | occasion |
| card_publish | A `studio_designs` update to `status:'published'` succeeds | product_type |
| template_select | A template is chosen when creating, or switched in the editor | product_type, template_id (random UUID) |
| cta_click | Marketing-page buttons to the Studio, or `data-t` / `.cta` | cta_id, cta_text (button label), link_path |
| share_card | WhatsApp share link, native share sheet, or the post-publish copy / WhatsApp / native buttons | method, content_type, context |

**Privacy guards:**
- No names, phone numbers, emails, card text, user IDs or tokens are sent.
- WhatsApp *contact* links (`wa.me/<number>`) are not counted as shares.
- Google signals and ad personalisation are off.
- Measurement is skipped for bots, non-livecard hosts and admin devices (`localStorage lc_notrack=1`).

**Duplicate protection:**
- Each event is deduped in-page within a short window.
- Login and sign-up are deduped across reloads.
- `send_page_view:false` plus one manual page_view per URL.

**Verify after deploy:**
1. Open tagassistant.google.com, connect `https://livecard.in`, then watch GA4 → Admin → **DebugView**.
2. Check Realtime: a page_view should appear within seconds.
3. Click "Create Free Card" → `cta_click`. Log in → `login`. Create a card → `card_create`. Publish → `card_publish`. Share → `share_card`.
4. In DebugView, open each event and confirm that no parameter contains a phone, email or name.

## 5. New SEO landing pages

Each page targets a distinct search intent. All pages share the same building blocks:
- A unique H1, intro and Hindi summary.
- A unique middle section: a comparison table, use-cases or an options list.
- A demo mock-up with sample data, labelled "Example with sample details".
- 4–5 unique FAQs, with FAQPage + HowTo + Breadcrumb schema.
- Related internal links.
- A prominent "Create Free Card" button (hero, mid-page and mobile sticky bar) that deep-links into the right creator.

| URL | Intent | Unique angle | CTA → |
|---|---|---|---|
| /free-digital-business-card/ | "free" buyers | what is free, cost vs printed cards (table) | ?go=visiting |
| /online-visiting-card/ | sharing online | where to place the link (WhatsApp, bio, signature, Google profile) | ?go=visiting |
| /digital-business-card-maker/ | maker / tool | customisation table, templates | ?go=visiting |
| /personal-website/ | individual professionals | doctors, tutors, consultants; links to Mini Website and Portfolio | ?go=visiting |
| /invitation-card-maker/ | all occasions | 10 occasion types, animations, reminders | ?go=invitation |
| /wedding-invitation-card/ | Indian weddings | haldi / mehndi / sangeet, UPI shagun, number hiding, after-wedding thank-you | ?go=invitation |
| /digital-address-card/ | address + map | guests, couriers, villages / landmarks | ?go=address |
| /free-greeting-card/ | festival wishes | 13 occasions, shop offer line | ?go=greeting |

Two of the ten requested keywords already had pages, which were upgraded rather than duplicated:
- **Digital Visiting Card**: `/digital-visiting-card/`
- **Car Call QR**: `/car-call-qr/`

Every feature claim was checked against the current Studio code and the invitation feature list. No testimonials or user counts were invented.

## 6. Event tracking verification (done locally)

Test setup: production build, served at `livecard.in` through a host mapping, with the real supabase-js v2 and a fake network.

| Test | Result |
|---|---|
| 42 routes: every sitemap URL plus 14 Studio routes and robots / sitemap | All 200, **0 JS errors**, exactly **1 page_view** each |
| URL `/?utm_source=test&phone=9999…#x` | page_location sent as `/?utm_source=test`, with the phone param and hash removed |
| SPA pushState to `/new-path?token=abc` | page_view for `/new-path`, with the token removed |
| CTA clicked twice | 1 `cta_click` |
| `wa.me/?text=` vs `wa.me/9199…` | share_card only for the first |
| insert invitation, then publish, then template switch | template_select, card_create, invitation_create{occasion:wedding}, card_publish, template_select. The request results were unchanged, so app behaviour is unaffected |
| SIGNED_IN fired twice, then a new sign-in | 1 sign_up (method phone), then 1 login (method google) |
| `check-dist` safety gate | OK (94 JS files, 359 local references) |

## 7. Performance (Lighthouse, mobile, local build)

| Page | Perf | A11y | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| / | 96 | 95 | 96 | 100 | 1.1 s | 0.006 |
| /free-digital-business-card/ | 100 | 96 | 100 | 100 | 0.8 s | 0 |
| /wedding-invitation-card/ | 100 | 95 | 100 | 100 | 0.8 s | 0 |
| /digital-visiting-card/ | 100 | 93 | 100 | 100 | 0.8 s | 0 |
| /studio/ | 68 | 98 | 96 | 58* | 5.2 s | 0 |

\* The Studio is the login app and is deliberately `noindex`.

These figures come from a local server with no network latency and external CDNs blocked, so they are optimistic. Re-check real-world numbers in PageSpeed Insights and the Search Console Core Web Vitals report after deploy. The GA script loads async and does not add blocking time.

## 8. Deployment instructions

1. Set the GA4 Measurement ID in `public/studio/lc-ga.js` (see §4).
2. Merge branch `seo-growth` into `main` in `SpyWell-InfoTech-website`.
3. Run the **Deploy livecard.in** workflow, or wait for the 3-hourly run. `check-dist` blocks the deploy on errors.
4. Search Console → Sitemaps → resubmit `https://livecard.in/sitemap.xml` (28 URLs). Then use URL Inspection → Request indexing for the 8 new URLs.
5. Verify the events with DebugView (§4).

**Rollback:** revert the merge commit and redeploy. No database changes were made, so no user data is affected.
