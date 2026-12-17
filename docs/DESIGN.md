# Sweety · Design system and screen contracts

**V1 design authority · 17 Dec 2026.** Start every visual change here. [Product requirements](PRD.md) govern user outcomes and permissions. [LLD](LLD.md) governs data semantics. This document governs presentation, interaction and visual review. If a mockup conflicts with privacy, accessibility or correct calculations, follow those constraints and document the correction. Resolve other changes with the product owner before replacing the baseline.

## 1. Reference library

The linked PNGs travel with the repository. They are design targets, not working screenshots or a source of patient data. Use the exact screen and theme where available. For an unpictured variant reuse the same components, content order and semantic tokens. Do not create a separate design system for doctors.

| Journey | Reference | Decision |
|---|---|---|
| Sign in | [Desktop](references/03-Desktop-Sign-in.png) · [Mobile](references/03-Sign-in.png) | Concept 03 replaces both early authentication screens. Preserve the separate fields, chart signature, sample preview and secondary demo entry points. |
| Create account | [Desktop](references/03-Desktop-Register.png) · [Mobile](references/03-Register.png) | Use the sign-in shell. Keep four persistent labels and individual reveal controls. |
| Summary | [Desktop light](references/02-Desktop.png) · [Desktop dark](references/02-Desktop-Dark.png) | Concept 02 determines the left rail, asymmetrical columns and grouped list. |
| Summary | [Mobile light](references/02-iPhone.png) · [Mobile dark](references/02-iPhone-Dark.png) | The latest value and trend share a surface. Today is a list with a count. The bottom bar stays stable. |
| Journal | [Add reading](references/02-Add-Reading.png) · [History](references/02-History.png) | Numeric entry takes priority. Group history by date and paginate. |
| Reports | [Desktop reports](references/02-Reports.png) | Segmented periods, four statistics, trend, completion ring and recording calendar. |
| Consent | [Onboarding](references/02-Onboarding.png) · [Care Team](references/02-Care-Team.png) | Explain sharing before requesting a decision. Use initials in place of generated portraits. |
| Doctor | [Patient list](references/02-Doctor.png) | Search authorized patients and request access separately. |
| Account | [Settings](references/02-Settings.png) · [Notifications](references/02-Notifications.png) | Group by purpose or day. Keep the main navigation stable. |

**Retired directions.** The teal Android-like card grid, separate heavily outlined tiles for each reading, oversized progress widget in Summary, S-cutout logo and grouped placeholder-only authentication fields were superseded. The earlier center-tab Add concept is replaced by a floating action above the stable mobile bar. Keep circular completion in Reports. The desktop authentication serif is intentional in the latest reference and current implementation. Keep it out of journal data.

## 2. Brand and hierarchy

Sweety should feel familiar to an iPhone user reading a health summary. Lead with one value or decision per surface. Distinguish headings, values, context and actions with size and weight before adding color. The application should remain recognizable when the phone is in dark mode or the user enlarges text.

**Mark.** Use [Brand](../apps/web/src/visuals.tsx) with the [desktop](../apps/web/public/brand/desktop.svg) and [compact](../apps/web/public/brand/compact.svg) SVG artwork traced from the Concept 03 sign-in references. Both the coral drop and Sweety lettering are outlines. Keep their relative size and space fixed. At 900px and below use the compact version. The [favicon](../apps/web/public/brand/drop.svg) uses the compact drop. The SVGs contain their own theme tokens. Never typeset the name over the artwork or replace the droplet with a CSS shape.

**Signature.** A fine coral line with three hollow points beside the compact mobile wordmark echoes the seven-point chart in the desktop sample. It is decorative, noninteractive and hidden from assistive technology. Use the faint blush wash behind authentication only. Keep real charts labeled and visually distinguishable from sample artwork.

**Content priority.** On Summary, read in order of latest value, context, progress and remaining action. On Reports, present the period before statistics. On consent, doctor identity, duration and data scope precede approval. On a form, the user's entry and error outrank decorative elements.

## 3. Tokens and typography

[style.css](../apps/web/src/style.css) owns the initial Tailwind theme. All component styles consume semantic tokens or currentColor. Declare new colors in the theme with both modes together. Avoid literal component colors, arbitrary color utilities, inline chart palettes and one-off shadows. The table records existing token names. The CSS is the numeric source of truth.

| Existing token | Light intent | Dark intent | Permitted use |
|---|---|---|---|
| `canvas` | White | Graphite | Form surfaces and chart point centers |
| `ink` | Near black | Soft white | Primary copy, numbers and wordmark |
| `muted` | Slate | Light gray | Units, timestamps, labels and captions |
| `wash` | Blush | Deep rose charcoal | Authentication illustration backdrop |
| `edge` | Neutral gray | Muted slate | Input and demo tile edges, separators |
| `accent` | Deep coral | Light coral | Actions and emphasis where contrast passes |
| `highlight` | Bright coral | Luminous coral | Droplet, trend and focused control detail |

