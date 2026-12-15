---
version: alpha
name: HIMS
description: A hospital workspace adapted from the supplied miro.com design. White work surfaces, canary yellow identity, black pill actions and pastel status labels keep patient details and next steps easy to find.

colors:
  primary: "#1c1c1e"
  on-primary: "#ffffff"
  brand-yellow: "#ffd02f"
  brand-yellow-deep: "#fcb900"
  yellow-light: "#fff4c4"
  yellow-dark: "#746019"
  brand-blue: "#4262ff"
  blue-450: "#5b76fe"
  blue-pressed: "#2a41b6"
  brand-coral: "#ff9999"
  coral-light: "#ffc6c6"
  coral-dark: "#600000"
  brand-rose: "#ffd8f4"
  rose-light: "#fde0f0"
  brand-pink: "#fde0f0"
  brand-teal: "#0fbcb0"
  teal-light: "#c3faf5"
  moss-dark: "#187574"
  brand-orange-light: "#ffe6cd"
  brand-red: "#fbd4d4"
  brand-red-dark: "#e3c5c5"
  success-accent: "#00b473"
  canvas: "#ffffff"
  surface: "#f7f8fa"
  surface-soft: "#fafbfc"
  surface-yellow: "#fff8e0"
  surface-pricing-featured: "#f5f3ff"
  hairline: "#e0e2e8"
  hairline-soft: "#eef0f3"
  hairline-strong: "#c7cad5"
  ink-deep: "#050038"
  ink: "#1c1c1e"
  charcoal: "#2c2c34"
  slate: "#555a6a"
  steel: "#6b6f7e"
  stone: "#8e91a0"
  muted: "#a5a8b5"
  on-dark: "#ffffff"
  on-dark-muted: "#a5a8b5"
  footer-bg: "#1c1c1e"

typography:
  hero-display:
    fontFamily: Roobert PRO
    fontSize: 80px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -2px
  display-lg:
    fontFamily: Roobert PRO
    fontSize: 60px
    fontWeight: 500
    lineHeight: 1.10
    letterSpacing: -1.5px
  heading-1:
    fontFamily: Roobert PRO
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -1px
  heading-2:
    fontFamily: Roobert PRO
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.20
    letterSpacing: -0.5px
  heading-3:
    fontFamily: Roobert PRO
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.25
  heading-4:
    fontFamily: Roobert PRO
    fontSize: 22px
    fontWeight: 500
    lineHeight: 1.30
  heading-5:
    fontFamily: Roobert PRO
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.40
  subtitle:
    fontFamily: Roobert PRO
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.50
  body-md:
    fontFamily: Roobert PRO
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.50
  body-md-medium:
    fontFamily: Roobert PRO
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.50
  body-sm:
    fontFamily: Roobert PRO
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.50
  body-sm-medium:
    fontFamily: Roobert PRO
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.50
  caption:
    fontFamily: Roobert PRO
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.40
  caption-bold:
    fontFamily: Roobert PRO
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.40
  micro:
    fontFamily: Roobert PRO
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.40
  micro-uppercase:
    fontFamily: Roobert PRO
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.40
    letterSpacing: 0.5px
  button-md:
    fontFamily: Roobert PRO
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.30
  stat-display:
    fontFamily: Roobert PRO
    fontSize: 64px
    fontWeight: 500
    lineHeight: 1.10
    letterSpacing: -1.5px

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  xxl: 20px
  xxxl: 28px
  feature: 32px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  xxxl: 40px
  section-sm: 48px
  section: 64px
  section-lg: 96px
  hero: 120px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: "12px 24px"
  button-primary-pressed:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: "12px 24px"
  button-primary-disabled:
    backgroundColor: "{colors.hairline}"
    textColor: "{colors.slate}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: "12px 24px"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: "12px 24px"
  button-ghost:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  button-link:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.brand-blue}"
    typography: "{typography.body-sm-medium}"
    padding: "0px"
  button-icon-circular:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: "36px"
  card-base:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "{spacing.xl}"
  card-feature:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xxl}"
  card-feature-yellow:
    backgroundColor: "{colors.yellow-light}"
    textColor: "{colors.primary}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xxl}"
  card-feature-coral:
    backgroundColor: "{colors.coral-light}"
    textColor: "{colors.primary}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xxl}"
  card-feature-teal:
    backgroundColor: "{colors.teal-light}"
    textColor: "{colors.primary}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xxl}"
  card-feature-rose:
    backgroundColor: "{colors.rose-light}"
    textColor: "{colors.primary}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xxl}"
  card-stat:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.heading-2}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg}"
  text-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm} {spacing.md}"
    height: "44px"
  text-input-focused:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm} {spacing.md}"
    height: "44px"
  text-input-invalid:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm} {spacing.md}"
    height: "44px"
  search-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.steel}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "{spacing.xs} {spacing.md}"
    height: "40px"
  filter-dropdown:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs} {spacing.md}"
    height: "40px"
  pill-tab:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.steel}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs} {spacing.md}"
  pill-tab-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs} {spacing.md}"
  badge-demo:
    backgroundColor: "{colors.brand-yellow}"
    textColor: "{colors.primary}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-pending:
    backgroundColor: "{colors.surface-yellow}"
    textColor: "{colors.yellow-dark}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-active:
    backgroundColor: "{colors.surface-pricing-featured}"
    textColor: "{colors.blue-pressed}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-blocked:
    backgroundColor: "{colors.coral-light}"
    textColor: "{colors.coral-dark}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-success:
    backgroundColor: "{colors.teal-light}"
    textColor: "{colors.moss-dark}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-neutral:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.slate}"
    typography: "{typography.caption-bold}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  comparison-table:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
  comparison-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    padding: "{spacing.md} {spacing.lg}"
  patient-header:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.heading-4}"
    rounded: "{rounded.xl}"
    padding: "{spacing.xl}"
  bed-tile:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  bed-tile-selected:
    backgroundColor: "{colors.surface-pricing-featured}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  bill-summary:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md-medium}"
    rounded: "{rounded.xl}"
    padding: "{spacing.xl}"
  alert-blocked:
    backgroundColor: "{colors.brand-red}"
    textColor: "{colors.coral-dark}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  confirmation-dialog:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.xxl}"
    padding: "{spacing.xl}"
