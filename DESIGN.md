# Home page design

The home page (`src/pages/index.astro`, styles in `src/styles/home.css`) is a product landing page in the style of a
SaaS site. Everything on it comes from the pack, so every exam gets the same structure with its own words and colors.

## Direction: "calm exam room"

- **Product first.** The hero shows the product: a framed preview of the real practice screen, drawn from one real
  question in the bank (`site.showcase`). No stock photos, no illustrations of people.
- **Facts, not hype.** The proof is counts the build works out from the pack: questions, full practice tests, sections
  and lessons. There are no testimonials, user counts, ratings or logos unless they are real and sourced.
- **One action.** One primary button (`site.ctaLabel`), repeated at the end. A quiet text link for students who already
  have a login.
- **Quiet color.** The pack's primary color carries headings and the final band; the accent marks one thing at a time
  (the eyebrow dot, the selected choice, the step numbers). Large areas stay on the pack's background color.
- **Type.** The pack's heading font, large and tight (clamp up to ~4.4rem) for the h1; the body font at 1.05rem/1.6.
- **Shape.** Rounded cards (22px), soft long shadows tinted with the primary color, 1px lines. The preview sits in a
  window frame with a soft glow behind it.

## Sections, in order

| # | Section | From the pack | Shown when |
|---|---|---|---|
| 1 | Hero: eyebrow, h1, lede, one button, a note, 3 short facts; the product preview | `site.heroTitle`, `heroText`, `ctaLabel`, `showcase`, counts | always (preview falls back to section chips) |
| 2 | Numbers band: questions, full tests, sections, lessons | counts, `fullTest.forms`, curriculum | always |
| 3 | How it works: 2–4 numbered steps | `site.steps` | steps given |
| 4 | Features grid with icons | `site.features` (`icon` optional) | features given |
| 5 | What's inside: one card per section, questions and minutes, link to its guide | `sections[].page`, `fullTest` | always |
| 6 | Test dates | `testDates` | dates ahead |
| 7 | Guides grid | `pages/*.md` with `home:` | guide pages listed |
| 8 | Plans | (none yet: the engine has no plans config) | never, for now |
| 9 | FAQ, two columns on desktop | `site.faq` | FAQ given |
| 10 | Final call to action band and disclaimer | `tagline`, `ctaLabel`, `site.disclaimer` | always |

## Responsive rules

- One column below 900px: the preview moves under the hero copy and keeps its full width.
- The numbers band is 2×2 on phones, 4 across from 700px.
- Grids use `auto-fit, minmax(min(260px, 100%), 1fr)` so nothing scrolls sideways at 360px.
- Tap targets at least 44px; the CTA button 56px tall.

## SEO and honesty rules the layout keeps

- One h1 (the root node's wording from `site.heroTitle`); the `<title>` is `site.title`; canonical and JSON-LD come
  from SeoHead as on every page, with the FAQPage data when the pack has a FAQ.
- The guide links stay on the page (the home page is the most-linked page and links to every launch guide).
- Scores are always called estimates; the disclaimer prints at the end of the page and in the footer.