**Planned additions.** Introduce semantic page background, elevated surface, divider, focus, text-on-action, link, danger, disabled, positive access status, temporary status, chart grid and slot-series tokens before corresponding screens ship. Use cool near-white pages with white groups in light mode, near-black pages with graphite groups in dark mode. Secondary dashboard actions use an accessible blue. Reserve coral for the brand, primary actions and average trend. Derive a darker action variant or adjust foreground where current coral fails contrast. An existing token does not guarantee accessibility.

**Slot mapping for consistent implementation.** Use sunrise in amber for Morning (fasting), cup in blue for After breakfast, sun in gold for After lunch and crescent in violet for After dinner, following the mobile Summary. Some generated desktop icons swap blue and violet. Always pair slot labels with symbols. In multi-series charts use separate distinguishable markers or line styles, especially for the two warm colors. No hue indicates diagnosis or personalized glucose status.

| Role | Recommended starting scale | Treatment |
|---|---|---|
| Page heading | 32–38px mobile, 40–56px desktop | Inter, bold, tight tracking, allow wrapping |
| Section heading | 20–24px | Semibold or bold, left aligned |
| Main value | 48–64px mobile, 60–80px desktop | Tabular numerals, strong weight, unit smaller on the baseline |
| Field and body | 16–18px | Regular text, persistent semibold labels, comfortable line height |
| Supporting copy | 14–16px | Secondary contrast, readable at enlarged text sizes |
| Authentication display | Fluid to available column | DM Serif Display only for “Your day in readings.” and the sample number |

Use locally hosted Inter for UI text and DM Serif Display for the authentication preview. Use system fallbacks while loading or for unsupported characters. The SVG wordmark never uses a text font. Do not bundle proprietary system fonts. Compare actual text widths across platforms. Keep units attached to their numbers. Format as `126 mg/dL`, `132.4 mg/dL` for averages, `16 Dec 2026` for dates and localized time such as `2:15 PM`. Include the year on historical periods. Omit unknown measurement times. Use the stored ID format rather than the shorter illustrative ID.

## 4. Layout and component rules

These dimensions are proposed defaults for screens without implemented CSS. Use rem-based sizing and allow text enlargement. Begin with a 4px spacing scale, 8px label gaps, 12–16px related gaps, 20–24px mobile gutters and 24–32px between major sections. Prefer 20–24px surface corners, 12–16px input and button corners, fine inset row dividers and subtle depth only where an overlay or floating sample needs it. Avoid outlining a card inside another card.

| Context | Layout contract |
|---|---|
| Compact phone from 320px | One column. Allow vertical scroll. No horizontal document scrolling. Reflow long names, access controls, dates and keyboard-open forms. Keep the main action reachable. |
| Tablet and narrow desktop | Use available space for grouped sections. Collapse navigation before squeezing values. Preserve the date and filter controls when tables become lists. |
| Wide desktop | Collapsible left rail with wordmark, selected tint, icons, labels and profile. Summary uses a wider chart column and narrower activity column. Prevent stretching form fields across the page. |
| Authentication | Current split is 47.6% preview and remaining form area above 900px. At 900px and below remove the preview, use compact branding and cap the panel at 25rem or 88% width. Center both forms within their column. Use the same 25rem maximum on desktop, 2.875rem control and button height, 1rem input text and equal-width demo tiles. Check both 900px and 901px. |

**Patient navigation.** Desktop order is Summary, Readings, Reports, Care Team and Settings. The phone bar always reads Summary, History, Reports and Me. History and Readings open the same collection. Me exposes Care Team and settings. Notifications are reachable from the header. Keep selected states labeled. Do not replace Summary with a transient destination as shown in some PNGs.

**Doctor navigation.** My patients, Access requests and Settings are the base. Add Review queue only when functional. Keep notifications accessible. Remove patient-only entry controls at the page and row level. Use the same typography, charts, period selection and date language.

**Tooling.** Use React and Tailwind. An accessible headless component may supply dialog or menu behavior when approved. Style it to this reference. shadcn/ui and React Bits are optional candidates, not required dependencies. Record any new dependency and rationale before introducing it.

## 5. Screen contracts

### Sign in and registration

