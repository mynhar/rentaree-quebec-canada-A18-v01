# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Product

**Rentaree** — web app to rent and list properties in **Quebec, Canada**. The differentiator: every
listing shows photos, a **3D walkthrough (Matterport embed)** and the **real dimensions of each room**,
extracted from the scan itself. A 3D scanning service is also offered to property owners.

## Commands

- `npm start` / `ng serve` — dev server at `http://localhost:4200` (development config, no optimization, source maps).
- `npm run build` / `ng build` — production build to `dist/rentaree-quebec-canada-a18-v01` (production is the default configuration).
- `npm run watch` — incremental development build with `--watch`.
- `npm test` / `ng test` — unit tests via Karma + Jasmine in Chrome. Run a single spec with a fdescribe/fit focus or `ng test --include='**/name.spec.ts'`. Note: no `.spec.ts` files exist yet.
- Scaffolding: `ng generate component features/<area>/<name>` (project prefix is `app`).

**After any change, run `ng build` and fix the errors before considering the task done.** There is no linter
configured, so the compiler is the only automated check; the production build also fails on bundle budgets
(initial > 1 MB, component styles > 10 kB — worth knowing before adding a heavy dependency).

## Architecture

Angular 18 standalone SPA (no NgModules) backed by Supabase for auth and data. There is no custom backend — the browser talks to Supabase directly via `@supabase/supabase-js`.

**Bootstrap chain:** [main.ts](src/main.ts) → [app.config.ts](src/app/app.config.ts) (`appConfig` providers: router with `withComponentInputBinding()`, `provideHttpClient`, zoneless-ish `eventCoalescing`) → [app.component.ts](src/app/app.component.ts) (just `<router-outlet />`).

**Routing** ([app.routes.ts](src/app/app.routes.ts)) is fully lazy — every route uses `loadComponent`. Protected routes attach `authGuard`; role-restricted routes (`/escaner`, `/admin`) attach `roleGuard([...])`.

**`core/` = cross-cutting singletons, `features/` = routed screens.**
- [core/supabase/supabase.service.ts](src/app/core/supabase/supabase.service.ts) — single `SupabaseClient` (PKCE flow, `detectSessionInUrl` for OAuth redirects). Everything else reaches Supabase through `inject(SupabaseService).client`.
- [core/auth/auth.service.ts](src/app/core/auth/auth.service.ts) — reactive auth state via **signals** (`session`, `profile`, `loading`) and `computed` (`isAuthenticated`, `role`, `needsProfileCompletion`). Subscribes to `onAuthStateChange` to stay in sync. Exposes `whenReady()` — a promise guards await before deciding, so async guards never race the initial session fetch.
- [core/guards/](src/app/core/guards/) — `authGuard` (requires session → `/auth`) and `roleGuard(allowed[])` factory (session + role check → `/quebec-city`). Both `await auth.whenReady()` first.
- [core/models/database.types.ts](src/app/core/models/database.types.ts) — hand-written interfaces mirroring the Supabase schema (`Profile`, `Property`, `PropertyMedia`, `PropertyDimension`, `ScanRequest`) and union string types (`UserRole`, `PropertyType`, `PropertyStatus`, etc.). Keep these in sync with the DB manually.
- [core/util/](src/app/core/util/) — `format.ts` (`formatCAD()`, `buildAddress()`), `geocoding.service.ts` (Nominatim), `safe-url.pipe.ts` (3D embed allowlist), `motion.ts` (lazy `motion`, see below).

**Features:** `landing/`, `auth/`, `properties/` (`quebec-city` list+map+split, `property-form`, `property-detail`), `scanning/` (scanner panel), `admin/` (roles + scanner assignment).