---
<!-- MIT licensed. Copyright and license: https://opendesignmd.com/licenses/ -->

# HIMS design system

## Overview

Use the supplied Open Design MD reference for miro.com as the visual foundation. Give HIMS its own identity with a black H monogram on a small canary yellow square and a plain HIMS wordmark. Use the sample data label **Demo only** beside the name. A staff member should always be able to identify the patient, the current state and the next permitted action.

Keep the white canvas, pastel panels, geometric type and black pill controls. In place of marketing sections, show live schedules, ward occupancy and itemised bills. Keep language direct. Use “Book appointment”, “Record payment” and “Complete discharge”. Avoid decorative photography, promotional banners and marketing copy.

## Colors

Use `{colors.canvas}` for the page and `{colors.surface}` for search, table headers and recessed areas. Use `{colors.ink}` for content, `{colors.slate}` for metadata and `{colors.steel}` for helper text on white. Reserve saturated yellow for the identity and demo label. Use `{colors.brand-blue}` for focus rings and underlined links on white.

Pair every status with visible text. Use a check, clock, lock or alert icon only as a second cue. The examples below use small text with at least 4.5 to 1 contrast.

| Component | Text on fill | Ratio | Examples |
| --- | --- | ---: | --- |
| `badge-neutral` | Slate on surface | 6.46 | Booked, Cancelled, Discharged |
| `badge-active` | Blue pressed on lavender | 7.57 | Confirmed, Checked-in, Admitted, Occupied |
| `badge-pending` | Yellow dark on surface yellow | 5.76 | Cleaning, Partially paid, Discharge pending |
| `badge-blocked` | Coral dark on coral light | 9.45 | Maintenance, Unpaid, Discharge blocked |
| `badge-success` | Moss dark on teal light | 4.77 | Available, Completed, Paid |

The complete reference palette stays in the front matter. Keep the unused marketing colors in reserve. The original green success accent works as decoration alongside a label. White text on that green has only 2.70 to 1 contrast.

## Typography

Use `"Roobert PRO", "Noto Sans", -apple-system, BlinkMacSystemFont, sans-serif`. Use the fallback stack when Roobert PRO is unavailable. No font binaries are included. Use weights 400, 500 and 600.

| Purpose | Token | Size |
| --- | --- | --- |
| Sign-in heading, dashboard values | heading-2 | 36px |
| Workspace page title, mobile dashboard values | heading-3 | 28px |
| Patient name, dialog title | heading-4 | 22px |
| Section title | heading-5 | 18px |
| Input and clinical narrative | body-md | 16px |
| Queue cell, action | body-sm, button-md | 14px |
| Supporting text, status | caption, caption-bold | 13px |

