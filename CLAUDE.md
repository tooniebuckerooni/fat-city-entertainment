# Fat City Entertainment — project notes for agents

Durable facts so nobody has to re-ask. Keep this current; **never put secrets
here** — the repo is served publicly by GitHub Pages.

## What this is / how it's hosted
- Static, **Weebly-exported** marketing site. **GitHub Pages** serves the
  `main` branch; custom domain **www.fatcityentertainment.com** via `CNAME`
  (+ `.nojekyll`).
- **Repo:** `tooniebuckerooni/fat-city-entertainment` (GitHub).
- **DNS is on Namecheap**, not Cloudflare. Cloudflare only runs the survey
  Worker (below). So Cloudflare's "custom domain for a Worker" button does NOT
  work for us without moving DNS to Cloudflare first.
- No server or database for the marketing site — it's just files.

## Branch / deploy workflow
- Feature branches come and go (check `git branch --show-current`) — don't
  hardcode a name here.
- Pages only serves `main`, so to preview live we **fast-forward merge the
  branch into `main`** (`git push origin <branch>:main`). The site owner has
  repeatedly been OK merging low-risk, additive work straight to main for
  preview — but confirm before merging anything that touches pricing, buy
  links, or removes/hides something already live.

## Writing style — no em-dashes in customer-facing copy
**Never use em-dashes (—, `&mdash;`) in anything a visitor reads** — product
copy, cross-sell/value-stack sentences, page prose, button labels, **and `alt`
text, which a screen reader speaks and Google indexes**. They read as
AI-generated, which people notice and dislike. Use a comma, colon, semicolon,
parentheses, or just a period instead. This was a real, repo-wide problem as of
7 Sept 2026 — dozens of `_tools/` scripts template em-dashes straight into
product pages (`add-cross-sell.js`, `add-price-ladder.js`, `check-value-stacks.js`,
`add-tracklists.js` were fixed then; others may still have them) — so **fix it at
the template in `_tools/`, then re-run with `--write`**, never by hand-editing
the generated page (the next `--write` run silently reverts a hand edit). Code
comments in `_tools/*.js` are fine — this is about what a customer reads, not
internal documentation, which uses em-dashes throughout on purpose.
**The 7 Sept sweep fixed four tool templates and nothing else.** A full sweep of
visible text on 17 Sept 2026 found **1,277 em-dashes across 243 live files**.
Cleared that day: `build-song-library.js`'s template (**13 strings, 51 pages, one
file** — by far the best leverage on the site, and the reason to look for the
generator before touching the pages), all five `_content/copy/*.html` partials,
both customer-facing strings in `add-price-ladder.js`, and the storefront's intro,
store note and banner `alt` text. **Still outstanding, each its own job:** ~117
blog posts (`publish-post.js` on a live post is destructive, so they need a
targeted idempotent tool, never a re-publish), ~40 hand-written top-level pages
(`goldclubplaylists.html` alone has 56, `printmusicbingocards.html` 22), and a few
**product titles** such as *"Music Bingo Starter Pack — Top 10 (Bronze)"*, which
propagate to every tile and breadcrumb and whose rename reaches LemonSqueezy, so
that is a pricing-adjacent decision rather than a copy fix. One deliberate
exception: `add-price-ladder.js:199` renders a bare `—` as the "no per-game
figure" cell for the Gold Club. That is a table null marker, not prose; it stays.

## Site-wide edits (nav, favicons, etc.)
- The nav is **duplicated on 484 live pages** (a desktop + a mobile copy each;
  verified 11 Sept 2026).
  **Never hand-edit nav across pages** — use/extend the idempotent Node scripts
  in `_tools/`: `build-store-menu.js` owns the menu (below).
- **Meta descriptions aim for 110 to 158 characters** (30 Dec 2026). Ahrefs flags
  about 100 and under as too short and over 160 as too long. Hand-written ones live
  in `_content/meta-descriptions.json` and `_tools/fill-short-descriptions.js` puts
  them on the page, and on og:/twitter: where those matched. It only fills a page
  still under 110, so a later hand edit survives. Run `add-jsonld.js --write` after
  any description change: the schema copies the text.
- `assets/css/site-extras.css` is linked on all pages — put global CSS there.
- **Long-form copy on a Weebly page** goes in `_content/copy/<name>.html` as plain
  semantic HTML, and `node _tools/add-page-copy.js --write` injects it before the
  footer inside `<!-- fce:copy -->` markers (styled by `.fce-copy`). Edit the
  partial and re-run to update.
  **The storefront's partial is collapsed into `<details>` accordions** (17 Sept
  2026, owner's call). It ran 741 words and about 3,445px, four phone screens of
  prose after the last product; collapsed it is **1,141px**, which took the whole
  storefront from 11.8 screens to 8.8. **Every word is still in the served HTML**
  and verified there by `curl | grep`, because this block is the storefront's whole
  organic-search surface: the height was the problem, not the content. Native
  `<details>`, no JavaScript. The `<h2>` stays **inside** each `<summary>` so the
  heading outline a crawler reads is unchanged, and the chevron is drawn in CSS
  rather than typed into the partial so it can never reach the indexed text. Note
  the FAQ section alone is 130 of the 741 words, so collapsing only the FAQ would
  have saved about 500px of 3,445; the mechanism had to go where the words were. Never type prose into the page itself — those
  pages are nested multicol `<table>` scaffolding with inline `<font>` tags, and
  hand-editing them is how a live layout gets broken.
- **The homepage and About page lead with the WHY** (`_tools/flip-to-why.js`,
  9 Oct 2026, owner's call after Simon Sinek's Golden Circle: *"We're
  Entertainers. We're ice-breakers. We bring people together in trying
  times."*). The hero headline/button are exact swaps (the one line is the
  `HEADLINE` constant), the homepage belief block is `_content/copy/why-home.html`
  between `<!-- fce:why -->` markers above the old copy (nothing below moved),
  and the About column is `_content/copy/why-about.html`. The original About
  column is saved in `_content/copy/about-original.html`; `--remove --write`
  restores both pages byte for byte (proved). Edit the partials, re-run; in the
  Monday loop. **The "Bruce, Venue Manager" quote was a placeholder and is gone**
  (owner, Why Workshop chunk 1, 9 Oct 2026: "Not real, take it down"). Four real
  quotes replace it from `_content/copy/why-reviews.html` between
  `<!-- fce:reviews -->` markers: three from the 2022 Google-reviews screenshot
  on `yycevents.html`, one from `faqs.html`. Word for word; a review cut off in
  the source ends in "...". **Never invent or polish a testimonial.** Google
  reviews cannot be fetched from the sandbox, so new ones come from the owner
  (two Google Business accounts). The owner is working through the rest (video, Host's Creed,
  Green Room post, Community Nights) in the **Why Workshop** artifact, chunk by
  chunk. The old homepage copy below the block still carries 13 visible
  em-dashes; it is the HOW/WHAT rewrite chunk, not a hand fix.
- **Homepage New Year's band** (30 Dec 2026): hand-placed between `<!-- fce:nye-home -->`
  markers in `index.html`, above `#wsite-content`, styles and script inline so removing
  it is one cut. It turns itself off: the New Year's part at midnight Toronto on 31 Dec
  (with `NYE_GIFT`), the sale part after 7 Jan (with `PARTY_BAR`). Preview with
  `?nye-home-preview=nye|sale|off`. Clicks report `home_nye_click` and
  `home_sale_click`. Images in `images/home-nye/`. Delete all of it after 8 Jan 2027.
- New content pages are cloned from a live page's shell (see
  `_tools/new-content-page.js` / `make-*-page.js`) so they inherit nav/footer.