**Map and geocoding are deliberately key-free**, and each choice carries a constraint:
- [property-map.component.ts](src/app/features/properties/quebec-city/property-map.component.ts) uses **maplibre-gl** with the free OpenFreeMap `positron` style. It is the one imperative corner of the app: markers are held in a `Map` and re-rendered by `effect()`s watching the `properties`/`selectedId` inputs, so it must tear itself down in `ngOnDestroy`. It sets `ViewEncapsulation.None` in order to style MapLibre's own DOM, and `maplibre-gl.css` is loaded globally from `angular.json` (build target only, not test).
- [geocoding.service.ts](src/app/core/util/geocoding.service.ts) uses **Nominatim**, which permits at most 1 request/second. That is why the property form only geocodes on an explicit "buscar coordenadas" button press, never on keystroke. Preserve that, or swap the provider.
- Properties with null `latitude`/`longitude` simply have no pin; `DEFAULT_MAP_CENTER` (Montréal) is the fallback center.

**Auth flow specifics:** email/password sign-up passes `first_name`/`last_name`/`phone` as user metadata; Google OAuth users have no phone, so `needsProfileCompletion` gates them into [complete-profile.component.ts](src/app/features/auth/complete-profile.component.ts) before they can publish. A `profiles` table row is expected to exist per auth user (created by a DB trigger, loaded by `loadProfile`).

## Business rules (do not break)

- **The expediente (`EXP-YYYYMM-DD-NNNN`) is generated by a DB trigger.** Never send it from Angular.
- **Real security lives in RLS, not in the guards.** Guards are UX only. Every operation must be safe
  even if someone calls the Supabase API directly. The `role` column on `profiles` is protected by a
  trigger: only an admin can change it.
- **3D walkthrough URLs are allowlisted** (Matterport, Kuula, Polycam) both when saving and when
  rendering ([safe-url.pipe.ts](src/app/core/util/safe-url.pipe.ts)). Angular blocks external iframe
  `[src]` by design — do not blanket-bypass it.
- Roles: **Cliente** (default on sign-up) → **Escáner** → **Administrador**.
- Room dimensions come from the 3D scan and are entered by the Escáner; the total area is written back
  to `properties.area`. It is **derived, never typed in** — `ScanService.saveDimensions()` recomputes it
  as the sum of the rooms (in `m2`).
- `saveDimensions()` and `saveTour()` are **delete-then-insert**: the incoming set replaces the stored one
  rather than merging into it. Callers must always submit the complete set.
- Assigning a scanner writes `properties.scanned_by` as well as `scan_requests.scanner_id` — that column
  is what grants the scanner edit rights through RLS, so the two must move together
  (`ScanService.assignScanner()`).
- Because RLS is the authorization layer, the services intentionally issue **unscoped** queries
  (`listRequests()` selects all of `scan_requests`, `search()` all of `properties`) and let the database
  narrow the rows. Don't "fix" that by adding client-side owner filtering; it would be redundant and would
  mask a missing policy.

## Visual system — "Teal Trust Marketplace"

Tokens live in [src/styles.css](src/styles.css). **Always use them; never invent colors, fonts or
spacing.** The file starts with a comment block explaining the intent — read it before changing tokens.

**Two colour signals with non-overlapping jobs. Do not blur them:**

- `--accent` (teal `#0F766E`) = **action**. Primary buttons, active states, links. Nothing else.
- `--trust` (blue `#0369A1`) = **verified/measured**. Reserved **solely** for the differentiator: the 3D
  tour badge and the measured-rooms line. If trust-blue starts appearing on ordinary UI it stops meaning
  anything, and the one thing that separates Rentaree from Centris disappears into the noise.

Neutrals are **warm stone** (`--paper #FAFAF9`, `--surface`, `--surface-2`, `--ink`/`--ink-2`/`--ink-3`,
`--line`/`--line-2`/`--line-strong`). The background is deliberately near-white and **not tinted** —
a coloured surface contaminates the property photos, which are the actual content.

- Fonts: **Plus Jakarta Sans** (`--font-display`, headings), **Inter** (`--font-body`), **IBM Plex Mono**
  (`--font-mono`: prices, expedientes, dimensions — anything measured).