- Desktop left panel places the lockup above the two-line display headline and a floating white sample card. The background wave passes behind it. Preserve “Sample data.” beneath the chart. The illustrative reading never enters account state.
- Keep the form vertically balanced on the right. Sign-in starts with Welcome back and a short purpose line. Registration replaces that with Create account. Keep form geometry stable while switching. Mobile uses one brand row and concise supporting copy.
- Use individual rounded input boundaries, leading outline icons, permanent labels and a visible coral focus ring. Buttons for password visibility change accessible names and pressed state. Support email and password-manager autofill. Never prefill the example person's credentials.
- Registration order is full name, email, password and confirmation. Explain minimum length and byte limit clearly. Place actionable field errors beside fields, preserve safe input and focus the first issue. A duplicate email offers sign-in. A lost connection offers retry.
- Separate Patient demo and Doctor demo tiles from sign-in with a divider. Current buttons open explanatory dialogs. Do not present those dialogs as completed demos. Detailed sample data can be loaded or cleared only through Settings in an isolated context.

### Onboarding and Summary

Use three skippable steps with progress, minimal coral illustration and one primary action. Final step shows the patient ID and Copy with audible confirmation. Keep it findable later. A new patient sees a genuine empty Summary.

The primary surface gives the individual reading, unit, slot and available time. The [day chart](screenshots/Day-trend.png) labels each recorded value above its point. Use a Day and 7 days segmented control. In the [week chart](screenshots/Week-trend.png), separate each group of four positions with a vertical divider. Break the line at missing slots and date boundaries. Keep the slot label visible when the measurement is missing. Today lists all four slots with a completion count. Missing rows offer Add. A full day offers review or edit. Streak copy is factual and encouraging. Never count unfinished today as a failure. Preserve date selection when returning from edit.

### Add, edit and delete

Use a centered desktop dialog or mobile bottom sheet. Cancel and Save remain reachable above the keyboard. Focus the numeric input. Keep the device numeric keyboard for glucose. Use the shared [pickers](../apps/web/src/journal/Pickers.tsx) for dates, times, slots and trend series. Present the panel as a bottom sheet through 600px and a centered dialog on larger screens. Show the chosen option with a checkmark and a tinted row. Calendar weeks start on Monday. Disable future days and offer Today. The 24-hour time selector applies only on Set or Clear. Cancel and Escape dismiss the active picker without closing the editor.

Use a full-width disclosure for notes with an icon, chevron, privacy reminder and live character count. Preserve text while collapsed. Never draw an OS keyboard, status bar or home indicator into the web app. Place optional notes behind Add a note and explain doctor visibility before entry.

When all four slots exist, open the [full-day sheet](screenshots/Full-day.png) from Add reading. Keep the date, four slot labels, values, units and Edit actions visible together. Do not show a fifth input or Delete in this path. Confirm the date, slot and value before entering edit mode. Explain that authorized doctors will see the correction. Use the literal text (edited) beside changed readings so the meaning survives printing and does not depend on color.

For today’s measurements, disable future hours and future minutes within the current hour. Skip disabled choices during keyboard navigation. Use a filled primary button at least 44px high with a rounded shape and a Set HH:mm label. Clear stays secondary. Leave the reminder clock unrestricted.

For occupied slots offer Edit. Prevent repeated saves while awaiting confirmation. For deletion show the entry date, slot, value, impact on the note and explicit Delete and Cancel actions. Default focus to the safer action. Restore focus to the initiating control or nearest remaining row. Do not remove a record on a failed request.

### History and reports

History uses date groups, daily slot order, optional time, unit, note indicator and an accessible row menu. Avoid repeating the date in every compact row. A missing time stays blank or gets a labeled dash. Expose filter clearing and pagination. Preserve filter state when returning from a detail.

Reports order is date selector, period control, explicit range, four statistics, trend, consistency, calendar and slot means. Daily reports expose individual readings. On phones stack the graph and calendar below a compact two-by-two statistics group. A selected day has an outline, today has a text equivalent, future days are disabled and an unrecorded day differs from a date outside the selected range.