- **Top menu (26 Dec 2026): `_tools/build-store-menu.js` owns ALL of it.** Edit
  `MENU` in that file, run `--write`; it replaces both copies whole on every page
  that carries the menu (524) and works out the current-page highlight itself.
  Order: **Music Bingo · Trivia · ★ Occasions · Bingo Tools · Host Help ·
  Contact**. The sixteen older single-item nav tools (`add-*-nav`, `rename-*-nav`,
  `*-bcg-nav-*`, `drop-blog-nav-dropdown`, `restyle-featured-nav`) are inert
  against the new markup and out of the Monday loop; don't extend or run them.
  Christmas and Halloween are permanent Occasions items now, **not** seasonal
  takedowns. "Any Night" is the storefront's only menu link. A "Book a live host"
  placeholder comment sits at the end of Host Help until questlinq.com is live.
  Our Games (`/partyentertainment.html`) and `/gameshowhosts.html` left the menu;
  both pages stay live. The BingoCardGenerator.online item stays
  `rel="nofollow"` (the sister site's Sept 2026 demotion); **editorial links to it
  in page copy stay followed on purpose**.
- **`/features.html` is the Occasions page** and the Green Room moved off it to
  **`/green-room.html`** (same day). `_tools/build-occasions-page.js` builds both
  from `_content/copy/occasions.html` and `green-room.html`, carrying the baked
  comments forward. The copy has no prices, so no re-run after repricing.
- **Promo discounts auto-apply at checkout**: while a promo is live,
  `promo-bar.js` exposes `window.FCE_PROMO` and `ls-buy.js` appends
  LemonSqueezy's `checkout[discount_code]` prefill param to every buy-button
  href. Self-expires with the promo's `END` date — to run a new sale, edit
  the constants in `promo-bar.js` only, and make sure the code exists in the
  LemonSqueezy dashboard (both sites share the one
  `bingocardgenerator.lemonsqueezy.com` store, so scope codes per-product
  there if a sale shouldn't hit the Generator subscriptions).
  **Presentation (changed Aug 28 2026): a one-time popup, not a persistent
  bar.** It shows once per browser on whichever page a visitor lands on
  first (`localStorage`-gated, `.fce-promo-modal*` in `site-extras.css`),
  not on every pageview — the old sitewide bar was `position: relative` but
  the mobile header nav is `position: fixed; top: 0` in the theme CSS, so the
  bar silently sat on top of and completely covered the mobile hamburger
  menu (verified: `elementFromPoint` at the hamburger's coordinates resolved
  to the bar's own close button) for as long as any promo was live — which
  is close to always, since they roll one into the next. `window.FCE_PROMO`
  is still set unconditionally regardless of whether the popup is ever shown
  or dismissed, so the checkout discount doesn't depend on it.
- **The buy button sits directly under the price, and a tool owns that**
  (`_tools/reorder-product-cta.js`, 16 Sept 2026, idempotent). Weebly's template
  put the CTA last inside `#wsite-com-product-info-inner`, below a median 373
  visible words and, on 53 pages, below the playlist callout too; `main_style.css`
  stops floating the image column at **767px**, so on a phone it sat about a full
  screen below the price (measured at 390x844: 1414-1508px down the document,
  now 530-841px). The tool moves the buy div, and the `.fce-value-math` "Quick
  math" block where there is one, to just after the price area. Boundaries by div
  depth, never a string match. `--remove --write` restores all 95 pages **byte for
  byte**, and apply/remove/apply is identical to apply.
  **It plants two marker slots, and that is the part to know about.** Two tools
  used to locate themselves *relative to the buy div* and would have dragged the
  old layout back on their next `--write`: `add-playlist-badge.js` inserted
  immediately above it (which after the move puts the callout back between price
  and button, the exact thing being fixed) and now fills
  `<!-- fce:playlist-slot -->`; `add-cross-sell.js` appends after it, but only for
  a page's FIRST block, and that anchor is now `<!-- fce:below-copy -->`.
  **Never plant an empty cross-sell marker pair** — `NO_BLOCK` (p189, p155) strips
  the pair outright, so an empty one reports "would remove the block" every Monday.
  Converting the badge to a slot also made it idempotent-reporting for the first
  time, so it could finally join the health-check loop.
- **The buy button's label is `_tools/set-cta-labels.js`** (16 Sept 2026).
  SEPT-10-PLAN Phase 5 measured 89 of 94 CTAs reading the generic "Buy &
  Download", against the three club pages which already said "Get All 50 Games"
  and so on. This spreads that pattern: a single reads "Download the Game" (or
  "the Show" for a pre-made trivia show), a pack "Get All 5 Games", a 2-pack
  "Get Both Games". The count comes from `store-facets.js`, never derived here,
  so there is one source and it is in the drift loop. Running the rule against
  the three clubs reproduces their existing labels **byte for byte**, which is
  what says the rule is right.
  **Two safety rules, both found by its own `--preview`.** A product the facets
  cannot speak for is **left alone, not reset to the default** — the first draft
  fell through to "Buy & Download" and would have overwritten *"Buy on Amazon"*
  on p18, *"Buy Lifetime Access"* on p65 and *"Book Now"* on p140 with something
  less true. And only a button still reading the generic default is rewritten, so
  a label a person chose survives the tool and survives `--remove`. Always
  `--preview` before `--write`: it is the most-read copy on the site.
- **The sticky phone buy bar lives in `assets/js/ls-buy.js`**, not its own asset:
  that file is already on exactly the 100 pages with a buy button, already runs at
  the right moment, and already owns the clone-a-button idiom. It **clones the real
  button at runtime** rather than adding a second `.ls-buy` to the markup, because
  `bake-buy-links.js` rewrites only the FIRST match it finds and two buttons in the
  source would quietly disagree the day a checkout URL changed. The clone drops its
  `id` and with it the theme's colour, exactly as the cloned KDP button did, so
  `.fce-buybar-btn` restates the paint on purpose. Bottom edge, `z-index: 11`,
  under the theme's fixed header at 12 — verified with `elementFromPoint` at 390px
  that the mobile hamburger is still hit, which is the check the retired promo bar
  never had. Prices are read off the page, never baked. **Its breakpoint is 767px,
  not the house 640px**, because 767 is where the theme stacks the columns; don't
  "tidy" it.
- **Store sort/filter** (`_tools/add-store-filters.js` + `assets/js/store-filters.js`
  + `_tools/build-store-facets.js`, 16 Sept 2026). Live on **`store/c11/` only**;
  the rest of the grids are listed commented in the tool, including
  **`store/c42/hardgames` and `store/c41/virtualevents`, which are in NEITHER
  `order-store-tiles.js` NOR `check-tile-structure.js`** and so get skipped by every
  hardcoded page list in this repo.
  **A filter is only honest on a page holding a COMPLETE set for that axis, and
  the storefront was not one** (owner spotted it live, 17 Sept 2026: *"if someone
  checks the toggle for 'Music Bingo' it shows 11. this might be confusing to users
  thinking that's all the # of mb games we have"*). `trivia-store.html` is a curated
  **19 of 81** products, complete for nothing, so every chip there counted the page
  while reading as a claim about the catalogue: *Music bingo (11)* against a store
  holding **53**. "Best selling" had the same defect, ranking 19 tiles under a
  catalogue-wide label. The chips and the sorts came off together, and the honest
  version of that information went onto the category tiles instead
  (`count-subcategory-tiles.js`, below), because **a chip narrows the page you are
  on, a tile leaves it** - so the number a tile carries is the number you get when
  you click it. The page is in `RETIRED` in the tool rather than deleted from
  `PAGES`: every run still strips the block from a retired page, so the storefront
  cannot drift back to a false count, and moving it back up restores it.
  **Which pages ARE complete, measured 17 Sept 2026:** c11 53/53 music bingo, c6
  18/18 trivia shows, c33 13/13 eras, c40 13/13 holidays, c34 21/21 packs. Those
  four beyond c11 would all carry honest chips, and **rolling them out is
  deliberately DEFERRED past Christmas** (owner's call: *"any adjustments are to be
  subtle through Christmas... if anything we should be widdling down to our best of
  the best userflow"*). It is expansion, not whittling. Revisit in January.
  **No "all products" page is needed** and the question was checked, not assumed:
  the categories already reach **80 of 81** products, the only orphan being p3, the
  T-shirt.
  **Two things found while measuring this, neither acted on.** `store/c1/triviastore/`
  duplicates the storefront, so every storefront tool has to list it twice (corrected
  4 Nov 2026: it is not byte-identical, and it has about 164 inbound links, nearly all
  from the store breadcrumb, so it is not an orphan); and `store/c42/hardgames` is **13 curated
  tiles against 37 products the `challenging` facet tags**, so the page and the facet
  now disagree about what "hard" means. That one is a curation call, not a tooling
  bug.
  **No tile markup is touched, and that is deliberate.** `add-store-tile.js:123` and
  `order-store-tiles.js:103` both match a tile with the `>` immediately after
  `data-id`, so an added attribute would make them match **zero** tiles — while
  `check-tile-structure.js:39`, which does not require that `>`, carried on
  reporting every tile well formed. An all-clear over two blinded write tools is
  the failure this repo keeps hitting, so the filters look a product up by the
  `data-id` already there. Sorting sets CSS `order` on the flex grid instead of
  moving nodes, so the curated per-page sequence stays the DOM order, stays the
  default ("Featured"), and the delegated `select_item` tracking keeps working.
  **"On sale" is read off the tile's own `sale-active` / `single-sale-price`
  classes**, never stored, so it cannot disagree with the checkout.
- **Product facets are two kinds, and the split is the point**
  (`_content/product-facets.json` -> `_tools/build-store-facets.js --write` ->
  `assets/js/store-facets.js`). DERIVED facets (category membership, playlist,
  song list, delivery, occasion, era) are recomputed every run and never stored.
  JUDGEMENT facets (`printable`, `challenging`, `family`, `games`) are hand-owned;
  the file holds only overrides and **a hand-set value always beats the seed, while
  a blank cell means "use the seed"**. `--sheet` writes
  `_tools/product-facets-sheet.csv` for the owner, `--from-sheet --write` merges it
  back — the same CSV round trip as `ls-link-sheet.js`.
  **`games` is read off each page's own words** (its cross-sell "5 games in this
  pack", its club button's "Get All 50 Games", its title's "5-Pack"), never a map,
  for the reason `add-price-ladder.js:74` gives about guessing at a component list.
  72 of 79 are seeded; the 7 blanks are correct as blanks (four Q&A question banks,
  a Zoom booking, the handbook, and p189 which is a mixed-format bundle).
  **A null facet never matches a filter.** A chip renders only when between 2 and
  80% of that page's tiles carry a value for it: below two it is not a filter, and
  above 80% it narrows nothing. The ceiling is the half that was missing at first,
  which is how "Playlist included" shipped matching 46 of 53 on c11.
  **Four chips are switched off in `hidden`, and none of their data was deleted**
  (owner's calls, 17 Sept 2026): `playlist` (46/53 on c11), `songlist` (43/53, and
  the owner found the name odd), `printable`, and `family`. **`family` is the one
  worth understanding.** The owner hand-tagged 67 of 79 products family friendly,
  which measured 49/53 (92%) on c11 and 15/19 (79%) on the storefront: the tagging
  answered the question, and the answer is that nearly everything here is family
  friendly, so the chip was never going to narrow anything. **The inverse was
  considered and rejected**: of the twelve untagged, p18 and the four Q&A question
  banks are not games at all, so blank there means *the question does not apply*,
  not "no", and flipping it would have labelled them from a blank. All 67 values
  stay in `_content/product-facets.json`, so turning the chip back on is one
  toggle. Switching a chip off is a data change, never a code edit — every chip
  stays DEFINED in `store-filters.js`.
  **`era` and `occasion` became chips 17 Sept 2026** ("Decades & eras", "Holiday &
  seasonal"). Both were derived from the start and simply never offered; they cost
  nobody a tagging pass and cannot drift from the catalogue. Measured that day:
  storefront 4/19 and 2/19, c11 12/53 and 4/53. Without them c11 rendered three
  chips, because "Music bingo" correctly hides itself at 53/53 on the music bingo
  category. Date-stamped measurements, not constants.
  **"Best selling" has no SALES data source** — LemonSqueezy checkout is
  off-domain, so no tag on this domain can see a purchase, and `bestsellers` is an
  owner-supplied ranked pid array. The sort is **not rendered at all** while it is
  empty. Never invent a ranking.
  **This used to say GA4 was on an account the owner could not see. That was
  wrong** (owner, 18 Sept 2026): the property is filed under Wordjab but they own
  it, and it is accessible. So a **`begin_checkout` ranking per product is now
  available to sanity-check this list against**, which it never was before. Treat
  that as a check, never as the source: a checkout started is not a sale, and
  substituting one for the other would be exactly the invented ranking this rule
  forbids. The owner's list stays the source until LemonSqueezy's own GA
  integration is wired up. It currently holds **31 products**, the owner's
  own knowledge of their store rather than anything GA4 or LemonSqueezy produced;
  a partial list is correct, because `store-filters.js` sorts everything unranked
  to `Infinity` and falls back to the curated per-page order. It covers 10 of the
  storefront's 19 tiles and 30 of c11's 53. **Every entry is music bingo and no
  trivia show is ranked at all; that is confirmed, not an oversight** (owner, 17
  Sept 2026: *"music bingo outsells trivia currently"*). So "Best selling" on the
  storefront deliberately pushes the trivia-show line, the Silver Club and the
  handbook to the back of the grid. Don't file it as a gap, and don't pad the list
  to balance the categories: that would be inventing a ranking. Note the per-game sort makes the deliberate
  Holidays inversion visible to shoppers; that is expected, and the figure already
  appears in cross-sell prose on 53 pages.
- **What sits ABOVE a listing grid is `_tools/tidy-listing-intro.js`** (17 Sept
  2026, idempotent, `--remove --write` restores byte for byte). Measured in
  Chromium at 390x844: the storefront made a shopper scroll **2.7 phone screens
  before the first product**, against 1.7 on c11 and c1 and 0.2 to 0.8 everywhere
  else. The tool cut that to **1.9 screens**, and c11 to **1.1**, and **removed no
  imagery at all** (owner's call: *"we're light on imagery already and should not
  cut them. Focus on reducing and relocating copy"*). What it does:
  the "Also from Fat City" banners **move below the grid with both pictures
  intact**; the credit-code line that was on the storefront **twice** loses the
  hand-placed copy and keeps `add-price-ladder.js`'s; the intro drops from 38
  words to 22; and c11's 69-word *"Make Sure To Print 'Landscape'"* block moves
  below the grid in sentence case, because printing instructions above 53 unchosen
  games are post-purchase content on a browse page.
  **Every change is an exact string swap with a recorded inverse**, and two traps
  are worth knowing. A pure deletion cannot be reversed that way: leaving `to` as
  `"\n"` made the reverse match **1,799 times**, so a dropped line leaves a marker
  comment instead. And an edit whose anchor SURVIVES it is not idempotent on its
  own: the banner paste anchors on the ladder marker, which is still there
  afterwards, so it carries a `sentinel` saying "already applied". Both were found
  by running the tool twice rather than assuming.
- **A subcategory tile carries its own live count**
  (`_tools/count-subcategory-tiles.js`, 17 Sept 2026, idempotent, `--remove --write`
  restores byte for byte). Renders *Music Bingo Card Downloads (53)*, *Pre-made
  Trivia Shows (18)*, *Music Bingo & Trivia Bundles (29)*, *Eras (13)*, *Holidays
  (13)* inside `<!-- fce:subcat-count -->` markers in the tile's own name span, on
  the three pages that carry subcategory tiles: the storefront, its `store/c1/` twin,
  and c11. This is what the storefront says INSTEAD of a chip, and it is the answer
  to the thing the chips got wrong: a shopper on a 19-tile page can now see that the
  music bingo category is 53 games.
  **Every count is DERIVED, never stored.** The tool resolves each tile's own `href`
  to a file on disk and counts the product tiles on it, so a figure cannot disagree
  with the catalogue and a product moving category updates the tile on the next run.
  Same discipline as the derived half of `product-facets.json`. It percent-decodes
  the href first, because the four store files with `,`/`&` in their names are kept
  encoded on purpose.
  **`MIN_COUNT = 2`, and it currently suppresses exactly one tile: Virtual Events
  (c41), which holds 1 product.** A tile reading *(1)* advertises thinness at the
  moment someone is choosing where to go, and a one-product category is a page you
  can just visit. The suppressed tile is **printed on every run** so the decision
  cannot rot unnoticed.
  It hits the two familiar traps on purpose: product tiles are **both**
  `wsite-com-category-product` and `-featured` and the class attribute carries a
  **trailing space**, and a tile's extent is found by **walking div depth**, never a
  string match.
  **In the Monday loop**, and the drift proof is worth repeating because the first
  attempt at it was wrong rather than the tool: pulling a tile off `store/c33/Eras.html`
  by string-replacing `wsite-com-category-product-featured` hit an
  `...-featured-image-height` div instead of a tile, the count stayed 13, and the
  matcher correctly stayed quiet. **Verify a simulated drift actually changed the
  thing you meant to change before concluding a check is blind.**
- **A subcategory tile's LABEL and its BREAKPOINT, both fixed 18 Sept 2026 after
  the owner spotted the labels "only just fitting" on a live desktop.** Two
  separate faults in the same component, both found by measuring in Chromium
  rather than by reading the CSS.
  - **The label was sized for a tile that does not exist.** At five-across a tile
    is **164px**, so the theme's 22px padding left 120px of text at 19px Georgia
    bold, about seven characters a line. *Music Bingo Card Downloads (53)* ran to
    **four lines starting 22% down**, and the artwork scrim is
    `rgba(10,8,6,0)` at 22% rising to `.68` at 65%, so it is **fully transparent
    above 22%**: the top two lines read against bare artwork with only a
    text-shadow. **16px is a cliff, not a preference** (17px still gives three
    lines; 16px gives two, starting 56% down, inside the dark half). The scrim was
    deliberately left alone. Adding the `(53)` counts the day before is what
    pushed that label to four lines, so **check the longest label before appending
    anything to these again**.
  - **The five-across rule fired 559px too early.** It was `min-width: 641px`, but
    at **768px the theme reveals a 200px `#wsite-com-hierarchy` sidebar** and the
    tile group silently loses that width. Measured: the tile collapsed to **86px
    at 768 and 102px at 850**, and the label overflowed the tile completely at
    both. Raised to **`min-width: 1200px`**, which is where a 20% column finally
    reaches its full 164px (at 1100 it is still 144px and runs to three lines).
    Below that the tiles fall back to the inline 33.33%, three across over two
    rows, which is wider at every width in the band. Verified 641 to 1920 on all
    three subcategory pages: no overflow anywhere, and c11's two-tile grid is
    untouched because the `:has(:nth-child(5))` guard still excludes it.
  - **The rule lives in `site-extras.css`, which loads AFTER `files/main_style.css`**,
    so it overrides that file's "cinematic treatment" block (`main_style.css:148-161`)
    without editing the theme. Change both together or they drift.
  - The general lesson: **pick a grid breakpoint by measuring the COLUMN, not the
    viewport.** A viewport number says nothing when a sidebar appears partway
    through the range, and the damage was invisible on a wide desktop, which is
    why it sat unnoticed.
- **OPEN QUESTION, owner's, 17 Sept 2026: are c11's two subcategory tiles now
  redundant with the chips?** They are **Eras** and **Holidays**, 204px, sitting at
  448px on `store/c11/musicdoboff/`, and the chips right below them read *Decades &
  eras (12)* and *Holiday & seasonal (4)*. One for one, so the question is fair.
  The owner wants to live with it a while before deciding. **Do not act on it
  unprompted, and check the membership before anyone does, because the two tiles
  are not the same case:**
  - **Eras is nearly redundant.** c33 holds 13 products and 12 of them are on c11
    already; the tile buys a shopper exactly one thing they cannot reach with the
    chip, **p153 The 60s**.
  - **Holidays is NOT redundant, and dropping it would cost real routes.** c40
    holds 13 and **7 are not on c11 at all**: p33, p42, p53, p135, p149, p174 and
    p189, mostly trivia shows rather than music bingo. The chip can only filter
    the 53 tiles on the page, so it reaches 4 of them. That tile is c11's only
    path to the other seven, and it matters most in the weeks before a season.
  The general shape: **a chip narrows the page you are on, a tile leaves it.**
  Those are different jobs whenever the category is not a strict subset, which is
  exactly the check to run before calling any tile redundant.
  **Since 17 Sept the tiles say so out loud**: c11's now read *Eras (13)* and
  *Holidays (13)* against chips reading *Decades & eras (12)* and *Holiday &
  seasonal (4)*, so the 13-against-4 gap that makes Holidays non-redundant is now
  visible on the page rather than only in this file.
- **The delivery and guarantee small print is `_tools/set-delivery-boilerplate.js`**
  (17 Sept 2026). 92 product pages ended in **66 words wrapped entirely in
  `<strong>`**, so nothing was emphasised and the last thing a shopper read was
  spam folders and link expiry. **Nothing owned it** - a grep found it only in
  `_tools/scraped/` and on the live pages, hand-carried through every clone since
  the Weebly export. Now 41 words, guarantee first, one bold phrase, and every
  commitment kept (instant download, emailed links, spam note, 90-day expiry, a
  fresh link on request, satisfaction guaranteed, exchange for a larger pack).
  **It finds the block by its opening tag and the next `</div>`, never by matching
  the whole string.** The first draft matched the whole string, found **39 of 92**,
  and reported success: the block had drifted into **four shapes** (the wording on
  p108, and three different invisible trailing whitespace forms). `--remove`
  restores the canonical shape on all 92, so the four converge to one; the rendered
  text is identical and the run prints the count.
- **Store cross-sells** (`_tools/add-cross-sell.js`, idempotent): block under
  the buy area between `<!-- fce:cross-sell -->` markers — bundle pages list
  their components, bundle members point at their bundle *with the per-game
  arithmetic*, stand-alone packs get a Gold Club line. Edit the copy/maps in
  the script and re-run (it replaces blocks in place). `--preview` prints the
  rendered copy. A bundle carrying something that is **not a game** (p189 and
  p155 each include a month of Generator 2.0) gets a `PERKS` entry, and then the
  block states the whole comparison instead of dividing: p189's three games come
  to $40.97 against a $39.99 pack, so the games-only line read *"you keep
  $0.98"* while the page's own copy said $24.98. A per-game figure is **dropped**
  for a perk pack on purpose, because a mixed pack divided by its game count can
  land *above* the single ($13.33 against $11.99). The perk amount is hardcoded
  in two places, here and in `check-value-stacks.js`; change both.
  A `PERKS` entry can also carry `quotes`, a per-component price override.
  **p189 quotes p97 at $16.99, not the $11.99 its own page charges, and that is
  known and deliberate**: owner's call 11 Sept 2026, *"we're calling the
  autoload feature an added $5"*. The pack is built against the autoload edition
  of the game; p97 standalone does not have autoload yet and whether it ever
  does is a later decision. `check-value-stacks.js` prints the $5.00 gap on
  every run so it cannot rot. **Don't close it by dropping the quote, and don't
  add copy bragging about the $5.** Same idiom as the p155 accepted inversion.
  **p108 is excluded** — it names "Video Games, Tv Shows, &
  Movie Soundtracks" and there are two TV Shows games and three Movie
  Soundtracks games, so which ones is a guess. **p166 joined 5 Sept 2026** when
  it launched: its spec and its cover art name the same four games, so its
  membership is no longer ambiguous. Styles are in `site-extras.css`
  (`.fce-cross-sell`).
- **Tile order** (`_tools/order-store-tiles.js`, idempotent): every page gets
  its OWN sequence, and the reasons differ. The storefront and store root lead
  with **packs, biggest first** — LemonSqueezy has no cart, so a single-game
  tile shown before a pack is an invitation to a one-game order that ends the
  session. **c11 Music Bingo Card Downloads is the deliberate opposite**
  (owner's call, 6 Sept 2026): singles first, every pack at the foot smallest
  to largest, because that page is for browsing the games. **c33 Eras** is
  chronological, **c40 Holidays** is calendar order, **c34 Bundles** is largest
  first with the question packs and ebooks after. Anything unlisted keeps its
  existing relative position behind the listed items, so a new product lands at
  the back rather than disappearing. Until 6 Sept one global list was applied to
  all three pages it knew about, which is why categories looked arbitrary — a
  pack sat wherever `add-store-tile.js` had inserted it (at the front) and
  everything else stayed where Weebly's export left it.
  **p65 Generator Pro has NO tile as of 14 Sept 2026** (owner's call). It is a
  software licence, not a game: it sat 17th of 20 on the storefront and the
  store root, the fifth-priciest item on the page, and being a terminal
  purchase it fed no cross-sell and no ladder rung. Its real distribution is
  the Bingo Card Maker nav item on all 484 pages plus three body links on
  `/bingocardgenerator.html`, which is where a host actually meets the
  watermark — so the tiles cost the grid its coherence and returned nothing.
  Taken off with `add-store-tile.js p65 --remove --pages
  storefront,store-root`. **The price did not change** and the page, the nav
  item and the sitemap entry all stay live. The open question is whether $74.50
  lifetime should stand at all against Generator 2.0's $24/mo and $116/yr — it
  pays back in 3.1 and 7.7 months respectively, so it undercuts the
  subscription the whole perk strategy is built on. Answering that needs
  LemonSqueezy order volume, which is why `store-tile` went into `track.js` in
  the same commit.
- **The two ebooks sell on Amazon, not LemonSqueezy**, and their buy links are
  injected at runtime: `window.KDP_LINKS` in `ls-links.js` holds
  `{kindle, paperback}` per book and `ls-buy.js` fills in the `.kdp-buy`
  buttons, cloning a second button for the second edition. So **grepping the
  HTML for an `amazon.com` href finds nothing and proves nothing** — the href
  is `#` until the script runs. `bake-buy-links.js` deliberately skips these
  pages (they are the "no ls-buy button" count), which also means the no-JS
  `.kdp-pending` fallback text is the only thing a crawler sees; keep it true.
  The Trivia Host Handbook is `p18` (`/store/p18/fbthandbook.html`), the Music
  Bingo Handbook is `/musicbingohandbook.html`.
- **Handbook + offer box on the four pages that rank for music bingo searches**
  (`_tools/add-bingo-offer-box.js`, 15 Dec 2026; pages from Ahrefs' 2 Dec
  new-keywords email). Unlike the handbook page, its two Amazon links are plain
  hrefs (crawlable, no JS); keep them in step with `KDP_LINKS.handbook`. Offer
  lines carry `data-fce-until` (visitor-local date, exclusive) and ship
  `hidden`, so an expired offer shows nothing. To change an offer, edit `BOX`
  in the tool and re-run `--write`; `--remove` takes the box off.
- **A tile boundary is found by counting div depth, never by a string match.**
  `add-store-tile.js` used to close the last tile in a grid at
  `indexOf("\n\t</div>")` when the page had no `<div class="clear">` after it.
  That string also matches the image-height div about a hundred characters
  *into* every tile, and c11 is the one listing page with no trailing clear div
  — so every append landed **inside the previous product**. Christmas rendered
  with no name and no price and the fourteen packs after it did not render at
  all. `order-store-tiles.js` carried the same fallback. Both now walk div
  depth, which cannot land mid-tile.
- **`_tools/check-tile-structure.js`** (in the weekly health check) is what
  catches that class of damage: each tile must balance its own divs and carry a
  name block. Nothing else does — the tile count was right, every link
  resolved, `check-links.js` passed and every price tool reported clean while
  half a category was invisible. Subcategory tiles are exempt from the depth
  check; the subcategory wrapper closes after the last one, so it has read `+1`
  since the Weebly export.
- **`_tools/fix-product-divs.js` (11 Sept 2026) reads the shape of a PRODUCT
  page**, which nothing did before it. `new-product.js` put one stray `</div>`
  on all 25 pages it had ever generated: its body-injection regex matched lazily
  up to `</div>\s*</div>`, which in the template is the inner `.paragraph`
  closer *plus* the short-description closer, and it put both back while every
  spec `body` brings its own. `#wsite-com-product-info-inner` closed right after
  the description, so the buy button, the fact notes and the cross-sell became
  its siblings and every wrapper after them closed a level early. Fixed at the
  source and repaired; the check is in the weekly health run and reports by
  **exit status**, not a write count, because an unbalanced page is already
  live. It removes a closer only when doing so brings the whole document to
  balance, so an unfamiliar break is reported and left alone.
- **`_tools/add-product-gallery.js` fills the thumbnail strip** the Weebly
  template leaves empty (`#wsite-com-product-images-strip`). Add a `GALLERIES`
  entry and re-run. It generates each 160px `-thumb` and its webp twin, writes
  the `<source>` **only when the twin is really on disk** (the blank-tile trap
  again), and derives every crop from the page's own slot ratio the way
  `add-store-tile.js` does. Its dry run reports **thumbnail files separately
  from pages**: a deleted thumbnail changes no HTML, so a page count alone would
  read as an all-clear while the strip rendered a blank box.
- **`_tools/add-perk-badge.js` puts a bundled perk on the artwork.** A tile
  shows a box shot and a price, so a month of Generator 2.0 inside the pack is
  invisible exactly where the decision gets made. Add a `BADGES` entry and
  re-run; `--remove` takes it down. Top-LEFT, because Weebly's sale banner is a
  full-width strip along the bottom of the same wrapper. **Two tile shapes
  exist**, `wsite-com-category-product` and `wsite-com-category-product-featured`
  — matching only the first misses `trivia-store.html` and `store/c1`, the two
  highest-traffic placements on the site.
- **`_tools/check-linked-prices.js` catches a stale price in prose.** A dollar
  amount written immediately beside a link to `/store/pNN/` is a claim about
  that product, and it is compared against that product's own page. The
  Halloween hub said $39.99 for two days after the pack moved to $35.97, because
  `set-usd-price.js` only walks product pages and listing tiles and nothing
  looked at content pages, campaign specs or blog posts. **Adjacency is the
  whole trick**: a first draft used "within 90 characters" and produced 40 false
  positives off one shape, the cross-sell's *"…&lt;a&gt;Holidays 6-Pack&lt;/a&gt;.
  This game is $11.99"*, where the link points at the pack and the amount is the
  page you are standing on. It checks the SPECS as well as the pages, because
  fixing only the page is how a hand edit gets reverted.
- **`_tools/check-css-balance.js` reads `site-extras.css` for stray braces.**
  One unmatched `}` broke every rule below it, and what the owner saw was the
  perk badge floating off the product image into the breadcrumbs: the
  `#wsite-com-product-images { position: relative; }` it positions against sat
  under the damage and never applied. **Nothing read CSS**, and a browser
  recovers from a stray brace silently by skipping ahead, so the only symptom is
  rules quietly not applying somewhere further down. Comments and quoted strings
  are blanked before counting; a first hand-rolled count that skipped the string
  pass reported a phantom imbalance 260 lines from the real one.
- **The reassurance lines under a buy button are `_tools/add-fact-notes.js`**
  (`.fce-fact-note`, between `<!-- fce:fact-notes -->` markers, BELOW the button
  and its no-JS fallback). Before 11 Sept 2026 they were hand-typed on five
  pages and owned by nothing, and four things had already gone wrong unnoticed:
  **10 of the 13 notes carried em-dashes** on live copy; four pages put them
  *above* the button and one below; p155 had one of the three and was missing
  the guarantee entirely; and any regeneration from a spec would have dropped
  them. A product either bundles a Generator plan or it does not, so the map is
  just `pid -> plan` and the wording is shared.
- **Generator 2.0 plan prices and checkout URLs live in
  `_content/generator-plans.json`, and nowhere else.** They used to be typed
  into four files with a note here saying they must agree, which is what you
  write down when nothing is enforcing it. `check-value-stacks.js`,
  `add-cross-sell.js`, `add-fact-notes.js` and
  `_content/redemption-docs/make_pdfs.py` all read it. Verified by changing the
  Monthly price and watching all four move. The URLs are there for the same
  reason: a redemption PDF ships inside a paid download and cannot be recalled.
- **A product page can be excluded from its own cross-sell** via `NO_BLOCK` in
  `add-cross-sell.js`. **p189 and p155 are**: their body copy names every game,
  links each one, and the Quick math block above the button already states the
  comparison, so the block one paragraph below repeated both. The pid stays in
  `BUNDLES` because the component pages still point at it. A retired block is
  **removed**, not left to rot quoting a price nothing refreshes.
- **`add-playlist-badge.js` had two bugs in its template**, fixed 11 Sept 2026
  and re-run across 53 pages: an **em-dash** in customer-facing copy, and *"comes
  with **a** ready-made Spotify and Apple Music **playlists**"* on every pack
  that links both services. The article now belongs to the phrase, not the
  sentence. It decides whether to badge a page by grepping the page for a
  Spotify or Apple URL, so **stripping playlist links out of a description
  silently removes the badge** as well; p155's rewrite kept all twelve links for
  exactly that reason, compressed onto one line per game.
- **A product with no `store/pNN/` page gets a tile from the `VIRTUAL` map** in
  `add-store-tile.js` (`node _tools/add-store-tile.js handbook --after p18
  --pages …`). The Music Bingo Handbook sells on Amazon KDP and already has a
  bespoke landing page at `/musicbingohandbook.html`; minting a store page for
  it purely so the tool had facts to read would put a second indexable URL in
  front of the same book. Its tile id is `900` — clear of the product range,
  and safe because every other tool looks a tile up *by* a known product id
  rather than walking an id back to a directory. The two ebooks (`p18`, `p900`)
  sit together at the foot of c34 and the storefront: they are the only KDP
  items and the only two with no price to compare.
- **Swapping a product's artwork is `_tools/swap-product-image.js pNN <file>
  --write`**, then `add-jsonld.js --write` (which it tells you to run). It
  repoints the product page, the zoom link, the webp twin, the share cards,
  every listing tile **in place**, and **every** `<image:loc>` in the sitemap —
  a cover is often the representative image for its listing pages too, so p18's
  lived in four sitemap entries and on c34's own share card, none of which the
  product page's own edit reaches. It used to rebuild tiles by shelling out to
  `add-store-tile.js`, which refuses a product with no price: a cover swap on an
  Amazon/KDP book updated the page and silently left all four tiles on the old
  artwork. Rebuilding also re-inserted the tile at the FRONT of each grid,
  undoing `order-store-tiles.js`. Give a new cover a new filename — same URL
  means returning visitors keep the cached old one.
- **`_tools/add-lazy-images.js` is the one tool you must not just run.** It has
  **no `--write` flag — it writes immediately** — and it parses with cheerio,
  which re-serializes the whole document: running it 7 Sept 2026 rewrote 84
  unrelated lines across 4 pages (`defer` → `defer=""`, `&` → `&amp;`) for 18
  lazy attributes. Reverted. It needs a dry-run flag and a targeted regex before
  anyone uses it again. Every other `_tools/` script is dry-run by default.
- **The Halloween banner is RETIRED, 9 Oct 2026** (owner: *"I don't think our
  current Halloween Banner helped us any. No sales yet. Drop the banner keep the
  product."*). `ACTIVE = false` in the tool strips it from every page on every
  run, so the Monday check stays quiet; `true` restores it. The note below is the
  history. What replaced it is on the product page, not the entry page:
- **Seasonal countdown chip** (`_tools/add-season-countdown.js` +
  `assets/js/fce-countdown.js`, 9 Oct 2026, idempotent, `--remove --write`
  byte for byte). *"22 days to Halloween. Venues book two to four weeks out."*
  under the buy button of each product in a `SEASONS` entry. Ships `hidden`, the
  script reveals it only between `from` and the date on the visitor's calendar,
  so a forgotten season reads as nothing rather than a stale count. In the
  Monday loop.
- **The promo calendar is `PROMOS` in `assets/js/ls-buy.js`** (9 Oct 2026):
  dated, per-product LemonSqueezy discount codes, set up once in the dashboard
  and switched on and off by date. Between its dates, on the products it names,
  an entry prefills `checkout[discount_code]` on the buy button and the sticky
  bar and puts a chip under the price that states the price after the code,
  read off the page. **`live: false` is the safety catch: flip an entry only
  once the owner confirms the code exists, scoped to exactly those products,
  with an LS expiry at least a day after `end`** (dates are UTC midnights, `end`
  exclusive). Why codes and not price changes: the owner is at the dashboard on
  a few weekends, and a price change needs a visit to start and another to end.
  The schedule and every reason is `HOLIDAY-SALE-2026.md`.
  **Dates are the VISITOR'S local midnights since 12 Oct 2026** (they were UTC,
  which ended SPOOKY20 at 5pm Pacific on Halloween itself). **The same entry also
  drives every other sale mark on the site, all at runtime, none baked**: tile
  tags (`_tools/add-promo-tags.js` plants hidden `data-fce-promo-pid` spans on
  every tile of any product in PROMOS, reading PROMOS itself; tag reads "Extra
  20% off" where Weebly's sale strip is already showing), hub lines and card
  prices (`data-fce-promo-code` / `data-fce-promo-price` in the hub specs, with
  the `{{amount:pNN}}` token), a note under each `/go/` button, a sentence on
  sibling cross-sells (links carry `data-fce-price` from `add-cross-sell.js`),
  the storefront ladder, and the phone buy bar. GA4 `begin_checkout` carries
  `coupon` and the after-code `value`. **`_tools/check-promos.js`** (Monday,
  exit status) checks every live entry's products, links, dates and overlaps; it
  cannot see LemonSqueezy, so `live` stays the owner's word. All of this came
  from a five-agent audit on 12 Oct 2026; the owner-side findings are in
  `HOLIDAY-SALE-2026.md`.
- **Seasonal hubs carry `{{price:pNN}}` tokens** in `_tools/new-content-pages.json`,
  which `new-content-page.js` fills from each product page's own `itemprop`
  at build time, so the hubs are re-run-after-repricing pages, not hand prose.
  `--only <slug>[,<slug>]` rebuilds just those (the tool otherwise rebuilds all
  six, including `charlotte-events.html`). Their hero/card styling is
  `.fce-season--halloween` / `--christmas` in `site-extras.css`, and clicks
  report `origin: season-hub`.
- **Seasonal Halloween banner** (`_tools/add-halloween-banner.js`, idempotent,
  SEPT 2026): an announcement block between `<!-- fce:halloween-banner -->`
  markers on the nine entry pages, styled `.fce-hw-banner*`. **Not
  `promo-bar.js` and not a discount** (owner's call 11 Sept: the promo bar did
  not look good). It sits **inside `#wsite-content` in normal flow, never fixed
  or floated** — that is the whole reason it is safe, since the old sitewide bar
  covered the mobile hamburger. Verified with `elementFromPoint` at 390px. It
  bakes p189's price, read off that page, so it is **on the
  re-run-after-repricing list**. **`--remove --write` after 1 Nov**, which
  restores every page exactly.
  **Two treatments, one `TONE` constant.** `"subtle"` is a paper-coloured note
  with a text link, currently live because Halloween is still weeks out;
  `"bold"` is the dark orange-on-black block with a filled button, for October.
  Change the word, re-run, nothing else moves. **Every painted property is
  scoped to a modifier class**: an earlier pass left paint on the bare
  `.fce-hw-banner-*` classes and scoped only some of them, which put the bold
  pill button and its light-on-dark body text inside the cream card. If you add
  a property, put it under `--subtle` or `--bold`.
- **Store price ladder** (`_tools/add-price-ladder.js`): the tier-comparison
  table on `trivia-store.html`, in a `<!-- fce:price-ladder -->` block placed
  *before* `<!-- fce:copy -->` — inside the copy markers `add-page-copy.js`
  would overwrite it. Styles are `.fce-ladder*`.
- **Repricing a product is a four-step job, in this order:**
  1. change it in **LemonSqueezy first** — the site only *displays* prices, LS
     charges them, and a page promising less than the checkout takes is the
     one failure mode worth avoiding;
  2. `node _tools/set-usd-price.js pNN <price> [<sale>]` — updates the product
     page, every listing block, and the `ls-links.js` reference comment;
  3. fix any **hand-written price in body copy** — the club pages carry a value
     stack ("*$116.89 of value. In this pack, it's $79.00 — save $37.89*") that
     no tool owns. `set-usd-price.js` now warns with a line number when the old
     amount survives in the copy, which is how a stale `$89.00` was caught;
  4. re-run `add-cross-sell.js --write`, `add-price-ladder.js --write`,
     `build-song-library.js --write`, `add-jsonld.js --write`,
     `bake-buy-links.js --write`, `check-value-stacks.js --write`, and (while
     the season is on) `add-halloween-banner.js --write`.
- Both cross-sell and ladder **bake prices into HTML**, read from each product
  page's own `itemprop="price"`. Neither ever quotes a sale price in prose it
  can't refresh; both report which tiers are on sale at the end of a run, and
  the ladder prints a **LADDER INVERSION** warning naming any rung that costs
  more per game than the rung above it. The catalogue was monotonic end to end
  from 5 Sept until **9 Sept 2026, when Holidays (p155) was deliberately
  repriced to $57.56** ($9.59/game) — owner's call, made with the inversion
  named and accepted, not missed. It now costs more per game than the 5-pack
  rung above it ($8.40/game). **Known and deliberate, same idiom as the old
  Bronze/Silver inversions before 5 Sept** — don't "fix" the price to close it
  without asking first. Because of it, the ladder copy is back to the weaker
  claim, *"every multi-game pack works out cheaper per night than buying
  singles,"* in both `trivia-store.html` and `add-price-ladder.js`'s own
  template (fix both together, or the next `--write` reverts the page). The
  seven-rung table alone is not enough to check: 2-packs, 4-packs and Holidays'
  6-pack are not rungs, and a 4-pack undercut the 5-packs and the 6-pack for
  months while the table read clean before 5 Sept.
- **The weekly health check does NOT fire on the Holidays inversion**, and this
  note used to say the opposite. `add-price-ladder.js` now carries an accepted
  list and prints *"no NEW catalogue inversion (2 accepted, listed above)"*, so
  the matcher stays quiet; what it does print is the narrower `LADDER INVERSION`
  line, which is deliberately not in the matcher. Verified 16 Sept 2026 by
  running the whole drift loop. **So a CATALOGUE INVERSION issue on a Monday is a
  real, new one — do not wave it through as "that's just Holidays".**

## Email capture (two platforms, and only one of them collects)

**Resend collects. Sender sends.** Owner's call 17 Sept 2026, and the reason is
that the free Sender plan is nearly full. Addresses move from Resend to Sender
**by hand** for now, which is the one manual step in HOLIDAY-PLAN's email engine.

- **Everything posts to one endpoint:**
  `https://triv101-api.dustinramsbottom.workers.dev/api/subscribe`, handled in
  `triv101-api/src/index.js`, which calls the Resend audience and sends a welcome
  email. Both best-effort: a Resend hiccup must never be why someone's cards page
  errors.
- **Two front ends.** The generator's gate (`bingocardgenerator.html`, handler in
  `files/theme/script.js`, live since 1 Aug 2026) and the 50 song-library pages
  (`_tools/build-song-library.js` -> `assets/js/fce-capture.js`, 17 Sept 2026).
  **The endpoint URL is typed in both `assets/js/fce-capture.js` and
  `files/theme/script.js` - change both**, the same documented-duplication idiom
  as the perk amount in `add-cross-sell.js` and `check-value-stacks.js`. Sharing
  an asset would mean editing the generator's whole PDF engine to save one string.
- **THE TRAP WORTH KEEPING.** Three separate write-ups
  (`build-song-library.js`, `HOLIDAY-PLAN.md`, `POST-LAUNCH.md`) asserted the site
  had **no email capture** or that the gate was blocked, for six weeks while it was
  live and collecting. All three traced to one audit that grepped for `<form`, and
  **`bingocardgenerator.html` contains zero `<form>` elements**: its gate is a
  `<div>` with a bare `<input>`. Off that false premise a whole second capture
  mechanism was designed for a second platform, and it never even shipped because
  its form ID stayed an owner placeholder and rendered on zero of 50 pages.
  **Grep for what a thing does, not for the tag you expect it to use.** The
  library's form is a real `<form>` partly so the next audit finds it.
- **`novalidate` on that form is load-bearing.** With `type="email"` and `required`
  and no `novalidate`, the browser's own validation blocks the submit event before
  the handler runs, so the styled error never showed and the visitor got an
  unstyled native bubble. Found in a browser, not by reading the markup.
- **The button ships `disabled` and the no-JS line ships visible**, both flipped by
  the script. A page whose script never loads then shows a route that works (email
  us) instead of a form that silently eats an address. The blank-tile trap, failed
  the safe way round.
- **`source` was accepted and discarded for six weeks.** The gate always sent
  `{email, source}`; `/api/subscribe` read only the email, so every contact looked
  identical and nothing could tell a generator signup from a song-list one. Fixed
  17 Sept: it is clamped (`[^a-z0-9_-]` stripped, 60 chars, defaults `unknown`,
  because it is client input that reaches D1) and written to a **`subscribers`
  table in D1** (`migrations/0003_subscribers.sql`). Resend's contacts API takes
  only email/first_name/last_name/unsubscribed, so there is no honest field for a
  source there, and D1 is a store the owner controls outright.
  (**The original note here justified D1 by saying GA4 was inaccessible. That was
  wrong**, corrected 18 Sept 2026: GA4 is accessible. D1 is still the right home,
  because a subscriber row is first-party data that should not depend on an
  analytics tag a visitor can block, but the reason is durability, not access.)
  `ON CONFLICT(email) DO NOTHING` keeps the
  FIRST source: where someone found us is the useful fact.
  Library sources are `song-list-<slug>`, so per-page conversion is queryable.
- **The welcome email is `source`-aware**, because a song-list subscriber who never
  touched the generator was being thanked for cards. It is **customer-facing copy,
  so the em-dash rule applies**: two shipped in it and are gone.
- **A URL inside the Worker is outside `canonicalize-trailing-slash.js`'s reach.**
  That tool walks repo HTML; the welcome email is a string in a Worker. It linked
  `/triviahostresources/how-to-run-a-music-bingo-night` with **no trailing slash**
  to a directory page that really exists, sending every new subscriber to the
  non-canonical twin. Now `GUIDE_URL`/`LIBRARY_URL` constants with a comment.
  **Check any URL added here by hand.**
- **The Worker is a dashboard paste** (see the sandbox note), so none of the
  `/api/subscribe` changes are live until the owner re-pastes
  `triv101-api/src/index.js` and applies `0003_subscribers.sql` in the D1 console.
  The library's front end needed **no** Worker change to start working: that
  endpoint already returns `access-control-allow-origin: *` on both the preflight
  and every real response.

## City pages and their free local trivia rounds (23 Sept 2026)

- **The city list is `_content/city-pages.json`: 32 cities** in the six
  English-speaking markets with a weekly trivia or pub-quiz habit (15 US, 6 CA,
  6 GB, 1 IE, 3 AU, 1 NZ; owner's brief 23 Sept 2026, "25-35, not so many that
  Google might ding us"). Calgary (`yycevents.html`) and Charlotte
  (`charlotte-events.html`) are hand pages with real history. **Wave 1 (23 Sept
  2026) built ten more** under `/trivia-nights/<slug>/`: New York, Chicago,
  Toronto, Vancouver, Montréal, London, Manchester, Dublin, Sydney, Melbourne.
  **Wave 2 (same day) built ten more**: Boston, Washington DC, Austin, Seattle,
  Ottawa, Birmingham, Edinburgh, Glasgow, Brisbane, Auckland. The remaining 10
  are `"planned"` and every tool skips them. **Wave 3 (same day) built the
  last ten as drafts**: Los Angeles, Philadelphia, Atlanta, Nashville, Denver,
  Minneapolis, Portland (Oregon), San Diego, Edmonton, Bristol. All 32 cities
  now have pages. Wave 3's 100 answers went through the same pipeline: 0 wrong
  on the first pass except one gone stale (Mill Ends Park lost its Guinness
  record in Feb 2025), 11 reworded and re-checked. **320/320 verified** across
  all 32 cities, 23 Sept 2026.
- **`_tools/build-city-pages.js` owns `/trivia-nights/`**: each city page from
  `_content/city-pages/<slug>.json` (title, description, h1, kicker, a three-
  paragraph "poem", two practical sections, and a `look`: accent, paper, ink,
  one text-presentation glyph), plus the hub, a managed `<!-- fce:city-pages -->`
  sitemap block, and the `musicbingonearme.html` "Looking locally?" line. **One
  switch, `status: "live"`, flips everything together**: indexable (no robots
  tag), in the sitemap, on the hub, in sibling links, round placed and
  published. A draft page is built for preview but is `noindex,follow` and
  linked from nothing; the hub is noindex until a city is live. It **carries
  forward** the `fce:jsonld` and `fce:city-round` blocks other tools own, so a
  rebuild never drops a round and an unchanged page reads 0 in the Monday loop
  (drift proof: one edited sentence fires, a rebuild quiets it). Live-to-draft
  was round-tripped byte for byte across the whole repo. Order after an edit:
  build-city-pages, add-city-rounds, add-jsonld, check-links.
- **Montréal is the French test** (`lang: "fr"`): `<html lang="fr-CA">`,
  `og:locale fr_CA`, JSON-LD `inLanguage`, and every string the two tools add is
  in Quebec French too (`T` tables in both). The site nav and Trivia Show Maker
  stay English, and the French buttons say so ("(en anglais)").
- **Wave 1 copy was drafted by five parallel agents from one brief, and the
  brief left fingerprints**: 9 of 9 English pages ended on the same "the games
  on this site and the free Trivia Show Maker" sentence, 6 said "a playlist
  fills silence; a host fills a room", and 3 H1s read "Host Your Own X Trivia
  Night". All rewritten per city before building. **Before a wave ships, grep
  the new pages for shared 6-word shingles**; sameness across city pages is the
  one thing that makes 30 of them read as doorway pages. **What keeps 31 city pages from reading
  as scaled doorway pages is not the count, it is that each carries content no
  other page has** (its own checked local round) and claims no local presence
  the business does not have. Each entry has a `term` ("pub quiz", "table
  quiz", "quiz night") and the page must use it.
- **`build-city-pages.js` refuses a repeated motif and prints `SAMENESS`** for
  any six-word run on three or more city pages (title, description and copy).
  It fired on wave 2 at once: 12 shared runs, almost all in meta descriptions
  ("with a free local round on" on 7 pages). Rewritten to zero. Read that list
  before every wave; it is a warning, not a failure, on purpose.
- **Every answer has machine-checked evidence** in
  `_content/city-rounds/evidence/<slug>.json`, written by a fact-checking agent
  that did NOT write the round, and checked by `node _tools/check-city-rounds.js`,
  which **refetches each cited Wikipedia article** (raw wikitext; the API is
  rate-limited from the sandbox) and fails an item unless the quote is really in
  it and a `match` string is in both the quote and the answer. That second rule
  is what catches a real quote about the wrong thing; the first catches a
  checker that invented its quote (tested: a made-up "gift from Belgium" fails
  twice). Result 23 Sept 2026 across 220 answers: **0 wrong**, 19 flagged
  "unclear" (a room could argue a second answer, or the question gave itself
  away, or it had gone stale: the Neighbours finale, the Dolphins joining the
  NRL, the SEC Armadillo rename, the CN Tower's new name). All 19 reworded, plus
  one replaced question, then re-checked by a third agent. That pass confirmed 27 of 28 and caught one rewording that made things worse (Glasgow's "Clockwork Orange": a giveaway, and Wikipedia calls the nickname seldom used outside the press), now replaced with Hampden Park. **220/220 verified**, 23 Sept 2026. **Evidence is not the
  owner's sign-off**; it turns "check 220 answers" into "read what it prints".
- **`node _tools/test-round-autoload.js` drives the real tool in Chromium**
  against every round, draft or live (it serves the repo and answers
  `/trivia-show-maker/rounds/<slug>.json` from `_content/`, so nothing is
  published to test). Per round: the round lands byte for byte, the parameter is
  stripped, and the **Host and Question PDFs are downloaded and text-extracted**
  (PyMuPDF) to prove every question and answer prints. Plus append-not-replace,
  duplicate refusal, utm kept, seven hostile slugs fetching nothing, and missing /
  malformed / wrong-shaped files leaving the show untouched. 146 checks, all pass.
- **That test found a live Trivia Show Maker bug**: jsPDF's built-in fonts only
  draw Windows-1252, and one character outside it (the macron in "Tāmaki")
  makes jsPDF re-encode the whole string, so the line printed as spaced-out
  garbage and stopped at that letter. Every host who ever typed a macron, a
  Polish Ł or an emoji got a broken packet. Fixed in `pdfgen.js` (`pdfSafe`,
  wrapped round `text`/`splitTextToSize`/`getTextWidth`): an undrawable accented
  letter prints as its base letter (ā → a, Ł → L), anything else as "?". The web
  pages keep their macrons; only paper loses them. Embedding a Unicode font would
  keep them too, at several hundred KB per load of the tool.
- **Each city gets a 10-question local round** in `_content/city-rounds/<slug>.json`
  (Trivia Show Maker's own round shape). `node _tools/add-city-rounds.js --write`
  puts the questions, a collapsed answers list and a "Load this round into Trivia
  Show Maker" button on the page between `<!-- fce:city-round -->` markers, and
  publishes the round to `trivia-show-maker/rounds/<slug>.json`.
- **A round ships as `"status": "draft"` and a draft does nothing**: no block, no
  served file. Flip it to `"live"` only after the owner has checked every answer;
  a wrong local fact gets corrected out loud by the room. **Wave 1's ten cities
  went live 23 Sept 2026** on the owner's word, after 220/220 evidence. Wave 2,
  Calgary and Charlotte stay draft until the owner says otherwise. `--remove --write`, or flipping back
  to draft, restores the page byte for byte (verified).
- **The autoload is `/trivia-show-maker/?round=<slug>`** (`autoloadRound()` in
  `trivia-show-maker/js/app.js`). It fetches ONLY `/trivia-show-maker/rounds/<slug>.json`
  with the slug checked against `[a-z0-9-]`, never a path from the URL, because
  a free-form `?load=` would open any show file on the same origin in one click.
  (The paid shows' `.tgp.json` masters are kept privately, outside this repo.
  Never commit one here.) **It starts
  a fresh five-round show: the city round is round 1, rounds 2-5 are empty**
  (owner's call 25 Sept 2026, after a live Montréal load landed fourth behind
  three leftover rounds; it used to append). Branding and page options carry
  over. If a show is already in progress it **asks first** ("Start new show" /
  "Keep my show") and Keep leaves it byte for byte; the same link again when the
  round is already round 1 does nothing. Strips the parameter. Fires GA4
  `load_round`.
- **Re-run after `new-content-page.js`**, which regenerates `charlotte-events.html`
  whole and drops the block. In the Monday loop; clicks report `origin: city-round`.

## Etsy launch kit (`_content/etsy/`, 12 Oct 2026)

- **`_tools/build-etsy-kit.js`** builds it from `_content/etsy/listings.json`:
  `--write` regenerates `LISTINGS.md` (paste-ready copy), `--images` renders
  five 2700x2025 images and a `START-HERE.pdf` per listing, plus the shop
  banner and icon, into `_export/etsy/` (gitignored). The owner's checklist is
  `_content/etsy/README.md`. 13 listings as of that date; the shop is not open yet.
- **Prices are read off each product page, never stored**, so Etsy and the site
  agree. Re-run `--write` after any repricing.
- **START HERE is the file an Etsy buyer cannot do without.** On the site the
  playlists are linked on the product page, which an Etsy buyer never sees.
- **The tool refuses**: a title over 140 characters, other than 13 tags, a tag
  over 20 characters, a trademark tag, an em-dash, and **any link or our domain
  in a listing** (Etsy treats steering a buyer off Etsy as fee avoidance; the
  shop About page is the one allowed place, typed by the owner).
- **The `trivia-category-cards-*-full.jpeg` images are one generic photo** of
  other games (Food Fight, Out of This World), shared across products. Never use
  one as a specific product's artwork; a first draft put it on the Christmas hero.
- **`song-lists.json` has no Spotify link for six packs** (The 90s, Anagrams,
  Antonyms, Life's A Beach, Cities, Video Games): their product pages use
  Spotify's older `/user/<name>/playlist/<id>` URL, which the library's extractor
  missed, so the library pages show Apple only for them. The kit falls back to
  the product page's single link. The library itself is not fixed yet.

## Song-list extraction damage (repaired 20 Oct 2026)

- **`_tools/repair-song-lists.js` fixed 213 rows in 25 packs** of
  `_content/song-lists.json`, and 10 in `_content/tracklists.json`. Two shapes,
  both from the original PDF extraction: (1) on every callsheet's SECOND page the
  artist's first letter sat at the end of the song cell and the first letters of
  the third column sat at the end of the artist (*"Walk This Way   A" /
  "erosmith   A"*). **On the puzzle packs that third column is the answer**, so
  one letter of it was published on about 60 rows; (2) 26 rows where a wrapped
  title or artist was glued onto the row above (*"Walking in Memphis San
  Francisco (Be Sure to"*). Rule (1) keys on a run of two or more spaces, which
  no real cell has, so it is idempotent; the 26 are hand fixes in `MANUAL`, each
  guarded by the damaged text it replaces. The tool exits non-zero if any padded
  cell survives, so re-run it after any new extraction.
- **Order after a song-list edit:** `build-song-library.js --write`,
  `add-jsonld.js --write`, `add-tracklists.js --write`,
  `build-generator-links.js --write`, then `etsy` kit `--write`.
- **Do NOT run `sitemap-lastmod.js --write` after it.** It re-dated about 99
  URLs, including pages nothing had touched (`contact.html`, unchanged library
  pages), which is the false freshness signal the `MODIFIED` map rule warns about.
  Date only the URLs that really changed.
- **One open question for the owner, not acted on:** Hair Bands rows 24 to 31
  (Whitney Houston, Rick Astley, *The Final Countdown*) look like another pack's
  page. Only the callsheet can say.

## Free seasonal rounds and the 26 Oct 2026 season push

- **`_content/season-rounds/<slug>.json` -> `_tools/publish-season-rounds.js`**
  publishes free 10-question rounds to `trivia-show-maker/rounds/<slug>.json`
  for `/trivia-show-maker/?round=<slug>`, exactly like a city round but not tied
  to the city list (a slug that collides with a city is refused, so the two
  tools never fight over a file). Live 26 Oct 2026: `election-night`,
  `thanksgiving`, `christmas-warm-up`. Draft publishes nothing; live-to-draft
  unpublishes. In the Monday loop (proved: an edited answer fires, restoring it
  goes quiet).
- **Same evidence bar as the cities:** `node _tools/check-city-rounds.js
  --season` reads `_content/season-rounds/evidence/`. 30/30 on 26 Oct, from a
  checker that did not write the rounds; it caught one giveaway question
  ("Pumpkin King of which town"), replaced with Jack's dog Zero.
- **`christmas-warm-up` shares no topic with the paid Christmas show**
  (`christmas-long-night.tgp.json`, kept privately). Keep it that way:
  the free round is a taster, not a substitute.
- **Election Night Bingo is a card you PLAY ON YOUR PHONE, on the sister site**
  (owner, 26 Oct: "free cards shareable using BingoCardGenerator.Online... We're
  going viral"): `bingocardgenerator.online/election-night-bingo.html`, built in
  `tooniebuckerooni/bingocardgenerator2` by `play-card.js` from
  `play/election-night.json`. Every visitor gets their own card (seeded per
  device), taps to mark, and Share sends a story-sized picture carrying the link.
  Embed copy at `/play/election-night.html`. The election post's main link goes
  there; `/cards/election-night/` stays as the print path. **The viral playbook is
  `ELECTION-PLAN.md` section 4.** The engine is generic: office Christmas party
  bingo is one more JSON file.
- **Election night is non-partisan by rule** (`ELECTION-PLAN.md`): no names, no
  parties, nothing that depends on the result, no voting logistics beyond a
  vote.gov link. `/cards/election-night/` is a `generator-links.json` entry with
  explicit squares in a neutral navy/cream/gold palette.
- **The Christmas hub was rebuilt 26 Oct** (owner: Halloween felt "corporate and
  bland and overpriced"): Sue W.'s verbatim "Best company xmas party ever." in
  the hero, a Free / single / whole-party price strip so Christmas visibly starts
  at nothing, three hosting steps, and two verbatim reviews. **c40 Holidays is
  Christmas-first** until 30 Dec (see "Christmas came down" below). Christmas
  countdown chips from 1 Nov.
- **Halloween came down 31 Oct 2026** (owner: "pull the Halloween stuff now.
  Clean start."): nav item (`ACTIVE = false`), SPOOKY20 out of `PROMOS`, the
  countdown chips (a `RETIRED` pid list in `add-season-countdown.js` strips a
  finished season every run; removing a season from `SEASONS` alone ORPHANED
  its chips on four pages and reported 0 changes), the hub's sale line. The
  storefront and its c1 twin lost the p189 and p174 tiles and gained **p42 and
  p103** (Christmas-first in `order-store-tiles.js`; both came off again 30 Dec);
  c6 and c34 led with p42. Every Halloween product stays on sale in its
  categories, and the hub stays live for next year. The sister site's Dabby
  Halloween hero was retired the same day (bingocardgenerator2 PR #41), with an
  Election Night Bingo pill in its place until 6 Nov.
- **Christmas came down 30 Dec 2026** (owner: "we can sunset Christmas for the
  year too"). The storefront and its c1 twin lost p42 and p103 and gained **p135
  Valentine's**, second behind New Year's Eve until the night and first after it.
  c40 went back to calendar order with each holiday's games side by side, c6 and
  c34 put p42 back among the other packs, `/features.html` runs New Year's,
  Valentine's, Halloween, Christmas, and the countdown chips are off the five
  Christmas products and the hub. Every Christmas product stays on sale in its
  categories; the hub and the menu item stay up. p103's words, price and button
  were not touched (owner: "Don't mess with that").
  **To bring Christmas back (about 26 Oct to 1 Nov):**
  1. `node _tools/add-store-tile.js p103 --pages storefront,store-root --write`,
     then the same for `p42`, and put `"42", "103"` at the front of `STOREFRONT`
     in `order-store-tiles.js`.
  2. In the same file move `"42", "103", "155"` to the front of c40, and `"42"`
     to the front of c6 and c34 (the comments there say where). Run it `--write`.
  3. In `add-season-countdown.js` paste the Christmas entry back into `SEASONS`
     with the new dates, take its five pids out of `RETIRED`, run `--write`.
  4. On the hub, change the kicker "Christmas" to "Christmas <year>" and put the
     countdown line back under the quote, with `fce-countdown.js` before
     `ls-buy.js`. Copy both from
     `git show fb2f50f:christmas-trivia-and-music-bingo.html`, new date. **Edit
     the page and `new-content-pages.json` by hand, both of them:** on 30 Dec 2026
     a `new-content-page.js --only` rebuild also reverted the page's title and
     description, its menu highlight and the family strip.
  5. Move the Christmas section and its button to the top of
     `_content/copy/occasions.html`, run `build-occasions-page.js --write`.
  6. Run `add-jsonld.js --write` for the listing pages (their schema lists the
     tiles in order), then `check-tile-structure.js`.
  `add-store-tile.js` centres a new tile's picture only when `sharp` is installed;
  without it, copy the picture's `style` from the same product's tile in c40.
- **New Year's came off the storefront 1 Jan 2027, One Hit Wonders (p81) leads**
  (owner's yes that day). `trivia-store.html` and its c1 twin only; p191 stays on
  sale on c11 and c40. **Valentine's (p135) must not lead any store page before
  15 Jan 2027** (owner: "give me 2 weeks at least"), which is why p191 still sits
  first on c40. `add-jsonld.js --write` also rewrote 74 unrelated pages with
  shortened descriptions, undoing the 30 Dec fuller ones: keep only the listing
  pages it touched and check out the rest until its description cap is raised.
- Next sends: "Three parties" Wed 28 Oct, Christmas launch Wed 4 Nov
  (`_content/email-sends/holiday-2026.md`); owner's list in
  `HOLIDAY-SALE-2026.md` section 00.

## Guest bingo pages (`/super-bowl-bingo.html`, `/oscars-bingo.html`, `/human-bingo.html`, Jan 2027)
- A card each guest plays on their own phone, a full-screen QR code for the host's
  TV, and a printable set that opens filled in on bingocardgenerator.online.
  They live here because that site has been held at pages 5 to 10 on Google since
  Oct 2026, while this one ranks.
- Sources: `_content/play-pages/<slug>.json` (squares, title) and `<slug>.html`
  (words). `_tools/build-play-pages.js` explains the build order; run it, then
  `new-content-page.js --write --only <slug>.html`, `build-generator-links.js
  --write`, `add-family-strip.js --write`, then `build-play-pages.js --write` again.
- Event names are used only to describe the event, the games are called "Big Game
  Bingo" and "Awards Night Bingo" on the card, and each page says it is unofficial.
  Squares never name a team, film or nominee. Human bingo leaves out age, health,
  faith, money and relationships.
- **Every year:** change the date in the first answer on the Super Bowl and Oscars
  pages and the two date tags in `_content/copy/occasions.html`.

## Email campaign pages (`/go/<campaign>/`)
Landing pages for the Sender sends, built by `_tools/build-campaign-pages.js`
from `_content/campaigns.json`. `/go/halloween/` shipped 28 Aug 2026.

- **`noindex,follow` and deliberately absent from `sitemap.xml`.** They restate
  product copy; keeping them out of the index is what stops them competing with
  the store. Don't "fix" either.
- Standalone pages — own CSS, no Weebly shell. 9KB against a product page's
  39KB. Swapping visual direction means swapping a `THEMES` entry, which is the
  whole mechanism `EMAIL-CAMPAIGNS.md` uses to narrow a look across four sends.
- Prices and checkout links are read from the product pages and `ls-links.js` at
  build time. **On the re-run-after-repricing list** with the other three tools.
- Buy buttons keep `class="ls-buy" data-product="pNN"` plus `data-fce-name` /
  `data-fce-price`, so the promo prefill, `bake-buy-links.js` and the tracking
  all work. `<body data-fce-campaign="slug">` is what makes `track.js` report
  `view_item_list` and `origin: campaign-<slug>` instead of guessing.

## Generator 2.0 perks, redemption PDFs and preload links

Several packs bundle free time on **Bingo Card Generator 2.0**, a separate
product on a separate site (`bingocardgenerator.online`, GA `G-97J4XBSHBW`).
Plans: **Day Pass $6.99** one-time/24h, **Monthly $24**, **Annual $116**. Those
figures and their checkout URLs live in **`_content/generator-plans.json`** and
are read from there by `check-value-stacks.js`, `add-cross-sell.js`,
`add-fact-notes.js` and `make_pdfs.py`. Change the plan price in LemonSqueezy,
then change that one file, then re-run those tools. Do not retype a plan price
anywhere else.

- **Redemption is a LemonSqueezy discount code that takes the plan to $0.** The
  live codes are **never** committed: `make_pdfs.py` reads them from untracked
  `redemption-codes.json` and refuses to run without it, and the built PDFs are
  gitignored too. The three pre-Sept codes are in public git history forever and
  still need rotating in the dashboard.
- **Each PDF opens the right checkout in one click**, with the code applied via
  LemonSqueezy's `checkout[discount_code]` prefill (the same parameter
  `ls-buy.js` uses for a promo). The code still prints in the box, for paper and
  for readers that strip links. `make_pdfs.py` **exits non-zero if any leaflet
  runs to two pages** — nobody prints page 2, and page 2 is where the
  cancel-anytime disclosure would land.
- **A preload link hands a whole game to the generator.**
  `_tools/build-generator-links.js` reads `_content/generator-links.json` and
  writes a short `noindex` redirect stub at `/cards/<slug>/` that forwards to the
  generator with the title, the squares and a palette encoded in a `?load=`
  payload. **The short URL is what goes in print**, because the real one is
  ~2,000 characters and, once it ships inside a paid download, cannot be
  recalled; the payload lives in a file we can regenerate. Squares come from
  `_content/song-lists.json`, which is already published free, so a preload link
  publishes nothing new. **Never encode a puzzle-answer column.**
- **The generator lives in its own repo: `tooniebuckerooni/bingocardgenerator2`,
  also GitHub Pages, `index.html` is the whole app.** It is NOT a dashboard
  paste like the Workers. Attach it with `add_repo` when it needs changing.
  The `?load=` handler is **LIVE** as of 11 Sept 2026 (PR #35 there, merged by
  the owner, deploy green, and confirmed by fetching the live page), so
  `/cards/<slug>/` really does fill the editor in.
  `build-generator-links.js --patch` still prints the handler if it is ever
  needed again. An unpatched generator ignores `?load=` and shows an empty
  generator, so a preload link degrades rather than erroring.
  That same change also **deleted a live crash**: the init block called
  `hCb(qp.get('code'))` and `hCb` was defined nowhere, so any `?code=` visit
  threw mid-init and killed the `?card=`, saved-games, autosave and `?activated`
  handlers after it. Reproduced in a browser against the previous commit.
- **Free-tier generator downloads carry a `FREE DEMO` watermark on every card.**
  This is the fact that governs perk pricing: a preload link without a pass
  produces cards nobody can hand to a room, so an "autoload" is only worth
  charging for when a pass ships with it. See `HALLOWEEN-PLAN.md` §12.

## Analytics & conversion tracking
- **One tag on the live site: GA4 `G-LYMVV05F3X`**, on 488 pages, plus a
  StatCounter pixel (project `12764046`) on 484. (Counts verified 11 Sept 2026;
  they were 459/457 on 28 Aug. They climb every time pages are added, so treat
  any number here as a date-stamped measurement, not a constant.) The `AW-`/`UA-`/second-`G-` IDs
  you'll find by grepping are only in `_tools/scraped/` — the archived original
  Weebly scrape, not served. **Grep with filenames** (`grep -rn`, not `-rh`)
  when auditing this, or the `_tools/scraped` filter silently does nothing and
  the archive's tags look live.
- Until 28 Aug 2026 that tag fired `gtag('config')` and **nothing else** — no
  events, no ecommerce, nine months of pageviews and zero data about money.
- **Microsoft Clarity** (project `y99er61yhf`) rides in the same
  `<!-- fce:tracking -->` block, on 486 pages. Session recordings and heatmaps.
  It's inline rather than folded into `track.js` because `track.js` is deferred
  and anything before it loads isn't recorded. It is the *right* instrument at
  ~380 visits/month: an A/B test needs thousands of sessions per arm, watching
  forty recordings needs forty sessions.
- `assets/js/track.js` (injected everywhere by `_tools/add-tracking.js`, marker
  `<!-- fce:tracking -->`) now sends GA4 ecommerce events: `view_item` on
  product pages, **`begin_checkout` on every buy-button click**, `select_item`
  on internal links into a product, and `view_song_list` on library pages. Each
  carries an `origin` (`cross-sell`, `price-ladder`, `song-list-page`,
  `product-tracklist`, `store-tile`, `nav`, …) so you can tell which block
  produced a click. **`store-tile` was added 14 Sept 2026** — before that the
  list had no entry for a listing tile, so a tile click and an ordinary body
  link both reported `page` and nothing could tell whether a grid was selling
  or merely occupying the page. It matches **both** tile shapes, the same trap
  `add-perk-badge.js` hit. Order in `ORIGINS` is precedence: the ladder and the
  cross-sell are checked first, so a link inside one of those still reports as
  that block even on a listing page.
- **`begin_checkout` is a proxy, not a sale.** LemonSqueezy checkout is on
  `lemonsqueezy.com`, so a tag on this domain physically cannot see a purchase.
  Real revenue data needs LemonSqueezy's own Google Analytics integration
  pointed at the same `G-` ID — an owner dashboard step, not a repo change.
- Tracking must never break a buy button: every send is wrapped and no-ops if
  `gtag` is missing, blocked, or not yet loaded. Keep it that way.
- **GA4's "Tag quality: Needs Attention → Some of your pages are not tagged" is
  expected here, and must not be chased to zero.** As of 28 Aug 2026 it lists 14
  URLs, and every one is either a `http-equiv="refresh"` stub (`/gameshows.html`,
  `/store/c34/Starter_Packs.html`, `/triv101/surveys.html`, the legacy `/4/`,
  `/inspiration/` and blog-taxonomy shells) or a URL that no longer exists and is
  caught by `404.html` (the retired `/whatsnew/` tree, and four dead Weebly
  `/store/status/<hash>/confirmation` order pages). Google's checker crawls URLs
  and can't tell a stub from a page a human reads. Tagging them would log
  pageviews nobody made — inflating sessions, deflating conversion rate, and
  inventing entry pages. `add-tracking.js` skips redirect stubs on purpose.
  The one real gap the report found was `/triv101/`, fixed 28 Aug.
- **The GA4 property is "Fat City 2", filed under a Wordjab Google account, and
  the owner OWNS that account. It is accessible today.** Corrected 18 Sept 2026
  by the owner. This file said for weeks that it sat on an account "the owner's
  login can't see" and that access was blocked; that was never true, it was filed
  in the wrong place. A transfer down to the Fat City account is a someday
  tidy-up, not a prerequisite, and **nothing is waiting on it**. If you are about
  to write "there is no analytics access here", stop: ask for the number instead.
- **What GA4 still cannot tell you is revenue, and that is a different problem
  with a different cause.** LemonSqueezy checkout is off-domain, so no tag on this
  domain can see a purchase however good the access is. `begin_checkout` is the
  furthest this property reaches. Real revenue needs LemonSqueezy's own Google
  Analytics integration pointed at the same `G-` ID, which is a dashboard step.
  Don't conflate the two: access was never the blocker, the domain boundary is.

## URL shape — the one rule that must not drift
**Directory pages always end in a trailing slash: `/triviahostresources/<slug>/`,
never `/triviahostresources/<slug>`.** That applies to `rel=canonical`,
`og:url`, JSON-LD `url`/`mainEntityOfPage`, share links, internal `href`s and
`sitemap.xml` — all of them, or none of it works.

GitHub Pages serves `foo/index.html` at *both* `/foo` and `/foo/`, so every
directory page has two live URLs and always will; Pages can't redirect. The only
thing that keeps them from competing is the site saying the same thing
everywhere. It stopped doing that and Google spent Jul–Aug 2026 dropping posts
that had no technical problem at all — see `SEO-CRAWL-HANDOFF.md` for the full
mechanism. Enforced by `_tools/canonicalize-trailing-slash.js` (idempotent, safe
to re-run any time; it only adds a slash where `<path>/index.html` really
exists). Run it after anything that generates or clones pages.

Same idea, different character: `_tools/normalize-url-encoding.js` keeps the
four store files with `,`/`&` in their names on the percent-encoded form
(`%2C`/`%26`), because `,` and `%2C` are different URLs to a crawler.

Extensionless `.html` URLs are a *third* live form (`/store/p63/hairbands`
serves `hairbands.html`) — Pages does that too. Don't link that way; always
write the `.html`.

## Triv 101 (the game)
- Self-contained vanilla-JS game at **`/triv101/`** (host-run, one screen).
- `questions.js` = 149 **seed** game questions. `survey-prompts.js` = 100
  **survey** prompts (what users get surveyed on — separate from the game bank).
  `survey.js` = engine; on load it fetches confirmed questions from the Worker's
  `/api/game-bank` and folds them into play (falls back to seed if offline).
- **`script.js` (rewritten 26 Dec 2026) keeps the whole game in one `game` object**,
  saved to `localStorage` after every turn: undo restores the last snapshot, a
  refresh offers "Resume game". Every game action goes through `tap()`, which drops
  a second tap inside 450ms (a double tap on "Take points" used to pay the next
  team too). The host cannot see an answer before revealing it, so "Wrong answer"
  shows the room all three. **Sounds** are in
  `assets/audio/`: the theme song is the owner's own, the rest are CC0 or generated,
  with every source in `SOURCES.md` there. The 2020 originals stay in `files/theme/`
  for the old premium page `8j6e7n5n3y09.html`; don't copy `throwdart.mp3` back, its
  tags name someone else's show. Bump `?v=` on `style.css` and `script.js` together.
- `/triv101/surveys.html` is the **public survey page** (rebuilt Dec 2026): one question at a
  time, posts to the Worker's `/api/answer` (CORS is open), then reveals the live
  tally. The 100 seed questions are baked into the HTML for indexing (from
  `0002_seed_prompts.sql`); it falls back to them if the Worker is unreachable.
  Hero has a small Three.js flip-board (jsDelivr CDN). The Worker's own stream
  (votes and comments) is linked from the page, not replaced.

## Survey backend (Cloudflare Worker + D1 + Ably)
- Source in **`triv101-api/`** (on `main`; not served by Pages).
- Live at **https://triv101-api.dustinramsbottom.workers.dev** — serves the
  server-rendered survey stream (for SEO) + JSON API + `/admin` moderation.
- **D1** database `triv101`. **Ably** provides live vote/comment updates.
  Secrets on the Worker: `ADMIN_PASS`, `ABLY_API_KEY` (set in the CF dashboard;
  NOT in the repo). Vars: `QUOTA=100`, `ADMIN_USER=admin`.
- Flow: users ask questions (`/api/suggest`, from the "Ask the crowd" box on
  `/triv101/surveys.html`), answer, vote and comment. Questions, answers and
  comments that trip the WordJab profanity filter are refused. Asked questions
  stay hidden until approved in `/admin`. **Auto-graduation (Dec 2026 branch
  `triv101-overhaul-phase1`):** the answer or vote that takes an approved
  question to `QUOTA` flips it to `confirmed`, and `/api/game-bank` serves its
  top 3 live, so hiding a bad answer later also swaps it out of the game.
  `/admin/confirm` is now only a manual override. `GET /api/prompt?id=` gives
  any question's status and tally, for share links.
- **One answer per player per question** (`claimSay` in the Worker): the survey
  page sends a random per-browser `voter` token, the stream page uses its cookie,
  and an upvote counts as that player's answer. A connection is capped at 40
  answers per question (salted hash, never a raw IP) because a whole bar shares
  one wifi. The `responses` table is created by the Worker (`ensureSchema`), since
  a Workers Builds deploy does not run migrations. `answerKey` merges wording
  variants, never synonyms. Graduating needs `QUOTA` answers **and** 3 different ones.
- `/triv101/surveys.html` deals everyone the same five questions, fullest first.
- Test the whole pipeline with no installs: `node triv101-api/test/pipeline.test.mjs`
  (Node's built-in SQLite stands in for D1).
- **Deploys: Cloudflare Workers Builds** (Git connection set up in the CF
  dashboard: Worker triv101-api > Settings > Build, repo root dir
  `triv101-api`, no build command (Builds' Node version may lack
  `node:sqlite`, so run the pipeline test locally before merging), deploy
  command `npx wrangler deploy`, branch `main`, preview builds off, connected
  Dec 25 2026). Every push to `main` redeploys it (watch paths are `*`). No API token lives in GitHub. `wrangler.toml` has
  `keep_vars = true` and lists only `QUOTA` and `ADMIN_USER`, so dashboard vars
  and Worker secrets survive deploys; never add a blank var there, it would
  overwrite the dashboard value. Until that connection exists, the Worker was a
  dashboard paste.

## The Green Room (comment layer)
- **Live and taking real comments**: `green-room` thread on **`/green-room.html`**
  (on `/features.html` until 26 Dec 2026). Embed is `<div data-fc-thread="KEY">` + a script
  tag; place it with `_tools/add-green-room.js` (idempotent), never by hand.
- `hosting` (foot of `/gameshowhosts.html`) has its embed div in place but the
  thread itself isn't launched yet — see `GREENROOM-PLAN.md` §8a.
- **Separate Worker** from Triv 101: source in `greenroom-api/`, live at
  **https://fatcity-greenroom.dustinramsbottom.workers.dev**, own D1 database
  `greenroom`. Kept separate so Green Room changes never mean re-pasting the
  live Triv 101 Worker. `src/index.js` is **one file on purpose** — deploys are
  dashboard pastes.
- Secrets on the Worker: `IP_SALT`, `ADMIN_TOKEN`, `TURNSTILE_SECRET`. Vars:
  `ALLOWED_ORIGINS` (comma-separated; a **var** so adding a domain later is a
  dashboard edit, not a re-paste), `TURNSTILE_SITE_KEY`, `DEV_BYPASS_TURNSTILE`
  (must be `0` in production).
- **`widget.js` is served from Pages**, not the Worker —
  `assets/js/greenroom-widget.js`. Keeps the Worker small enough to paste.
- **Indexability is the whole design.** Comments are client-rendered, which
  Google indexes unreliably, so `_tools/bake-green-room.js` writes each thread
  into the page as static HTML between `<!-- fce:greenroom:KEY -->` markers plus
  `DiscussionForumPosting` JSON-LD; the widget hydrates over it. Runs daily via
  `.github/workflows/bake-green-room.yml`. **The sandbox can't reach the Worker
  (403), so the fetch path only runs in the Action** — use
  `--from-file=_tools/greenroom-fixture.example.json` to test locally.
- Seed content lives in `greenroom-api/seed/threads.json`; `seed.js` generates
  SQL and **refuses to run while any `[OWNER: ...]` placeholder survives** (same
  idiom as `publish-post.js`). It emits a `.console.sql` twin because the
  Cloudflare D1 console strips `--` comments and then errors with "Requests
  without any query are not supported".
- Threads `trivia-generator`, `bingo`, `triv101` are configured but
  `"launch": false`. **`hosting` is also held back** until the owner replaces
  the generic bar-manager anchor post with their own experience.
- Moderation at `/admin/green-room.html` (bearer token, `noindex`, disallowed in
  `robots.txt`, not in the sitemap, not linked from nav).
- Identity: votes/flags key off a **per-browser token**, not the IP — two hosts
  on one venue's wifi must count as two people. The IP hash is rate-limiting
  only. Never store a raw IP.
- `GREENROOM-PLAN.md` is the design rationale (incl. what's still not
  launched and why — §8a); `README-greenroom.md` is the technical reference
  (secrets, vars, embedding a thread, adding a new one, troubleshooting).

## Blog posts & store products (the Weebly-clone tooling)
Every blog post and product page is a full standalone HTML document (nav,
footer, theme, the lot) — never hand-write one from scratch, clone via the
`_tools/` scripts, in this order:

- **New blog post:** write a draft in `_content/drafts/` (SEO header fields +
  markdown — see any `blog0N-*.md` for the format), then
  `node _tools/publish-post.js <draft.md> <slug> --write`. It clones the Zoo
  Rock post as a template and refuses to publish if a `[bracket link]`
  placeholder doesn't resolve. **Manually add** the new post to the top of
  `triviahostresources.html` and to `sitemap.xml` — nothing does this for you,
  and pagination/archive/category pages are deliberately **not** regenerated
  (documented, low-risk gap — the post is still reachable from the landing
  page, sitemap, and other posts).
- **New store product:** add an entry to `_tools/new-products.json`, then
  `node _tools/new-product.js --write` (stages it: noindex, no tile, no
  sitemap entry). When it's ready to sell, set `"publish": true` in the spec
  and re-run with `--write --publish`, add the real checkout URL to
  `assets/js/ls-links.js`, then `node _tools/add-store-tile.js pNN --write`
  (listing-page tiles) and add a `sitemap.xml` entry by hand.
- **After either:** `node _tools/add-jsonld.js --write` (structured data),
  `node _tools/bake-buy-links.js --write` (bakes `ls-links.js` into every buy
  button — re-run this any time `ls-links.js` changes), `node
  _tools/sitemap-lastmod.js --write` (dates for URLs already in the sitemap;
  it does not add new ones), then `node _tools/canonicalize-trailing-slash.js
  --write` (see "URL shape" above — cheap insurance, and a no-op if the new
  page was already written correctly). Finish with `node
  _tools/check-links.js` (needs `npm install --prefix _tools` once) — 0 broken
  refs is the bar.
- **There is no blog scheduler, and there never was one.** The only cron
  workflows are `bake-green-room.yml` (daily) and `site-health.yml` (Mondays);
  neither publishes anything. A batch of GEO posts was built on
  `claude/fatcity-404-errors-6t8n9z` in Aug 2026 as a **drip** — its commits say
  "pillar; drips live with post #5" — but the drip mechanism was *a person
  merging the next one*, and after post #4 nobody did. Three finished posts and
  two pillar pages sat unmerged for three weeks while the branch fell 115
  commits behind. Shipped 7 Sept 2026.
  **Do not merge a stale content branch to catch up.** Those page shells were
  cloned before the 28 Aug tracking work, so they carried **no GA4 and no
  Clarity at all**, plus a nav missing Free Song Lists and the All-Purpose
  Generator rename. Re-publish from the draft with `publish-post.js` instead, so
  the post inherits the current shell; then run `add-song-lists-nav.js`,
  `rename-generator2-nav.js` and `add-tracking.js` over any hand-carried page.
  Post #4 *was* merged from that branch and had been sitting live with a stale
  "Generator 2" nav item ever since — the nav tools are not in the weekly health
  check, so nothing caught it.
- **A pillar page must be linked FROM its cluster posts, not just to them.** The
  two guides (`trivia-night-guide.html`, `bingo-card-generator-guide.html`)
  linked down into their posts but only 3 of 13 posts linked back up, which is
  how a hub page ends up orphaned — reachable only from the sitemap, collecting
  no internal link equity. Fixed 11 Sept 2026: the trivia guide now has 6
  inbound posts and the generator guide 7. The sentence lives in **two** places
  on purpose, the draft (so it survives a re-publish) and
  **`_tools/add-pillar-uplinks.js`** (so it is on the live page without one).
  The tool places it at the end of the prose, which on the six blog posts means
  **before** the "Complete Your Night" CTA, not after the buy buttons.
- **`publish-post.js` on an EXISTING post is destructive. Do not "just
  re-publish" to add something.** Measured on a real post 11 Sept 2026: it
  regenerates the page from the Zoo Rock template and throws away everything
  added after publication. On the four GEO posts that is a hand-built
  `<!-- fce:faq -->` section, three of them carrying a bespoke inline SVG
  diagram, which no tool regenerates. It also resets `twitter:title` and
  `twitter:description` to the template's (the same bug fixed in
  `new-content-page.js` on 10 Sept, still live here) and resets the JSON-LD
  headline and `datePublished`, so a re-publish without `--date` also silently
  re-dates the post. Use it for NEW posts. To change a live one, use a targeted
  idempotent tool and update the draft alongside it.
- **Blog listing shells** (`category/`, `archives/`, `previous/N`, across
  `triviahostresources/` *and* the legacy `whatsnew|inspiration|blog|4` trees)
  must carry `noindex,follow` — `node _tools/noindex-blog-taxonomy.js --write`
  does all 247 of them. Legacy *post* duplicates are different: they get a
  `rel=canonical` to the live post and **no** noindex. Never both on one page —
  Google honours the noindex, drops the page, and the canonical never gets to
  pass its signals on.
- **Known landmine:** a staged/cloned product's buy button can inherit its
  *template's* live Lemon Squeezy link (real href, not hidden) if the new
  product has no `ls-links.js` entry yet — it'll look wired but charge for
  the wrong thing. `new-product.js` now resets it to the safe hidden/"contact
  us" state automatically, but always grep the rendered `ls-buy` href on
  anything just published or unstaged to be sure.
- `_tools/add-jsonld.js` also carries a **hand-maintained `MODIFIED` map**
  for blog `dateModified` — add a post's slug there only when its content is
  genuinely edited (title/meta/body), never in bulk. A modified date that
  doesn't reflect a real edit is a freshness signal Google discounts.

## The Song List Library (`/music-bingo-song-lists/`)
Shipped Aug 27 2026 — a hub plus one page per game pack, **50 packs / 1,674
songs**, every song list published in full and free. Built by
`_tools/build-song-library.js` from `_content/song-lists.json`; re-running
rebuilds every page from the JSON, so **edit the data, never the generated
HTML**.

- **What may be published: `song` and `by` only.** The puzzle-answer columns —
  Anagram, Antonym Clue, Acronym, Nickname, Soundalike Pair, Country — are
  stripped when the JSON is generated and must never reach a page. Those columns
  *are* the game. The song list satisfies the search; the clue stays with the
  product. Same rule as `add-tracklists.js`, and for the same reason.
- **The full callsheet PDFs still must never be committed.** This repo is
  public. `_content/song-lists.json` is the published excerpt, nothing more.
- Packs with no Artist column (TV Themes, Video Games) use their identifying
  column instead, and their JSON-LD omits `byArtist` rather than calling a show
  title an artist.
- **Sitemap entries are managed, unlike everywhere else on the site**: the tool
  owns a `<!-- fce:song-lists -->` block in `sitemap.xml` and replaces it
  wholesale. Fifty pages rebuilt from JSON is the case where the hand-add rule
  stops making sense. `sitemap-lastmod.js` is unaffected — it only refreshes
  dates on URLs already present.
- Order matters: **`build-song-library.js --write` first, then
  `add-jsonld.js --write`** — the build regenerates each page from the template
  shell, which drops any `fce:jsonld` block.
- Entry points, so the library can't end up orphaned the way the PDF did: the
  Trivia Store nav dropdown, `trivia-store.html` body copy, and a "See all N
  songs" link in every product page's sample tracklist (`add-tracklists.js`
  matches product→library on URL, falling back to an exact pack-name match;
  **never fuzzy-match** — an early attempt paired Countries with Halloween
  Party, which would have sent buyers to the wrong list).
- **`uploads/.../music-doboff-answer-sheet-anagrams.pdf` stays live — owner's
  decision, 27 Aug 2026. Don't delete it, and don't re-open the question.** The
  file publishes the Anagrams pack's *Anagram column* (the answers) and ranks at
  position 1 for ~91 clicks a quarter; it's the reason the library exists and
  also the one pack whose game is given away. The owner weighed that and chose
  to keep the ranking. `404.html` carries a dormant rule forwarding the URL to
  `/music-bingo-song-lists/anagrams/`, so removal stays a one-step option if
  they ever change their mind — but that is theirs to raise, not an agent's.

## Weekly health check (`.github/workflows/site-health.yml`)
Runs every tool in dry-run each Monday and **opens a GitHub issue if anything
drifted** — which reaches the owner by email and on a phone, with no laptop and
no sandbox. It closes the issue automatically when things are clean again.

- The signal it exists for: almost every tool bakes derived data into HTML, so a
  price changed in LemonSqueezy without re-running them leaves the site quoting a
  number the checkout won't honour. A drifted tool is that, caught in a week
  instead of by a customer.
- **If you add a tool to the loop, simulate a real drift and confirm it fires.**
  The first version of the matcher understood two output formats and silently
  missed a simulated price change in two of the three tools that should have
  caught it. A health check with blind spots is worse than none — it reads as an
  all-clear.
- `build-song-library.js` and `build-campaign-pages.js` regenerate
  unconditionally, so they report `(N would change)` against what's on disk
  rather than a write count. The library comparison strips the `fce:jsonld`
  block, because `add-jsonld.js` runs after it by design.
- **`build-store-menu` replaced the nav tools in the loop on 26 Dec 2026**; the
  history of why the nav is watched at all: **the ten nav tools went in** (7 Sept 2026), because nothing was
  watching the nav and a page cloned from an old shell silently keeps an old
  menu. Two live cases: post #4 sat three weeks with a pre-rename "Generator 2"
  item after being merged from a stale branch, and the two new pillar pages
  shipped with the over-optimised "Bingo Card Generator" anchor
  `vary-bcg-nav-anchor.js` exists to retire.
  They needed **three new matcher patterns** — `would update: *[1-9]`,
  `DRY RUN: [1-9][0-9]* files`, `files changed *: *[1-9]` — because the nav
  tools report in shapes the old regex missed: `would update: 2 page(s)` has a
  COLON where `would update [1-9]` expects a space. Adding the tools without
  those patterns would have read as an all-clear forever, which is the exact
  trap the rule above describes. All three were proved by reverting a real nav
  item on a real page and confirming the matcher fires, then goes quiet.
  **Grep the nav by the tool's own pattern, not by `>Label<`.** A menu label sits
  on its own line inside `<span class="wsite-menu-title">`, so `>Bingo Card
  Generator<` matches an `<h2>` heading in body copy and misses every nav item —
  it named the wrong two pages when this was being diagnosed.
- **Three tools joined 11 Sept 2026**, and all three were proved by simulating a
  real break and confirming the matcher fires, then goes quiet.
  `build-generator-links` and `add-product-gallery` report `would update: N`,
  already covered. `fix-product-divs` is checked by **exit status** alongside
  `check-value-stacks` and `check-tile-structure`, because an unbalanced page is
  a defect that is already live rather than a pending write. The gallery tool
  needed a **new matcher pattern** (`would (write|add|rewrite): *[1-9]`) and a
  change to the tool: a deleted thumbnail changes no HTML, so its page count
  alone read as an all-clear while the strip would have rendered a blank box.
  It now reports regenerated files separately. That is the same trap the rule
  above describes, hit for the third time.
- **CATALOGUE INVERSION is checked in the matcher; the seven-rung LADDER
  INVERSION is not.** That split was added 5 Sept 2026 so a known issue
  wouldn't train everyone to ignore the check — the narrower rung warning is
  the one that's allowed to sit inverted without paging anyone.
  `add-price-ladder.js` prints CATALOGUE INVERSION across **every** pack,
  including 2-, 4- and 6-packs that aren't rungs; it was a 4-pack that sat
  inverted for months while the rung table read clean, which is why both are
  checked now. **The matcher does NOT fire on the Holidays 6-pack** (p155,
  $57.56), despite what this file said between 9 and 16 Sept 2026:
  `add-price-ladder.js` classifies it as an accepted inversion and reports *"no
  NEW catalogue inversion (2 accepted, listed above)"*, which the matcher does
  not match. Confirmed 16 Sept 2026 against the full loop. A CATALOGUE INVERSION
  issue is therefore a genuinely new one and worth chasing. Don't "fix" an
  accepted inversion by reverting the price without checking first; if the ladder
  ever needs a true zero-inversion baseline again, that's a repricing decision,
  not a health-check bug.

## Sandbox gotcha (important for coding agents)
- This environment's egress proxy **blocks `api.cloudflare.com` and
  `*.workers.dev`** (403). So an agent here **cannot deploy to or fetch the
  Worker** — those steps happen in the owner's browser/Cloudflare dashboard.
  Don't try to route around it.
- The proxy also blocks **`www.fatcityentertainment.com` and
  `tooniebuckerooni.github.io`** — an agent here cannot fetch the live site
  either, even to verify a deploy. Verify instead via the GitHub Actions API:
  the built-in `pages-build-deployment` workflow run for the commit SHA now on
  `main` — `status: completed` + `conclusion: success` confirms that exact
  commit deployed. Since Pages serves this repo's files with no build step,
  local testing of that commit is equivalent to testing what's live.
- **Whenever a Worker code change needs to be pasted into the Cloudflare
  dashboard, always give the owner the GitHub link to the updated file**
  (e.g. `https://github.com/tooniebuckerooni/fat-city-entertainment/blob/main/tgp-ai-gateway/worker.js`
  — swap in `triv101-api/` or `greenroom-api/src/index.js` for those Workers)
  so they can open and copy it directly, in addition to summarizing the diff.
- **The git proxy blocks branch DELETION** (`git push origin --delete` returns
  HTTP 403, while ordinary pushes work). There is no GitHub MCP tool for it
  either. Stale branches have to be removed from the repo's Branches page in the
  browser, or with `git push origin --delete <branch>` from a normal machine.
  The 11 Sept 2026 backlog of 38 remote branches was cleared by 23 Sept, but it
  grew back: **47 remote branches on 4 Nov 2026**. Clearing them is an owner job in
  the browser.
- **Images the user pastes into chat are not reachable as files.** There's no
  path on disk to read or copy them from — ask for a URL or an upload
  (`_tools/` scripts take an `/uploads/...` path) instead of searching for it.

## Auditing this repo (what a `/state-of-site` pass gets wrong here)

The skill is generic; these four traps are specific to this site, and each one
produced a wrong answer on 11 Sept 2026 before being caught. Recorded here
because the skill itself lives outside the repo and its fixes do not travel.

- **Percent-decode sitemap URLs before comparing them to disk.** The four store
  files with `,`/`&` in their names are deliberately encoded (see "URL shape"),
  so a naive comparison reports four missing pages that are all present.
- **A green Monday health check is not proof of no drift.** The workflow is
  built to succeed *and* file a GitHub issue, because failing the job would only
  notify whoever pushed last. Read the open issues separately. Also check when
  the last run was: as of 11 Sept the most recent predated the 9 Sept repricing.
- **`data-id="NN"` matches a product's own page, not just a listing tile.**
  `#wsite-com-product-gen` carries it too, so counting tiles that way says every
  staged product has one. Match the tile class as well.
- **The Bingo Card Generator is a separate repo on a separate domain**
  (`tooniebuckerooni/bingocardgenerator2`), and a feature can be half-shipped
  across the two. The preload links were live here and dead there for a day.
  Check both deploy states, not just this one's.

## Planning docs
Trimmed periodically — retired once a doc's content is either done, or fully
superseded by what's actually in the repo. If you're looking for a doc this
file used to mention and it's gone, check `git log -- <filename>`; it was
retired on purpose, not lost.

- `MERGE-PLAN.md` — **read before touching any branch cut before 10 Nov 2026.**
  That day's nav nofollow and favicon change touched about 765 pages, so every
  older branch must merge `main` before running a tool. Lists every branch with
  unmerged work, the merge order, the one real overlap ahead (the Christmas hub
  spec), what is waiting on the owner, and the dated sitewide edits to come.
- `IMPLEMENTATION-BRIEF.md` — **start here for the fall 2026 pricing work and
  the 20 new pre-made trivia shows.** What is staged, what needs doing in
  LemonSqueezy and in what order, and the four decisions still open. The
  question content is kept privately (see `_content/trivia-shows/README.md`);
  `_tools/build-ls-callsheet.js` builds the per-product worksheet.
- `SEPT-10-PLAN.md` — the Back 2 School handover plan. **Partially executed as
  of 9 Sept 2026**: Phase 1 (end the sitewide promo) done — the popup and
  checkout auto-discount were pulled site-wide ahead of the plan's own Sept 10
  self-expiry, on the owner's explicit call to do it now rather than wait.
  Phase 3 (bundle compare-ats) done for p165, p166, p147, p168, **and p155
  Holidays** (added beyond the plan's original list, with a Generator-month
  perk bundled in — see the price-ladder note above for why that one's
  inverted on purpose). **Still open:** Phase 2 (the eight singles to $8.99,
  including the p81/One Hit Wonders 2-Pack decision), the other five bundle
  compare-ats (p101, p128, p127, p108, p162), Phase 4 (artwork), Phase 5 (the
  copy/CTA trim pass). Re-verify Phase 0's numbers before resuming — they were
  current 5 Sept, not 9 Sept.
- `ELECTION-PLAN.md` — the US midterms push (election night 3 Nov 2026).
  **Wound down 4 Nov** (owner: "minimal results. Remove it from main pages"):
  off the blog index and the sister homepage; the post and the play page stay
  live, retitled evergreen, for the next election. It was
  written 8 Oct on a side branch, built 26 Oct at its own recommendations (free
  card, free civics round, a post, no send of its own). Social copy is in
  section 4. Wind-down 6 Nov: retitle the post evergreen.
- `HOLIDAY-SALE-2026.md` — **start here for Halloween's last weeks through New
  Year's (written 9 Oct 2026).** The weekend LemonSqueezy checklist, the 16-code
  promo calendar with dates and scopes, the staged Christmas Complete Pack
  (p190) and p175 launch commands, the takedown calendar, and the handoff to the
  election promo (1 to 8 Nov is kept clear for it). Email drafts are in
  `_content/email-sends/holiday-2026.md`.
- `HALLOWEEN-PLAN.md` — **the Halloween 2026 push, written 10 Sept, worked
  again 11 Sept.** §11 is the four-line `?load=` handler the generator needs
  before the preload links do anything, and §12 is the autoload pricing move
  (music bingo singles to $16.99 *with a Day Pass*, piloted on p97 only, and
  why p103 must not move: it is the anchor every club compare-at is derived
  from). Original 10 Sept notes: Two items
  shipped that day (p174 into c40 Holidays plus a seasonal Halloween-first
  order to REVERT AFTER 1 NOV, and the indexable
  `/halloween-trivia-and-music-bingo.html` hub). Records why p97's poor Clarity
  score is **not** worth chasing (the page is 40 KB and 0.06 MB of images, so
  the score is small-sample noise, not weight), and carries a **blocker worth
  reading before any new Generator perk**: the live Generator 2.0 redemption
  codes sat in plaintext in tracked `_content/redemption-docs/make_pdfs.py`, in
  a public repo with `.nojekyll` on. **Resolved 10 Sept**: codes now load from
  untracked `redemption-codes.json`; the three old codes still need rotating.
- `IMAGE-OPTIMIZATION.md` — **the image runbook.** Audited 7 Sept 2026: 137 MB of
  uploads, 615 orphaned files (57.9 MB), and two category pages carrying 2.0 MB
  and 1.4 MB of images because tiles serve 1200px files into a 210px box. Says
  what is automated (webp twins, recompression — worth only ~0.1 MB) and what is
  **not** (resizing, which is the entire win), which 20 product images are too
  small to fix without new uploads, and why `add-lazy-images.js` must not be run.
- `TRIV101-POLISH.md` — the current backlog for the game, the survey stream,
  and Green Room next steps. Start here for "what's left."
- `POST-LAUNCH.md` — the marketing/catalog punch list: pricing decisions,
  the fall acquisition campaign, blog drafts, open product decisions.
- `SEO-HANDOFF.md` — the Aug 1 2026 GSC-audit-to-content-pass session: what
  shipped, what's still open (owner action needed), tooling bugs found.
- `HOLIDAY-PLAN.md` — the Aug 26 2026 revenue plan aimed at Christmas: the
  Song List Library funnel (50 callsheets → 50 pages), the AOV ladder, seasonal
  timing, and the email lever. **Start here for "what are we building next."**
- `EMAIL-CAMPAIGNS.md` — the `/go/<campaign>/` landing pages for the Sender
  sends, and the plan for narrowing a visual direction across four campaigns.
  Includes why that is explicitly *not* an A/B test at this traffic, and the
  results table to fill in as each send goes out.
- `SEO-CRAWL-HANDOFF.md` — the Aug 9 2026 crawl/indexation fix: why ~380 pages
  had two competing URLs, what got normalised, and the 16 pages Google is
  declining to index for **content** reasons that no amount of tooling fixes.
- `SEO-SNAPSHOTS.md` — dated log kept by the `/state-of-seo` skill, mainly for
  the backlink delta (new/lost links, DR trend) since a single Ahrefs pull
  can't show what changed. Baseline established 9 Sept 2026 via Ahrefs
  Webmaster Tools (DR 16, 461 referring domains) — the direct Ahrefs API/MCP
  connection is still plan-gated, AWT is the free manual workaround.
- `TRIVIA-SHOW-MAKER-HANDOFF.md` — the Trivia Show Maker: as of 2026-08-10 the
  app (`trivia-show-maker/`) and its AI backend (`tgp-ai-gateway/`) are
  sourced in **this** repo — `trivia-generator-pro` is retired, don't edit
  there.
- `HANDOFF.md` — durable tooling lessons-learned (real bugs found in the
  `_tools/` scripts, still applicable) and a couple of "known and deliberate"
  notes. Not a task list.
- `TRIVIA-STORE-NAV-HANDOFF.md` — the Aug 13 2026 category/nav rework: Eras
  and Virtual Events promoted into the store front, "Game Show" Trivia
  renamed to "Pre-made Trivia Shows", Hard Games unlinked as a category, and
  a new "Trivia Store" nav dropdown. All four follow-up items (c6 H1 rewrite,
  Blog dropdown dropped, Bingo Card Maker dropdown built,
  `image-seo-audit-products` branch confirmed redundant) were resolved the
  same morning — see the doc for the full record.
- `GREENROOM-PLAN.md` / `README-greenroom.md` — see "The Green Room" above.

## Skills (`.claude/skills/`)
- **`pricing-strategy`** — anything a customer pays or sees as a price.
- **`seasonal-push`** (added 11 Sept 2026) — the whole shape of a Halloween /
  Christmas / Valentine's push: the bundle, the seasonal category order, the
  indexable hub, the nav item, the banner, the perk badge, the Generator
  preload link and the redemption PDF, in the order that keeps each step true.
  Written from the Halloween 2026 run, so it carries that run's mistakes:
  the orphaned hub, the stale price in prose, the 98-cent saving, the watermark
  that makes an autoload worthless without a pass, and the rule that **a
  seasonal edit's takedown is proved before the thing goes up**.

## Refreshed product pages (Jan 2027)
Dusty asked for the pitch decks' pictures and words on the product pages, built
around the guests. First batch: St. Patrick's Day, Golden Oldies, Gold Club, the
music bingo cards page and the "how to run a night" post.

- **`_content/product-stories.json` + `_tools/refresh-product-pages.js`** own the
  short description, the lead picture (add `--tiles` for listings and sitemap), the
  title and description, and the `<!-- fce:story -->` block. Add a product to the
  JSON, run with `--write`. Price, buy button, h1 and tracklist are never touched.
- **`_content/pages/musicdoboffbingocards.html` + `_tools/refresh-cards-page.js`**
  own the body of that page. Its questions still come from `add-page-copy.js`.
- The 3D pictures show real cards: the squares are copied from the store's own
  sample images. Keep it that way, and never show cards a buyer doesn't get yet.
- `dated` lines name this year's weekday. Check them every January.
- `add-jsonld.js --write` also rewrites about 70 unrelated pages (their schema had
  drifted). Commit only the pages you meant to change, or do that sweep by itself.
- Christmas Party (p103) stays out of all this: it sells, leave it alone.