- **Dark mode** ships via `@media (prefers-color-scheme: dark)` on `:root`, plus `color-scheme: light dark`.
  Never hard-code `#fff`/`rgba(255,255,255,…)`; use `--surface`, or `--scrim`/`--scrim-ink` for the
  translucent overlays on top of photos.
- **Architectural** aesthetic: line floor plans, dimension ticks, measurement marks. Sober, roomy,
  photo-first. Rounded cards (`--radius-lg`), generous `--space-*`.
- **Hard rule: nothing that looks templated or "AI-generated."** No cream + high-contrast serif +
  terracotta, no purple gradients, no emoji as icons — inline SVG only (stroke `currentColor`,
  `stroke-width="2"`, `aria-hidden="true"`).
- **Accessibility is part of the token layer, not an afterthought:** body text is 16px (`--text-base`),
  every interactive element clears 44×44px (`--touch`) — compact controls keep the tap area with a
  centred `::after`, never by shrinking it — control borders use `--line-strong` (≥3:1, WCAG 1.4.11),
  and `styles.css` ends with a mandatory `prefers-reduced-motion` block.

**Shared primitives — reuse, never redefine locally.** Duplicating one of these in a component's inline
styles is how the drift happened (`.msg` had five different-looking copies before it was promoted):
`.btn` (+ `--primary`/`--ghost`/`--sm`/`--block`), `.input`, `.field` (+ `__label`/`__hint`/`__error`),
`.chip` (+ `__count`/`.is-on`), `.tag` (the non-clickable twin of `.chip` — never put `.chip` on a
`<span>`, it inherits the pointer cursor and a 44px tap area that would cover its neighbours), `.seg`
(segmented control, `button.is-on`), `.badge` (+ `--trust`/`--muted`/`--ok`), `.msg` (+ `--error`/`--ok`),
`.panel`, `.table`, `.mark` (+ `__tick`, the logo), `.skip`, `.scrim`, `.sr-only`, `.tap-44`,
`.mono-label`. Active state is always the class `.is-on`.

A component's inline `styles` should carry **layout, density and one-off decoration only**. If you find
yourself restating a border, a radius, a font or a state colour, the primitive is what needs changing.
`.msg` deliberately carries **no margin** — spacing belongs to whoever places it.

**Status colour follows meaning, not convenience.** `--accent` is action, so a *state* pill never uses it:
finished is `.badge--ok` (`--ok`), pending is `.badge--muted`. Same reasoning as the accent/trust split.

**Feedback must be announced, and a live region has to pre-exist.** A `role="status"`/`role="alert"`
element created in the same change-detection pass as its text is usually not announced. So the container
is always in the DOM and only the content sits inside the `@if`; `.msg:empty { display: none }` keeps the
empty one from leaving a gap. (`:empty` works because Angular's default `preserveWhitespaces: false`
strips whitespace-only text nodes.) Anything that writes to the DB with no confirm button — the admin's
assign-scanner / schedule / change-role — must set an acknowledgment key.

**Errors are identified in text, never by colour alone** (WCAG 1.4.1 / 3.3.1). The form's `errorFor(ctrl)`
returns a *key*; the field renders `.field__error` with an `id` that the input points to via
`aria-describedby`, plus `aria-invalid`. A red border on its own is not an error message.

**Motion goes through [core/util/motion.ts](src/app/core/util/motion.ts) — never `import 'motion'` directly.**
`cargarAnimate()` checks `prefers-reduced-motion` *before* the dynamic `import()`, so a user who asks for
reduced motion never even downloads the library, and the dynamic import keeps it out of the initial
bundle (it lands in a ~22 kB lazy chunk). Use `aparecer(elements, { escalonado, desplazamiento })` for
entrances; it no-ops when motion is reduced or the list is empty. Animate **only** `opacity` and
`transform`. Durations and easing come from the `MOTION` constant. Stagger is capped deliberately
(the property list animates the first 10 cards) — staggering fifty turns a signal into a wait.
Elements are obtained with signal queries (`viewChild`/`viewChildren`) read inside an `effect()`, which
therefore runs after render.