Use tabular numerals on times, quantities and rupee amounts. Right-align monetary columns. Allow names and clinical text to wrap. Show the full UHID, admission number and balance at every width. Reserve display sizes above 48px for presentation material.

## Layout and responsive behavior

Use a 4px base with 8px increments. Center the workspace at a maximum content width of 1280px. A 64px white header holds the identity, navigation and a role-labelled account menu with logout. Indicate the current page with a black pill and `aria-current`. Keep the document title and main action together below the header.

| Viewport | Layout |
| --- | --- |
| 1280px and up | 32px gutters, five summary cards, wide queue beside a narrower bed summary |
| 1024–1279px | 24px gutters, full navigation, wrap summary cards, queue spans the page |
| 768–1023px | 24px gutters, menu drawer, two-column summaries and paired form fields |
| 480–767px | 16px gutters, two compact cards per row, single-column forms and stacked records |
| Below 480px | 16px gutters, single column, full-width main action, full-screen dialogs |

Use 24px within cards and 16px on phones. Separate related fields by 16px and sections by 32px. Allow pill tabs to scroll within their own container. For narrow tables use labelled records with patient name, UHID, status and action first. Keep paired amounts visible together. Never allow the whole page to scroll sideways.

## Components

- **Primary actions** use the black pill and white label. Give one action per task visual priority. Use charcoal on press, an outlined pill for secondary actions and ghost controls for utilities. Disabled actions use slate text and a nearby explanation.
- **Inputs** have a visible label, 44px minimum height, 8px corners and a 1px steel outline. Show a 2px blue focus outline with 2px offset. Use a coral-dark outline and inline error message for invalid fields. Keep entered values on error.
- **Search and filters** combine a search icon, visible label, clear control and status dropdown. Preserve filters on return from a detail page. Announce the result count. Provide “Clear filters” when nothing matches.
- **Surfaces** stay flat. Use 1px hairline dividers, hairline-soft between table rows, hairline-strong on secondary buttons and a 1px brand-red-dark border on error panels. Use 16px corners on standard panels, 28px on pastel features and 12px on bed tiles.
- **Bed selector** groups radio controls by ward and room. Show bed number, type and status on every tile. Disable unavailable choices. Use a 2px blue border and checkmark for the selected available bed. Explain a conflicting allocation inline and refresh availability.
- **Confirmation dialog** names the action, patient and consequence. Include the amount and mode for payments or bed number and final balance for discharge. Focus the safe action first, trap focus, support Escape and restore focus on close. Use a shadow of `0 16px 48px -8px rgba(5, 0, 56, 0.12)`.
- **Feedback** shows a skeleton on first load and a pending label while saving. Prevent double submission. Announce success through a polite live region. Keep blocking errors inline with a recovery action. Use 150ms transitions and respect reduced motion.

## Patient journey

1. **Sign in and dashboard** — Use a compact white sign-in panel with the demo label. Show the staff role after login. Place patient count, appointments today, occupied and available beds, active admissions and outstanding dues above the daily queue. Link each permitted metric to its filtered list.
2. **Register or find** — Search by UHID, name or phone before creating a patient. Show the assigned UHID on success with “Book appointment”. Keep a patient header above Overview, Visits, Admissions, Billing and Discharges.
3. **Book and consult** — Show the department, doctor, date and available times in that order. Display the chosen slot in the confirmation. Open the consultation from the checked-in visit. Group symptoms, diagnosis, notes, advice and repeatable prescription rows. Offer “Admit patient” after completion to permitted staff.
4. **Admit and allocate** — Carry forward patient and doctor. Show the admission reason, timestamp and bed selector together. On success, show the assigned bed and link to the admission bill.
5. **Bill and collect** — Put quantity, unit rate and amount on each line. Keep subtotal, total, paid and outstanding together. Show payment history and maintain a visible link back to the admission.
6. **Discharge** — Show the discharge form beside the final bill. With dues, state the amount and offer “Record payment”. Keep the draft intact. At zero balance, enable final confirmation. Show the released bed and the discharge history link after success.

## Accessibility and review

Test at 360px, 768px, 1024px and 1440px, using keyboard navigation and 200% zoom. Give touch controls at least 44px on mobile. Use native headings, labels, fieldsets, table headers and meaningful icon names. Move focus to the first invalid field on submit. Keep the demo warning visible on all screens. Use fictional records in screenshots.

Map the tokens to Tailwind CSS variables and shadcn/ui variants. Run `npx @google/design.md lint design.md` after edits. Keep border and shadow specifications in prose because the alpha component schema omits those properties.
