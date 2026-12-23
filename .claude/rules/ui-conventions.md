---
paths:
  - "src/components/**"
  - "src/app/**/*.tsx"
  - "src/app/globals.css"
  - "tailwind.config.ts"
---

# UI conventions

## Design system

Character: a coach's logbook — calm, factual, numbers first. Signature element: the zone split bar (low / mid / high intensity). Replaced the legacy indigo-gradient look in Dec 2026; `docs/legacy-summerfit-handoff.md` is history for styling now, still the source for zone scoring.

- **Colours** (`tailwind.config.ts`; existing token names, remapped): one tinted dark ramp — `background` #0D1020, `card` #161A2E, `raised` #1E2340; text `foreground` / `muted` / `faint` (#E8EAF2 / #A3A8BF / #8A90A8, all ≥4.8:1 on every surface); `line` is the 8% white border pre-blended solid (keep it solid so `/60`-style modifiers work), `line-strong` for form-control outlines (≥3:1). **One accent**, `primary` #F0A35E, only for primary actions and the current user's row/line; text on it is `text-background`. `teal` #5EC4B6 means "in bonus range" (and positive state via `success`) and nothing else. Red (`error`) only for errors and destructive actions. Third-party brand colours (Strava orange, Google's button) follow their owners' rules. No gradients, glows or coloured shadows.
- **Type**: Inter via a runtime Google Fonts `<link>` (**not** `next/font`, which keeps builds offline-safe), weights 400–600 only — `font-semibold` is the heaviest. Sentence case. Tabular figures are on globally (`globals.css`).
- **Copy we write**: no emoji, no exclamation marks, no greeting headlines, no trailing period on short labels. User-entered text (challenge names, descriptions, activity names, variety labels) is shown exactly as typed.
- **Numbers**: one English format, from `src/lib/format.ts` — dates "23 Nov", ranges "1 Oct – 30 Nov", time "10 h 45 min" (never "645m", which reads as metres). Points keep `formatScore`'s format.
- **Zone rules are never hardcoded**: bonus band and multiplier always come from the challenge's `zoneConfig` (see "Never hardcode zone numbers" below).
- **Icons**: only `src/components/ui/icons.tsx` — hand-drawn line icons, 24-unit grid, stroke 1.5, shown at 16–18px. No icon library.
- **Spacing and shape**: 4px grid; card padding 16–20, page edge 20; radii — cards 16 (`rounded-2xl`), controls 10–12; touch targets ≥44px (every `Button` size is 44px tall).
- **Motion**: no looping or pulsing animation (skeletons are static), no `transition-all`; transition colour, opacity or transform only.
- **Exception**: the end-of-challenge recap (`ChallengeRecap`) is a celebration and may break these rules (colour accents, louder copy).

## Patterns to follow

- **Loading states are shape-matched skeletons**: the `Skeleton` primitive (`src/components/ui/skeleton.tsx`) plus a page-specific skeleton component next to each page's real components. Exception: `RequireAuth`'s own loading state is deliberately plain text — it runs before any page-specific data exists.
- **`RequireAuth`** (`src/components/auth/require-auth.tsx`) is the client page guard. It preserves the destination via `?next=` (sanitized by `safeNextPath`), so invite links survive login/registration.
- **Home answers "how am I doing"**: running challenges render as `ActiveChallengeCard` (place, score, gap via `standingLine`, log shortcut); upcoming and past ones stay plain `ChallengeCard` rows. Link to `/challenges/{id}#log` to open the log form directly (`useLogFormOpen`).
- **Every save gets an answer**: log forms call `onSaved(earned)`; the challenge page shows `ActivitySaved` (earned, place, gap, bonus hint). Bonus advice only via `bonusHint()` (`zone.ts`), which re-checks that the minutes it names really reach the range.
- **The invite landing (`/join/[token]`) is public on purpose**: people see the challenge before signing up. Joining itself still needs sign-in. `?next=` always goes through `safeNextPath`.
- **Links that look like buttons**: `<Link className={buttonVariants({ variant, size })}>` (`src/components/ui/button.tsx`). Never nest `<Button>` inside `<Link>`: invalid HTML and two tab stops.
- **Floating menus**: `AccountMenu` (`src/components/account-menu.tsx`) is hand-rolled — `useState` plus a document `pointerdown` / `Escape` listener for click-outside, absolutely positioned against a `relative` wrapper. Reuse this; don't add a library.
- **Full-screen dialogs**: `ChallengeRecap` (`src/components/challenges/challenge-recap.tsx`, the end-of-challenge story slides) is the hand-rolled modal: `role="dialog"` + `aria-modal`, focus moved in on open and restored on close, Tab trapped, Escape closes, body scroll locked. Copy it for the next dialog. Its numbers come from `buildChallengeRecap` (`src/lib/challenges/recap.ts`, tested); slide copy lives in the component.
- **Google profile photos** (`lh3.googleusercontent.com`) need `referrerPolicy="no-referrer"` on every `<img>`, or they silently 404 (hotlink protection).
- **Pages needing `generateMetadata` can't be `"use client"`.** Use the `/join/[token]` split: server `page.tsx` with `generateMetadata`, rendering a client child (`join-content.tsx`) for the interactive part.
- **Never hardcode zone numbers in copy.** Any text stating a bonus %, multiplier, or tier must read the challenge's actual `zoneConfig`. `leaderboard.tsx` once showed a literal `×1.15` / `80/20` after rules became editable.
- **Two-surface config editing**: `ZoneConfigEditor` and the variety kinds editor are shared form UIs used both in `ChallengeForm` at creation and in a creator-only collapse/expand manage card (`ZoneManageCard`, `VarietyManageCard`) on the challenge page (zone saves go through `updateZoneConfig()`). Follow this for any new editable challenge config.

## Navigation and layout

- Mobile primary nav is `BottomNav` (`src/components/bottom-nav.tsx`): fixed, `sm:hidden`, three tabs — Challenges / Activity / Profile — with active state via a `usePathname()` prefix match.
- `AppShell` (`src/components/app-shell.tsx`) shows `BottomNav` only when signed in (reserving bottom padding so the bar doesn't cover content) and `SiteFooter` only when signed out.
- The header's `AccountMenu` is desktop-only (`hidden sm:block` in `site-header.tsx`). On mobile the header is just the wordmark; **Sign out lives in `SignOutButton` on `/profile`**.
- `/activity` mirrors the nav tab via `useMyActivities` and `RecentActivityCard`. The `/challenges` hub keeps its 5-item recent-activity teaser with a "See all" link.
- "New challenge" is an icon-only `Button size="icon"`, not a fourth tab: nav tabs are places you return to; creating is a one-off action.
- **Legal links (`LegalLinks`: Impressum, Datenschutz) render in two places, never both at once**: `SiteFooter` while signed out, so they are reachable before registration (German law), and the bottom of `/profile` while signed in (two taps via the bottom nav). Seeing them on every page was noise. The former terms of service live in the Datenschutz page's "Nutzung der App" section (`/datenschutz#nutzung`); `/terms` redirects there (`next.config.mjs`; a page calling `permanentRedirect()` was prerendered into a 308 without a `Location` header).

## Accessibility baseline (no formal audit yet — do the basics now)

Native semantic elements over `div` + `onClick`, visible focus states, `aria-label` on icon-only controls (already the convention — see `AccountMenu` and the icon-only "New challenge" button), keyboard operability (Enter activates, Escape closes). Retrofitting later costs far more.