**Repeated controls need individual accessible names.** Six identical selects in a table all announce as
"combo box"; each carries an `aria-label` naming its row (`admin.users.roleFor` → "Role of Marie
Tremblay"). A container that scrolls horizontally needs `tabindex="0" role="region"` or it is unreachable
without a mouse (WCAG 2.1.1) — that is what `.scroller` is for in the admin tables.

**Tabs implement the full WAI-ARIA pattern or don't claim to be tabs.** `role="tablist"` obliges
`aria-selected`, `aria-controls`, roving `tabindex` (0 on the active tab, -1 on the rest) and left/right
arrow keys, with focus following the selection. Panels get `tabindex="0"` only when they contain no
focusable element — the admin panels contain selects, so they must not have it.

## i18n (trilingual: FR default, EN, ES)

Transloco (`@jsverse/transloco`), configured in [app.config.ts](src/app/app.config.ts). **French is the
default and the fallback** — in Quebec that is a legal matter, not a preference. Translations live in
`src/assets/i18n/{fr,en,es}.json` (registered as an assets folder in `angular.json`; the project also
serves `public/`).

- **Never hard-code a user-visible string.** Templates wrap in `*transloco="let t"` and call `t('key')`.
  Where `t` collides with a loop variable, the alias is `tr`.
- **Store keys in signals, never translated text.** A translated string put in a signal freezes in the
  language it was built in and won't follow a language change. The convention is `errorKey` (a key) plus
  `errorText` (a raw Supabase message with no key of its own, shown as-is). Same for
  `geoMsg` / rejected photos: `{ key, params }`.
- Labels that live in TypeScript are keys too: `PROPERTY_TYPES`/`CA_PROVINCES` carry `labelKey`
  ([constants.ts](src/app/core/config/constants.ts)), plus the `propertyTypeKey()` and `scanStatusKey()`
  helpers. `computed()` in a component returns the **key**; the template translates it.
- Language resolution order ([language.service.ts](src/app/core/i18n/language.service.ts)): `localStorage`
  → browser language if `en`/`es` → `fr`. The profile's `profiles.language` is applied later, on login, by
  `AuthService.loadProfile()` — the profile isn't known before then. `LanguageService` must not inject
  `AuthService` (circular); it reads the user from the Supabase session to persist.
- **Money and dates follow the active language.** `activeLocale` in [format.ts](src/app/core/util/format.ts)
  is a *signal* on purpose: `computed()`s calling `formatCAD()`/`formatDate()` recompute on a language
  change, so card prices and map pins re-format without a reload. Currency is always CAD; the locale
  (`fr-CA`/`en-CA`/`es-CA`) is what changes.
- Missing keys fall back to French rather than rendering the raw key (`useFallbackTranslation`), so a
  missing translation is easy to miss — after adding keys, add them to **all three** files.

**Adding a key:** pick a semantic path (`property.form.postalCode`, never a number or the Spanish text),
add it to `fr.json`, `en.json` and `es.json`, and use `t('…')` in the template. To verify nothing is
missing, extract every `t('…')` literal from `src/app` and check it resolves in all three JSON files.

## Quebec market

- Prices in **CAD**, Canadian formatting (`1 650 $`) — use `formatCAD()` from `core/util/format.ts`.
- Reference cities: **Montréal**, **Laval**. Default city `Montréal`, default province `QC`.
- Canadian postal codes (`H2J 2J5`). All 13 provinces/territories are in `core/config/constants.ts`.

## Conventions

- **Standalone components only.** Templates and styles are written inline in the `@Component` decorator. Use Angular control-flow syntax (`@if`, `@for`, `@switch`), not `*ngIf`/`*ngFor`.
- **Signals over RxJS for component/service state.** Use `inject()`, not constructor DI. Use `input()`/`output()`, not the `@Input()`/`@Output()` decorators.
- Reactive forms. For `disabled` controls, read with `getRawValue()` — `.value` omits them.
- **Never write a backtick inside an inline `template`/`styles` string**, not even in an HTML or CSS
  comment. It closes the template literal and the compiler reports a nonsensical error somewhere else
  (`TS2304: Cannot find name 'styles'`). Write `role=status`, not the code-quoted form.
- A `<button>` may only contain phrasing content — no `<div>`/`<p>` inside a disclosure toggle.
- **The UI is trilingual (see i18n below); the code is Spanish.** Identifiers, comments, route paths (`/completar-perfil`, `/escaner`) and DB enum values (`cliente`, `disponible`) stay in Spanish. Match the surrounding language when editing a file — but never hard-code a user-visible string.
- The app was built in numbered phases ("Fase 1…8"); some comments still reference them.

## Supabase

Project ref `tynndbmnxeuhqasyppnq`. URL and anon key are committed in [environment.ts](src/environments/environment.ts) / [environment.development.ts](src/environments/environment.development.ts) (the anon key is public by design; rely on Row Level Security for authorization). When changing tables, update both the DB and `database.types.ts`.

Tables: `profiles`, `properties`, `property_media`, `property_dimensions`, `scan_requests`, `expediente_counters`.
Storage buckets: `property-photos`, `property-videos`, `floor-plans`.

## Roadmap

The three features that were specced in `prompts-claude-code.md` are all shipped (that file was deleted
from the working tree; recover it with `git show HEAD:prompts-claude-code.md` if you need the original
briefs):

1. ~~**Photo upload**~~ — [photo-picker.component.ts](src/app/features/properties/shared/photo-picker.component.ts).
2. ~~**i18n**~~ — Transloco, trilingual FR/EN/ES (see the i18n section above).
3. ~~**Editing properties**~~ — see below.

**Editing** reuses the *same* [property-form.component.ts](src/app/features/properties/property-form/property-form.component.ts)
rather than duplicating it: route `/propiedad/:id/editar` binds `id` (via `withComponentInputBinding`), and
`isEdit()` is simply `!!id()`. In edit mode the form preloads the property, shows the `expediente` read-only
(the DB trigger owns it), exposes `status` so an owner can pull a listing off the market, hides the scan
request (that lives in the scanner panel afterwards), and submits `update()` instead of `create()`.

`canEditProperty()` in [property.service.ts](src/app/features/properties/property.service.ts) is a **mirror of
the `properties_update` RLS policy, used only to show or hide the Edit button** — the database is what
actually authorizes. Verified against the live DB: the owner's update touches 1 row; a non-owner
non-admin's update touches 0.

### GUI redesign — shipped in four phases

The "Teal Trust Marketplace" system above is the result; it replaced a UI that had drifted into ad-hoc
boxes and duplicated styles. All four phases are done:

1. **Foundations + P0** — token layer rewritten in `styles.css`, shared primitives extracted, dark mode,
   44px touch targets, the 3D-tour signal on the property card.
2. **Landing** — hero, "what a listing includes" block, primitives adopted.
3. **Detail + form** — per-field error text with `aria-describedby`, persistent live regions,
   sticky action bar, `.block` turned into a card.
4. **Scanner + admin + motion** — the scanner accordion became a real keyboard disclosure
   (`<h2><button aria-expanded aria-controls>`), per-cell labels on the dimensions grid (the desktop
   header row is hidden below 720px, so the cells need their own `<label for>`), the trust badge on the
   dimensions block itself, acknowledgments for admin's instant saves, `aria-label`s on repeated
   controls, `.scroller` on the tables, the full tabs pattern, and `core/util/motion.ts`.

The scanner's dimensions block is where the differentiator is *produced*, so it is marked with
`.badge--trust` and states the rule in words: the total area is the sum of the rooms, never typed.