Average and By time slot controls must work with keyboard, mouse and touch. Provide series labels, units, date-aware tooltips and a data table. Never connect across gaps. The heatmap needs a visible 0–4 legend. Give the progress ring an equivalent count and percentage. Show neutral comparison text. The educational guide and its [patient-facing note](PRD.md#edu-01--educational-reference) stay together.

In print, hide navigation and controls, use light surfaces, repeat table headings, keep values with units and avoid splitting an entry from its note. Include identity, period and page context. Verify A4 output with multiple pages before offering export.

### Care Team and doctor workspace

A pending request names the doctor, states “24 hours from approval” or “Until you revoke access”, lists historical readings, reports and notes, and explicitly excludes editing. Provide distinct Decline and Approve actions. Display connected relationships separately with text for primary and remaining access. Use initials, never generated photo portraits. Confirm changing primary or revoking. Say that prior records remain available to the patient.

Doctors see permitted people only. Separate search within connected patients from Request access by exact ID. Show remaining time for temporary access. If access ends while a report is open, remove its contents and offer return to My patients. Never leave an expired report visible beneath a dismissible warning. A review request is a request for attention, not proof of care.

### Settings and inbox

Group identity, appearance, daily reminder time, timezone, account actions and demo controls. Persist manual light/dark preference over system choice and avoid an incorrect-theme flash. System mode follows changes. Offer the sun or moon shortcut on authentication screens and in the journal header. Me → Appearance has System, Light and Dark. Store the choice locally for this browser and apply it before first paint. System follows the operating system until a manual choice overrides it. Disabling reminders disables time editing with explanation. Confirm clearing fixtures and identify the affected demo context.

Group inbox rows by date with a readable unread state, time, action and destination. Include Mark all as read and individual controls. Clicking a consent notification opens the request for review. A previously handled request shows the resulting state.

## 6. Required states and feedback

Every route, card, list and modal must specify initial, empty, loading, loaded, pending, failure and recovery behavior applicable to it. Reuse geometry during loading. Separately loaded sections should fail independently.

| Surface | Loading or pending | Empty or unavailable | Failure and recovery |
|---|---|---|---|
| Session and forms | Form-shaped skeleton on restoration, announce saving and disable duplicate submits | Empty labeled controls, no account assumptions | Inline error and retry, never lose a draft unnecessarily |
| Summary and streak | Skeleton value, trend and rows | “No readings yet” and Add first reading, no artificial zero | Keep date and offer section retry |
| Add or edit | Hold geometry while checking occupancy | No free slot offers today's readings | Identify slot/date conflict, keep input and offer edit |
| History | Row skeletons, stable filters | First-entry action or Clear filters | Retry current page, retain filters |
| Reports and chart | Statistic and graph placeholders | No data for period, change date. Doctor never sees Add. | Retry period, label unavailable comparisons independently |
| Consent and patients | Action pending per relationship | Explain how to share ID or request access | Refresh stale status, remove denied private data |
| Inbox and settings | Row skeletons and pending toggles | “You're all caught up” or disabled preference | Revert failed optimistic change and toast Retry |
| Confirmation and export | Single pending action | Item already removed or no printable readings | Close safely, refresh source or retry without repeating an irreversible action |

Use optimistic updates for reversible preferences and read markers. On failure restore previous state and immediately announce a recovery action. Wait for server confirmation before granting access, promising a saved reading or reporting deletion. Use polite status announcements for successful changes. Avoid repeating the same message through multiple live regions.

## 7. Accessibility and visual review

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Check normal text at 4.5:1, large text and required control boundaries at 3:1. Aim for 44 × 44 CSS pixel tap targets. Use visible keyboard focus, associated labels, semantic headings, current navigation state, modal focus containment and Escape where safe. Do not encode status solely in color. Support text zoom, forced colors and reduced motion. Keep motion short and functional. No required information may depend on animation.

### Before accepting a screen

1. Identify the PRD requirement and reference PNG in the PR. Capture the running browser at the same viewport, theme, data state and focus where possible. Use synthetic data only.
2. Compare drop silhouette, wordmark, headline wrapping, spacing, contrast, field icons, primary action, chart geometry, alignment and density. Check the empty form as well as the focused, filled state. Document differences, including unavailable platform fonts.
3. Test 320px, 390px, tablet, the authentication breakpoint, 1366 × 768 and a wider desktop. Verify light, dark, reduced motion, long names, keyboard-only flow, mobile keyboard, 200% zoom and no horizontal page overflow.
4. Exercise loading, empty, validation, denied, disconnected, retry and success states. Verify logout and account switching clear private content. Confirm controls work rather than only resembling the PNG.
5. Include browser screenshots and results with the change. Keep generated references separate from release evidence. For a deliberate redesign, record the decision and update this file and affected references in the same PR.

### Loading and recovery

Show a named status while the first request is pending. Keep the previous same-view content visible during a refresh. Replace it with an actionable error when the request fails. A successfully loaded list with zero entries uses the feature’s empty message. Honor reduced motion for loading placeholders.

Reading errors stay inside the dialog with the entered values intact. Focus invalid input, disable edits during submission and distinguish saving from deleting. The [missing page](screenshots/Not-found.png) uses the compact brand, a plain-language heading and one route home. It must work without a session or API connection. Use the same layout for startup retries and unexpected rendering failures.

### Keyboard navigation and contrast

Use Tab to reach the calendar’s current day, then Left and Right for adjacent dates or Up and Down for weeks in the displayed month. Use the previous and next month buttons to change months. The clock exposes one Tab stop per column. Up and Down select the adjacent value and wrap at each end. Escape dismisses the inner picker without saving the reading. Use the primary coral token for focus outlines. Keep normal text legible in both themes using the [WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
