// Design principles distilled from the project's bundled design skills:
// frontend-design, frontend-design-direction, ui-ux-pro-max, design-taste-frontend,
// impeccable, emil-design-eng, frontend-ui-engineering, reference-design-contract,
// design-review, shadcn. Kept compact so it can ride along with every request.

export const DESIGN_SKILL_RULES = `Design quality bar (apply to every plan):
- Build the actual product surface, not a poster of it. A page request must produce a usable screen with navigation, real content, and realistic data. Never present a phone mockup floating on a decorative background as an app page.
- Ground the design in the subject: the industry, audience, and the job the screen does decide density, tone, and layout. A banking app is dense and quiet; a travel app is image-led; a music app is cover-art-led.
- Typography carries personality. Pick one or two clearly distinct families by role (display vs text) and a deliberate scale with strong display/body contrast. Keep body line length under 80 characters and line-height comfortable. Avoid the generated-page tells: one accented word in a headline, all-caps eyebrow labels above every section, and decorative numbered markers unless the content is truly sequential.
- Spend boldness in one place. One memorable element per screen; everything around it quiet. Do not stack gradients, oversized cards, glows, glass panels, and shadows all at once.
- Color is a system, not a mood. Use role-based colors (background, surface, primary, on-primary, muted, border) with readable contrast. Avoid the AI defaults: purple/indigo everything, rainbow gradients as decoration, and a single hue family across the whole UI.
- Spacing follows one scale (4/8px rhythm). Use the same radius language for the same component class instead of rounding everything. Density should fit repeated daily use; marketing pages can breathe more.
- Real content only. Write specific product copy, names, amounts, dates, statuses, and section titles. No lorem ipsum, no "Your title here", no repeated placeholder rows. Every list or table item must differ meaningfully.
- States and affordances belong in the design: primary vs secondary actions, selected tab, status pills, disabled-looking secondary controls, an empty or partial-data cue where it fits.
- Structure is information. Cards, dividers, labels, and borders must encode hierarchy, not decorate. Never put a card inside a card. Never use the same card treatment for every level of information.
- Icons for familiar tool actions; text only when the meaning is not universal. Keep icon metaphors consistent within a screen.
- Mobile screens: respect safe areas, keep one primary action per screen, bottom navigation for top-level destinations, 44px minimum touch targets, and content that survives 390px width. Desktop app screens: persistent sidebar for top-level navigation, a top bar for global search and account, and a content area with a clear page title and primary action.
- Motion is not visible in a static render; imply it with clear hierarchy and state, not decorative floating elements.

Page blueprint rules (layout app or webapp):
- app: 390x844. Status bar, header (app name or screen title + one account/search action), then 3-6 content sections, then a 4-5 item bottom tab bar. Sections should read like a real home, discover, library, wallet, workout, or inbox screen with a selected tab.
- webapp: 1440x900. Left sidebar with product name and 5-7 nav items (one active), top bar with search and account, page title with subtitle and one primary action, then 3-5 content sections such as KPI stats, chart, table, activity list, or cards.
- Use 3-6 sections. Every section needs a title and 3-6 items with specific titles; add subtitle, meta, value, or tag where the section type supports it.
- Table sections include 3-6 column labels and 4-6 rows. Stats sections include 2-4 items with a label and value. List sections include leading/trailing meta. Cards sections include a short subtitle per card.
- Keep the same visual system across sections. Vary composition between sections instead of repeating one card grid.
- The blueprint is the source of truth for what is on the page; title, subtitle, cta, and meta still describe the overall screen.`
