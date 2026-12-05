# Changelog

All notable changes to **PosterBoxd** are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

> **v1.7.0** (2026-12-05) shipped the editor, review and search fixes below to `main`. Still preview-only: the redesigned Home (floating posters, Christmas edition), For you, the floating nav, the new splash and the In Theaters reel.

### Redesign
- **Floating Posters Drift Freely, Decoration Only**: every poster now wanders on its own slow, curving path (near ones faster), turns slowly and wraps round to the other side when it floats off screen, passing behind the P and the search box. Tapping, captions, hover highlights and the "Drag to explore · Tap a poster to open it" line are gone. Dragging, the mouse, tilt and the idle sway still turn the scene; with Reduce Motion the posters stay still.
- **Home Field for Everyone**: the floating posters are now this week's trending and in-theaters films for every visitor, with or without a Letterboxd profile (your diary stays in For You). Tapping one starts a poster for that film.
- **Gyro Sync**: tilting the phone turns the scene, measured from however you are holding it (the neutral pose re-centres slowly), on top of dragging, in portrait or landscape. iPhones ask once for motion access on the first tap on Home; a "Don't allow" is remembered and never asked again.
- **Home Field Matches the Reference**: a black tint over every poster (darker toward the bottom), rounded posters with a faint edge and a deep shadow, a navy-to-black radial backdrop, a dark focus vignette between the posters and the search, 64 specks of dust drifting upward (replacing the star layers and bokeh circles), lighter film grain, and the reference's frosted search bar with a glow that brightens on focus. Hovering or pressing a sharp poster lifts its tint and shows its title, year and your rating. A hint under the search says "Drag to explore · Tap a poster to open it".
- **Home Field Camera** (ideas from a 3D poster explorer you shared): drag the background to orbit the scene and it keeps gliding after you let go, easing on a spring; the mouse steers it on hover and tilting an Android phone steers it too; after a few idle seconds it sways gently by itself. Tap a sharp poster to open that diary entry's poster. Posters turn slightly toward the centre so the field reads as one space; blur now follows each poster's distance from the focal plane; posters fade in one after another; a faint film grain sits on top. The camera loop runs only while Home is on screen.
- **Home Field, Reference Look in Real 3D**: the posters now form a 3D scene focused on the search box. A few big posters sit at the corners close to the lens, half off screen and heavily blurred; sharp posters gather around the search box, tilted in 3D with a thin print edge; small soft ones sit far behind, with bokeh circles and dust drifting between, on a charcoal background with a vignette. Each poster sits at its own depth, and the whole scene turns with your finger, the mouse or tilting the phone, so near posters sweep across far ones. At rest nothing sharp overlaps or covers the P, the search box or the nav. The search box is glass with a glowing light edge and the magnifier on the left.
- **Home Is Just the P, the Search and the Nav**: the wordmark, Recents and In Theaters left Home; it fits one screen with no footer.
- **For You Tab** (film icon in the nav): Recents from your Letterboxd diary and the In Theaters reel.
- **Floating Posters Over Running Stars**: once a Letterboxd profile is set in For You, Home's background fills with your diary's posters floating in depth (far ones small and soft, middle sharp, a few near ones large and blurred at the sides), over three layers of stars drifting at different speeds. Sharp posters keep clear of the P and the search; the search is frosted glass. A new arrangement and poster order on every visit; the field follows your finger, the mouse, or tilting the phone (Android), with near posters moving most. Still with Reduce Motion. Without a profile Home stays plain black.
- **Brief Loading**: the splash now waits for your diary and the first background posters (4.5s at most), so Home appears complete instead of filling in.
- **Home Logo** (sketch, round 2): the film-hole P on top, POSTER in solid Anton beneath it, BOXD drawn in outline with a square O.
- **No Top Bar on Review and History** either; a small history count now sits on the History icon in the floating nav.
- **Like Is Just a Heart** beside the rating (orange when liked).
- **posterboxd.com Watermark**: faint, in the margin of every design (below the safe zone on 9:16; at the bottom edge on other sizes), in black or white depending on what is under it.
- **Verdict Tape Punchline Font** (Details): Anton, Bebas, Archivo, Marker, Syne or Serif; remembered and saved with History.
- **Receipt Is All Black and White**: the Letterboxd dots, emoji, like heart and QR code lose their colour.
- **Archive Stub QR Code** prints at the end of the barcode row, and the review uses the full width. **Spatial Window's QR code** sits at the foot of the cast sidebar under "Full review", instead of being squeezed beside the score.
- **Splash**: the P punches its five film holes one by one over a thin progress bar, about a second on every launch. It no longer waits for the In Theaters reel, which fills in by itself.
- **Home**: no top bar. A POSTER/BOXD wordmark (Anton, the P drawn with film holes), a single search pill with a round search button, then Recents and In Theaters rows.
- **Floating Icon Nav**: Search, Review, Studio, History in a floating pill; an Install button joins it only when the app is not installed and can be (Android/Chrome prompt, or iOS Safari). The header's install button is gone. On desktop the pill shows on Home, which has no top bar.
- **Style Order**: Vintage Ticket, Editorial, Receipt, Billboard, Verdict Tape, Glass Player, Spatial Window, Criterion, then the rest. New posters open in Vintage Ticket.
- **Marquee Style Removed** (renderer, its title-style setting, and its settings entries). History entries saved in Marquee open in the current style.
- **Style Picker**: the ends of the tray fade to black under a blur where more styles continue, and Random is a pill under the tray.

### Fixed
- **Search Box Vanished on iPhone When Tapped**: Safari scrolls the page up for the keyboard instead of shrinking it, so the search box (moved to the top for search mode) ended up off screen. While searching, that scroll is undone and the box is pinned to the top of the visible area, following it as the keyboard slides up.
- **Light Box Behind the P on Home**: the P no longer reacts to touch (no Android tap highlight; drags starting on it move the posters), its blurred drop shadow is gone, and its film holes are real cut-outs instead of black squares.
- **Home Jumped and Reshuffled When Searching**: opening the keyboard resized the page, which re-laid out the floating posters (they vanished and came back in a new arrangement, twice), and the search box snapped up and back. The posters now re-lay out only when the width changes (rotation), keeping their size and drift through the keyboard; the search box glides to the top and back (the return waits for the keyboard to finish closing, so it moves once); the P fades; the bottom nav slides away and back.
- **Saving From Move Captured the Editing Guides**: the exported image included the safe-zone bands and the Move selection boxes. In Move the header button now reads "Done" and takes you back to the tool you were using, and every export (Save, Copy, Share) is drawn clean whatever is open, then the guides come back on screen.
- **Search Hidden Behind the Keyboard on Home**: Home is one fixed screen with the P and search centred, so on a phone the keyboard covered the search box and its results. While you type, or while results are open, the P now steps aside and the search box moves to the top, the results fill the space above the keyboard, and the bottom nav hides until the keyboard closes; afterwards it all returns to the centre. The page also tells Android Chrome to shrink its visible height for the keyboard (`interactive-widget=resizes-content`).
- **Adjust Tabs Ran Off the Screen, and ↕ Showed as an Emoji on iPhone**: the tabs are now Light, Art, Text and two arrow icons (inline SVG drawings, so no phone can turn them into emoji), with Reset as a round icon at the end; the row fits a phone screen.
- **Photo Position Did Nothing in Swiss Grid** (and only worked in 10 of 21 styles): when a photo's shape nearly matches its frame there was nothing to slide, so the sliders were measured as doing nothing and hidden. Moving the slider now zooms the photo in a little as it goes (up to 25% at either end), so there is always room to move both ways; at the centred default posters look exactly as before. Editorial's full-bleed photo follows the position too. Photo position now works, and shows, in all 21 styles. The two position sliders have their own arrow icons.
- **Search Missed Films Like "Dude" (2025, Tamil)**: movie and TV results were merged by worldwide popularity and cut to 6, so an exact match from a smaller film industry could drop below bigger titles with similar names. Results are now ranked by exact or starting title match, TMDB's own relevance order, films in your region's languages (e.g. Tamil, Hindi, Telugu, Malayalam, Kannada in India), and a year if you add one ("Dude 2025" or "Dude (2025)"); popularity only breaks ties. Up to 10 results, each showing its language when it is not English. Titles that end in a number ("Wonder Woman 1984") still work.
- **Search Results Could Not Be Closed**: tapping outside never closed them on Home (the check covered the whole page). They now close on a tap outside the search box, the × in the results, or Escape, and reopen when you tap back into a search you already ran. A × in the search box clears it.
- **Green Ring Inside the Home Search Box** on focus is gone; the box's own edge brightens instead.
- **Floating Posters Overlapping and Under the Nav**: posters are now packed biggest first with a small gap and never overlap each other, the P, the search box or the bottom nav (they used to stack, sit blurred behind the P, and peek out under the nav). The large blurred near layer is gone; three sizes remain (a few large sharp, many mid sharp, small soft far ones), more of them. The layout is measured against Home's real P and search box (also after a rotation or when coming back from For you), and each poster's 3D tilt is local so it no longer shifts posters off-centre.
- **Home Could Scroll on Android**: the page used 100vh, which in Chrome on Android is the height without the address bar, so it was always taller than the screen. It now uses the visible height (dvh), and Home can't scroll at all.
- **For You Footer Below the Fold**: posters in For You size to the screen height and the footer is one compact line, so both rows and the footer fit without scrolling (checked at 360×640, 390×844 and 412×780).
- **Letterboxd Footer Switch Frozen for Other Reviews**: the Letterboxd mark only shows on reviews imported from Letterboxd, so for a TMDB title the switch is now locked (shown off, with a lock) instead of toggling nothing.
- **Footer Spacing** in 70s Retro (frame ended 8px above the footer row), Vintage Ticket (the details line touched the footer) and Polaroid (credits strip close to the footer, empty band above it; the review now sits a third of the way down the free space).
- **Watched Date Box Overflowing on iOS**: Safari gives date inputs an intrinsic width; it now fits its column.
- **Home Scrolled Into an Empty Band**: Home, Review and History reserved space for the floating nav twice (the view and the footer).
- **Page Freezing After Leaving Home**: the In Theaters reel kept running while Home was hidden; its cards then measured 0px, so it deleted and re-added cards every frame (about 2,400 a second in testing) and ran through every TMDB page. Tapping the logo or searching (anything that left Home) froze the page. The reel now stops while hidden or in a background tab and resumes when shown, and reads at most 5 pages (100 films).
- **Reel Could Not Be Swiped Back**: cards that had left on the left were gone, so a swipe to the right stopped at once. They are now kept and come back when you swipe right, back to the first film.
- **Reel Running Away While Dragged**: a card recycled during a drag was added back on the next finger move, so the reel jumped a card per frame. Drags now move by the finger's change only.
- **Search Results**: an older, slower search can no longer replace a newer one's results; titles and overviews are escaped.
- **Sideways Scroll on Desktop** from the rating slider's default margin.
- **Contact Sheet Frames**: all three frames showed the same still; they now use the film's next backdrops (loaded on demand), falling back to crops of one image when there is only one.
- **Style Arrows Covering the Poster** on phones (e.g. the end of a 1:1 quote): hidden on touch screens, where you swipe the poster or use the style tray.
- **Blur and Tints on iPhone**: iPhone Safari has no canvas `ctx.filter`, so every blur, brightness, contrast, saturation and sepia effect (23 places: frosted glass panels, blurred backdrops, the brightness slider) was silently skipped there while Android looked right. New `src/rendering/canvas-filter-fallback.js`, installed at startup only when `ctx.filter` is missing, applies those filters to `drawImage()`: blur by GPU downscale/upscale, colour with the CSS filter formulas, cached per image and setting; `save()`/`restore()` carry the filter as natively. In a Safari simulation (Chromium with `ctx.filter` removed) the fixed render matches Chromium's own to within film-grain noise on all six filter-heavy styles checked.
- **Empty Bottom Third on Classic**: Classic placed everything from the top, so a short review left a large gap above the footer. It now lays the content out off-screen first and centres the block in the space above the footer (Move & Resize outlines follow).
- **Doubled Quote Marks**: reviews that already started with `"` showed as `“"…`. New `wrapQuote()` (all 16 quote styles) drops quotes around the whole review and turns inner double quotes into single curly quotes: `"Don't worry." Great.` → “‘Don't worry.’ Great.”
: the service worker served the app's own scripts and styles cache-first (stale-while-revalidate) while loading the page HTML fresh, so the first visit after a deploy mixed new markup with the old stylesheet (seen as an unstyled Recents section and the old search box). The app's own files are now network-first with the cache as the offline fallback; only CDN fonts, libraries and images stay stale-while-revalidate. Checked with a real service worker: the first load after a deploy gets the new CSS, and the app still opens offline.

### Changed
- **Home Search Placeholder** reads "What did you watch?" (screen readers still hear that it takes a title or a Letterboxd link).
- **Artwork Shows Only the Images the Style Uses**: the Poster, Backdrop and Title logo tabs appear only for styles that draw that image (measured per style by swapping each image and checking the poster changes). For example Receipt and Criterion show only Backdrop, Editorial shows Poster and Title logo, Classic shows Poster and Backdrop.
- **TMDB Requests**: repeated requests within 10 minutes (reopening a film, the same search) come from memory, identical requests in flight share one fetch, and a request gives up after 15s.
- **Size Menu (and every segmented control) Broken**: a stray `}` in styles.css, added with the tray-thumbnail change, made the browser drop the segmented-control rules, so 9:16 / 4:5 / 1:1 / 2:3 stacked vertically and pushed the safe-zone switch out of view.
- **Styles Ordered Best-First**, and new posters open in Spatial Window.
- **Bigger Style Thumbnails on Phones**: they fill the tray's height instead of leaving an empty band below.
- **Each Style Shows Only Its Own Settings**: every setting was changed alone on all 22 styles and the pixels compared; `STYLE_SETTINGS` (constants.js) lists where each visibly changes the poster, and the editor hides the rest (`data-setting` on each control, `src/ui/style-settings.js`). Before, all 17 controls showed for every style even where they did nothing (e.g. Brightness in 8 styles, Vignette in 13, Crop Y in 18).
- **Removed Blur**: it changed at most 3% of any poster (0% in 15 styles), because backdrops are already dimmed and faded.
- **Crop X / Crop Y → Photo position**: one control, shown only in styles where moving the photo inside its frame does something, and only for the axis that works there.
- **One Export Button on Phones**: Share was removed (on phones Save already opens the share sheet with Save Image, Instagram and Messages); Copy shows only with a mouse.
- **Verdict Tape Font**: the Brutalist tape now sets the review in Anton, a heavy condensed poster face (larger sizes, still fits long reviews). Anton is preloaded at startup because canvas-only fonts are not loaded by `document.fonts.ready`.
- **QR Code Only Where It Belongs**: the review QR code is drawn only in styles where it is part of the object (Ticket, VIP Pass, Receipt, Contact Sheet, Swiss Grid, Archive Stub, Spatial Window, Glass Stack, Split Spread; `QR_CODE_ARCHETYPES`). In Vintage Ticket, Editorial, Polaroid, Criterion, Big Score, Verdict Tape, Glass Player, Billboard and Archive Pass it floated loose or collided (Criterion's footer, Archive Pass's image), so those layouts now use the space instead; the QR switch says "Not shown in this style" there.

### Added
- **Christmas Edition** (1 December to 6 January, automatically): Home shows the festive P (Santa hat, snow on top, holly, glowing film holes) and snow falls in front of the floating posters: soft flakes of three sizes, the nearer ones bigger and faster, each swaying as it falls. Off with Reduce Motion; `?xmas=1` / `?xmas=0` forces it on or off for testing.
- **Choose Each Contact Sheet Frame**: Artwork › Backdrop now has a Frame 1 / 2 / 3 selector for Contact Sheet. Pick a frame, then tap any image to put it in that frame (frame 1 is the main backdrop). Frames you leave alone are filled automatically and never repeat an image already used by another frame; "Auto" hands frames 2 and 3 back to automatic. Saved in History; a new film starts on automatic.
- **In Theaters Reel** (Home): the five now-playing title chips are now a slow, endless reel of poster cards. Cards leaving on the left are dropped and new films join on the right, fetching further TMDB pages as it runs low and starting over after the last one. Hover or press pauses it, it can be dragged, a tap opens the film; with Reduce Motion it is a plain sideways-scrolling row, and it pauses while off screen.
- **Show on Poster** (Details): switch the rating, director, cast, genre, runtime and format badge on or off. Each style lists only the switches that change it (Big Score and Receipt keep their rating: it is the design). Remembered across posters and saved in History. Where a hidden element leaves a gap, the style fills it (Glass Stack shows when you logged it, Contact Sheet the release year, Ticket's serial line drops the score).
- **Accent Colour** (Colour): Auto (from the artwork), one of the sampled colours, or any custom colour, replacing the five editable swatches. Saved in History; a new film starts on Auto.
- **Each Style Keeps Its Own Look**: brightness, art size, text size and vignette are remembered per style, so tuning one no longer changes the others. Reset now resets just this style.
- **Random Style** button at the start of the style tray.
- **Cast and Crew Photos**: Spatial Glass Window, Glass Widget Stack and Split-Tone Spread show TMDB headshots in their people avatars (initials only when TMDB has no photo). Photo URLs are kept per title (`state.peoplePhotoUrls`) and saved in History.

---

## [v1.6.0] - 2026-12-04

First release to `main` since v1.5.0; it also contains v1.5.1–v1.5.4 below, which were only on `preview`.

### Added
- **Letterboxd Route on the Worker** (`/api/letterboxd?url=`): PosterBoxd's own Cloudflare Worker fetches review pages, so imports no longer depend on free CORS proxies (still used as a fallback, then microlink and Jina). Only `letterboxd.com/<user>/film/<slug>/` pages and `boxd.it` links are allowed; challenge pages are rejected; responses are cached for 10 minutes so an edited rating shows up soon. The local dev server serves the same route.
- **Long Reviews Fit**: quotes are fitted with `fitQuoteLines()` (in `primitives.js`): the whole quote at the style's own size if it fits, otherwise a little smaller (down to 75%) and, where the style has room, up to two extra lines, before anything is cut. Short quotes render exactly as before (pixel-checked on all 11 quote styles). A Letterboxd review of up to 280 characters is imported whole as the quote instead of first-sentence-plus-small-print (reported on r/Letterboxd).
- **Recents from @username** (Home): enter your Letterboxd username once and Home shows your 12 latest diary entries as poster cards (rating, like, review marker). Tapping one builds its poster straight from your profile's RSS feed (rating locked, review, watched date, Letterboxd poster) and matches TMDB artwork by the feed's TMDB id. The username is remembered separately from the one on imported reviews, and is only saved once its feed loads. New Worker route `/api/letterboxd/rss?user=` (valid usernames only, 10-minute cache), also in the dev server; public CORS proxies are the fallback.
- **Tests** (`tests/`): parser and proxy allow-list unit tests, and a Playwright smoke test at 320px, 390px and desktop; run in GitHub Actions on `main`, `preview` and pull requests.

### Changed
- **Your Rating Starts Unrated**: title search and TV episodes no longer pre-fill TMDB's audience average as "your rating".
- **Agent Rules**: version bumps happen per release (merging `preview` into `main`), not per change; `sw.js` `CACHE_NAME` is now part of the bump.

### Fixed
- **Search Box Outlines**: typing in the search box drew three outlines at once (the card's green border, the input's own grey box with a green border from the generic field style, and the global keyboard focus ring). The input inside the search pill now has no box or ring of its own; only the pill's border turns green. Shorter placeholder ("Search or paste link") so it isn't cut off on phones.
- **Review Pills on Phones**: an old `pointer: coarse` rule stretched the Review screen's pills to 40px tall (the round × buttons became ovals). They keep their size and get an invisible 40px tap area instead.

---

## [v1.5.4] - 2026-12-04

### Changed
- **Review Field Headers**: every field on the Review screen uses one header pattern (`.field-head`, `.field-label`, `.field-actions`): label on the left, one-line action pills on the right. On narrow phones the actions wrap to their own row instead of squeezing ("Smart Line", "Clear" and "92 / 220" used to wrap inside their own boxes).
- **Clear Buttons**: icon-only × circles (28px, with a 40px tap area and aria-labels) for the rating, one-line and detailed review. When the rating comes from Letterboxd, its Clear is hidden and the "From Letterboxd" badge shows instead.
- **Counters** sit under each text box, aligned right.
- **Rating Value** sits next to the stars as "4.0" (the ★ was redundant); the Like button drops its label below 380px so the star row stays on one line.
- **"Show on Poster"** is now a compact switch labelled "On poster".
- **Section Labels**: Format, Watched at, Username and Watched date use the same label style; "optional"/"auto-detected" hints show on desktop and are dropped on phones.

---

## [v1.5.3] - 2026-12-04

### Fixed
- **Footer Behind the Tab Bar** (mobile): the version badge, GitHub link and TMDB credit sat under the bottom tab bar on every screen. The footer's bottom padding lost to Tailwind's `py-3` class (a class outranks `body > footer`); it now uses `!important`.
- **Review Text Cut Off**: the one-line and detailed review boxes now grow to fit their text (the detailed box stops at 18rem and scrolls), including text filled in by Smart Line or a Letterboxd import.
- **Studio Tool Bar Overflow** (small phones): all seven tools share the width; at 320px Move was off-screen and Details was cut in half.
- **Empty What's New Icon**: `fa-sparkles` is a Font Awesome Pro icon; replaced with `fa-wand-magic-sparkles`.

### Changed
- **Studio Panels**: top-aligned, so controls no longer jump up and down between tools, and the last rows fade when a panel has more below.
- **Wording**: the rating lock badge says "From Letterboxd" (was "Locked from Review"); the clear-rating button says "Clear" (was "0★"); Letterboxd results say "Tap to build poster" (was "Click to select & build poster" with a mouse-pointer icon).
- **Style Names**: the Studio title uses the same name as the style tray (e.g. "Vintage Ticket", not "Floating Vintage Ticket").

---

## [v1.5.2] - 2026-12-04

### Changed
- **Loader**: the Font Awesome spinners (splash screen, studio overlay, Letterboxd fetch banner, search results) are now a pure-CSS three-dot wave in orange, green and blue (`.pb-loader`, `.pb-loader--lg`). It falls back to a gentle fade when reduced motion is on.
- **Switches**: the knob slides with a spring, stretches while pressed (as on iOS), shows a focus ring for keyboard users, and dims when disabled. They look the same at rest.

---

## [v1.5.1] - 2026-12-04

### Fixed
- **Wrong Imported Ratings** (reported on r/Letterboxd): ratings from Letterboxd reviews were often 5★. When a public CORS proxy returned a Cloudflare challenge instead of the review, the page was accepted, parsed to an empty title, and the URL-slug fallback reused the previous poster's rating (the startup demo posters are 5★). The rating was then locked, so it could not be corrected.
- **Rating Not Updating** after changing it on Letterboxd: same cause as above.

### Changed
- **Rating Parser** (`src/services/letterboxd.js`): reads the reviewer's rating from `twitter:data2`, then the `og:title` stars, then the review's own glyph, then legacy `rated-N` markup. It never reads the hidden sprite of all ten rating glyphs on every page. New exports: `parseStarRating`, `parseRatingFromReviewTitle`, `extractRatingFromReviewDocument`, `isLetterboxdReviewHtml`.
- **Proxy Validation**: proxy responses must look like a Letterboxd page; challenge and error pages move on to the next proxy, then to microlink and Jina.
- **Rating Lock**: a Letterboxd import locks the rating only when it was actually read (`state.isRatingLocked`). Otherwise the import says so and the rating stays editable. History entries saved before v1.5.1 are editable.

---

## [v1.5.0] - 2026-11-12

### Added
- **iOS-Style Poster Editor**: The studio is now a full-screen editor with the poster pinned on top and one tool panel underneath (Style, Size, Artwork, Colour, Adjust, Details, Move). The page no longer scrolls while editing; on desktop the tools become a right-hand inspector.
- **Live Style Thumbnails**: Every style button shows a miniature of the current poster rendered in that style.
- **11 New Poster Styles (22 total)**: `brutalist`, `contactsheet`, `glassplayer`, `receipt`, `swissgrid`, `billboard`, `archivestub`, `spatial`, `glassstack`, `splitspread` and `archivepass`, ported from the DOM prototype to Canvas 2D with safe-zone support and movable groups.
- **Square 1:1 Canvas** (1080×1080) alongside 9:16, 4:5 and 2:3. The detailed review is hidden at 1:1.
- **Swipe to Change Style** on the poster, an ambient stage glow tinted from the palette, and the canvas ratio in the export filename.
- **Local Dev Server** (`scripts/dev-server.mjs`): serves the app and proxies TMDB using a key in the git-ignored `.env.local`.

### Changed
- **Interface Restyle**: iOS system colours and font, grouped cards, switches instead of checkboxes, white-knob sliders with a filled track, and a full-width tab bar (Search, Review, Studio, History).
- **Save on iOS** opens the share sheet ("Save Image") because blob downloads are unreliable in an installed web app.
- **Move & Resize** is now the Move tool: opening it enables dragging, leaving it disables it.

### Fixed
- **Notch Overlap**: the header pads for the safe area when installed (`viewport-fit=cover`).
- **Drag Positions Not Saved**: a duplicate release handler cleared the drag before it was persisted.
- **Scroll Trap in Move Mode**: touching empty poster area no longer blocks page scrolling; `touchcancel` now releases a stuck drag.
- **iOS Zoom on Focus** for the review-limit number field, and the update banner no longer covers the navigation.

---

## [v1.4.0] - 2026-11-09

### Added
- **Instagram Story Safe Zone Enforcement**: All 11 poster layouts (`floatingticket`, `classic`, `editorial`, `polaroid`, `criterion`, `ticket`, `iosglass`, `scoreboard`, `retro`, `marquee`, and `vippass`) now automatically constrain their content to the centered 1080×1610 px safe area (`Y = 155` to `Y = 1765`) in 9:16 aspect ratio, preventing profile headers and action bars from obscuring poster elements.
- **Story Safe Zone Canvas Guide Overlay**: Added a dedicated toolbar button and guide toggle to display top/bottom danger zones and safe boundary guides during live preview and interactive Move & Resize editing.
- **AI Agent Indexing & Architectural Standards**: Added comprehensive AI developer documentation and IDE settings (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `llms.txt`, and `jsconfig.json`).

### Changed
- **Footer Branding Safe Clamping**: `drawFooterBrand` now automatically clamps to `Y = 1755` when rendering at 9:16 (`1080 × 1920`) to prevent cutoffs on mobile story viewers.
- **Development Workflow Rule**: Established rule requiring automatic semantic version bumps, release notes updates in `src/constants.js` and `CHANGELOG.md`, and clean commits on every iteration.

---

## [v1.3.9] - 2026-10-26

### Changed
- **Responsive Layout**: Improved narrow-header behavior, mobile content safe spacing, and poster preview sizing across short and tall viewports.
- **Desktop Preview Positioning**: Corrected sticky preview offsets relative to the header and disabled sticky positioning on short desktop screens where it constrains the workspace.
- **History Scrolling**: Removed the nested fixed-height history scroller in favor of natural page scrolling.
- **Accessibility Polish**: Restored browser zoom support, added consistent visible focus rings, and respected reduced-motion preferences.

## [v1.3.8] - 2026-10-25

### Changed
- **Hosted TMDB Only**: Removed the browser TMDB API-key button, modal, status indicator, and fallback credential path. The main runtime now uses the hosted Cloudflare Worker proxy exclusively.
- **Archived No-API Mode**: Moved the experimental public-page scraper and its search-ranking helper to `src/archive/no-api/`; they are no longer imported by the application.
- **Unified Enrichment**: Letterboxd imports and title searches now use the same proxy-backed TMDB JSON flow.

---

## [v1.3.7] - 2026-10-25

### Changed
- **Per-Design Live Poster Defaults**: Set the Detailed Review output defaults to 350, 350, 350, 770, 450, 500, 500, 500, 500, 280, and 750 characters for designs 1–11 respectively.
- **Independent Customization**: Changing the live poster limit now stores the value for the active design instead of applying one global value to every design.
- **Design 12 Reservation**: Added the requested 350-character default to the design-limit registry for the next poster renderer; the current app still contains 11 actual poster renderers.

---

## [v1.3.6] - 2026-10-25

### Changed
- **Letterboxd URL Flow**: Only direct Letterboxd URL fetches open Poster Studio immediately after loading; title searches and raw JSON retain their existing review flow.
- **Desktop Navigation**: Replaced the desktop breadcrumb row with persistent icon tabs for Home, Review Form, Poster Studio, and History.
- **Desktop Preview Fit**: Constrained the live poster stage to the available viewport height so the complete poster is visible without page scrolling.
- **Review Callout**: Changed the long Letterboxd label to italic `more on` text followed by a tiny Letterboxd mark.

---

## [v1.3.5] - 2026-10-25

### Changed
- **Live Poster Output Control**: Removed the per-design detailed-review line caps. The exact poster output limit now comes from the shared renderer and can be entered directly up to 10,000 characters.
- **Callout Rendering**: Removed the distracting green glow and switched the callout to a compact display treatment.
- **Letterboxd Callout**: Replaced the long green label with an italic `more on` treatment followed by a tiny Letterboxd mark.
- **Title Fitting**: Long titles now continue shrinking below the previous 24px floor; Polaroid titles can use three lines and Marquee bulb mode no longer silently falls back for long titles.
- **Search-to-Studio Flow**: Letterboxd result cards resolve a poster thumbnail when possible, then open Poster Studio through a loading transition after selection.

---

## [v1.3.4] - 2026-10-25

### Changed
- **Live Poster Review Limit**: The extended-review slider now controls how much Detailed Review / Notes text is rendered on the live poster. It no longer truncates the editing field or limits what can be typed.
- **Poster Truncation**: The selected output limit is applied by the shared poster text renderer, while the `Full review on Letterboxd profile` callout remains visible when the output is shortened.

---

## [v1.3.3] - 2026-10-25

### Added
- **Live Poster Review Limit Slider**: Added a Settings control for choosing how many Detailed Review / Notes characters appear on the live poster, from 220 to 2,000 characters, persisted locally between sessions. The input itself is not truncated.
- **What's New Menu**: The clickable version badge now opens a current-release panel with the active version highlighted and a direct link to the full changelog.
- **Startup Recovery**: The splash screen now has a font-loading timeout and startup recovery path so a slow font or network failure cannot leave the app stuck indefinitely.

### Changed
- **Letterboxd Profile Callout**: `Full review on Letterboxd profile` now renders as bold, green, and visually distinct from the surrounding extended review text in every poster design.
- **Design 1 Background Fade**: Extended the background image under the full poster and strengthened the lower black fade to eliminate the visible photo cutoff.
- **Design 4 Extended Review**: Increased the available extended-review lines for the Polaroid design.

---

## [v1.3.2] - 2026-10-25

### Added
- **Longer Reviews for Designs 4, 7, and 11**: Raised the review character limit to 500 for Polaroid Gallery Frame, Apple iOS Glass Card, and VIP Screening Pass, with expanded canvas line capacity to use the available space.

### Changed
- **Letterboxd Review Text Placement**: Imports now place only the first sentence in the One-Liner and move the remaining review text to Detailed Review.
- **No-API Letterboxd Metadata**: URL imports now retain Letterboxd-sourced director, writer, cast, genre, and runtime details through the TMDb matching and fallback flow.

### Fixed
- **Letterboxd Import History Error**: Added the missing history recorder import that caused `recordCurrentFetchToHistory is not defined` after a Letterboxd import.

---

## [v1.3.1] - 2026-10-24

### Added
- **Experimental No-API TMDB Search**: Users can now search movies and TV series directly in the browser without requiring a TMDb API key. Powered by a multi-proxy fallback rotation engine (`https://cors.tyxc.org/`, `https://proxy.cors.dev/`, `https://r.jina.ai/`, `https://test.cors.workers.dev/`) with client-side response validation, 15-minute caching, and public-page HTML/Markdown parsing.
- **Fuzzy Title Matching & Query Fallbacks (`search-logic.js`)**: Pure, UI-independent algorithmic module providing Levenshtein edit distance, token-level scoring, and fallback search query ranking to find close matches for misspellings.
- **Poster Footer Multi-Select Choice Chips**: Choice chips in Poster Studio settings allowing users to independently toggle footer elements drawn on canvas (`@Username`, `PosterBoxd`, `Letterboxd`, `Venue / Logged`).
- **Marquee Segmented Title Mode Switcher**: Replaced the single checkbox with a 3-way segmented switch (`| Normal text | Bulb | Logo artwork |`) for Design 10 (Marquee).
- **Progressive Web App (PWA) Support**: Full offline caching and "Add to Home Screen" support enabled via [manifest.json](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/manifest.json) and [sw.js](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/sw.js). Includes desktop/Android `beforeinstallprompt` handling and guided iOS Home Screen installation modal.
- **Authentic App Icon Suite**: Exported pixel-perfect icons from master [favicon.png](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/favicon.png) for [favicon.ico](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/favicon.ico) (48×48), [apple-touch-icon.png](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/apple-touch-icon.png) (180×180), [icon-192.png](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/icon-192.png) (192×192), and [icon-512.png](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/icon-512.png) (512×512) without artificial colors or altered styling.
- **Social Preview Banner & SEO Schema**: Configured [PosterBoxd-Banner.jpg](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/PosterBoxd-Banner.jpg) across Open Graph, Twitter cards, and WebSite/WebApplication JSON-LD schemas in [index.html](file:///c:/Users/emz/Documents/GitHub/PosterBoxdPlus/index.html).
- **Artwork-Aware Crop Sliders**: Photo Crop Offset Correction (X & Y) sliders and Center button are automatically disabled and dimmed when no image artwork is present to crop.

### Changed
- **Minimal Pinned Page Footer**: Cleaned up the site footer layout so it stays pinned at the bottom across all views without excess height or unwanted gaps.
- **De-cluttered Search Copy**: Simplified verbose search headings, placeholders, and tips across Home and Studio views for a cleaner, focused experience.
- **Criterion (Design 5) Text-Only Typography**: Configured Criterion Arthouse Split to render clean text typography alone without artwork logo overlay.

### Fixed
- **BigScore Render Freeze & Navigation Hang**: Fixed missing `ensureVisibleAccentOnDark` import in `scoreboard.js` that crashed the canvas render loop and hung Next/Prev style navigation, and added protective canvas render error handling.
- **Removed 4.5★ Fallback Defaults**: Eliminated hardcoded 4.5★ fallback ratings across initial app state, review helpers, and media loaders. Unrated media now starts clean as `Unrated` (`0★`), while fetched items dynamically use their real TMDB score (`vote_average / 2`) or authentic Letterboxd review stars.

---

## [v1.3.0] - 2026-10-24

### Added
- **TMDb Missing Key Warning Modal**: Added an informative popup modal when proceeding with a Letterboxd import without a TMDb API key configured, explaining limited high-resolution artwork and metadata availability with direct options to add a key or proceed without one.
- **Subtle Persistent Top Warning Banner**: Non-intrusive warning banner pinned below the header across studio views when running without a TMDb key, complete with an inline `Add API Key` action button.
- **Complete State Isolation & Clean Reset (`resetMediaState`)**: Dedicated media cleanup system ensuring every new search or review import starts from a pristine state, completely eliminating metadata, image, and logo bleed between searches.
- **Dynamic Letterboxd Search Dropdown**: Typing or pasting a Letterboxd review URL (standard or `boxd.it` shortlinks) dynamically renders a rich preview dropdown card showing movie title, year, poster thumbnail, reviewer handle, and star rating.
- **Letterboxd Rating Freeze**: When importing a Letterboxd review, the user's authentic review rating is locked and prioritized strictly.
- **Context-Aware Review QR Codes**: QR codes are strictly scoped to authentic Letterboxd / PosterBoxd review imports, hiding the toggle and canvas code when creating posters from scratch or standard cinema searches.
- **Marquee Title Bulb Illumination Toggle**: Toggle option for the Marquee archetype to switch between authentic illuminated marquee bulb typography and clean high-contrast vector titles, with main marquee title scale increased to 1.3×.
- **Startup Splash Screen**: Smooth animated filmstrip logo and initialization status loader fading out once typography, icons, and studio rendering engines are ready.

### Changed
- **Total Elimination of Dummy Fallbacks**: Removed all dummy presets, demo buttons, and fallback strings (e.g. `'Cinema | Feature'`, `'2h 15m'`, `'2026'`, `'Unknown'`, `'Denis Villeneuve'`, `'VIP ACCESS'`) across all 11 poster renderers. All unprovided fields remain cleanly empty.
- **Adaptive Header Text Theming**: Canvas title headers and bylines across ticket and scoreboard archetypes now dynamically sample and adapt to the dominant extracted poster artwork palette (`ensureVisibleAccentOnDark`) rather than using hardcoded green or canvas stroke leaks.
- **TMDb Logo Language Priority**: Official title logos fetched from TMDb prioritize English (`en` / `en-US`) and highest vote score before populating the asset picker.

### Fixed
- **Stale Demo Asset Bleed ("The Nun" / "Dune" bug)**: Resolved issue where importing a Letterboxd review without a TMDb key retained the startup demo's title logo, backdrops, and director credits.
- **Green Title Byline Bug**: Fixed canvas stroke/fill color leak in the Floating Vintage Ticket archetype that caused director headers to render in green.
- **Criterion Title Alignment**: Fixed title and logo vertical positioning and container bounds in the Criterion Arthouse Split design.

---

## [v1.2.1] - 2026-10-23

### Fixed
- **API Key Button Interaction & Accessibility**: Replaced external webfont icon with an inline vector SVG so the TMDB key button is immediately recognizable and never appears empty or invisible before font assets load. Added explicit `cursor-pointer` and hover feedback.
- **Backdrop & Keyboard Dismissal**: Clicking anywhere outside the TMDB API Key dialog on the dimmed backdrop or pressing the `Escape` key now immediately closes the modal.

---

## [v1.2.0] - 2026-10-23

### Added
- **Photo Crop Offset Correction (X & Y)**: Added horizontal and vertical focal point shift sliders with a quick `Center (0,0)` reset button in *Visual & Typography Sliders*.
- **Review Box Clear Buttons**: One-click `Clear` buttons for both the One-Line Review and Detailed Review / Notes input fields.
- **Random Review Generator**: Dynamic template engine in `utils.js` generating rich, witty reviews pairing director, cast chemistry (lead, duo, trio), genre flavor (Sci-Fi, Thriller, Romance, Action), and rating sentiment (Masterpiece, Positive, Mixed).
- **TV Series Episode Emphasis**: Prominent display of single episodes (e.g. `S01E01 - Winter Is Coming`) across all poster designs. If a whole season is selected, displays `Season 1`.
- **TV Episode-Specific Credits**: Dynamically loads episode directors, writers, guest stars/cast, and runtime when a specific episode is chosen.
- **Season Poster Filtering**: Selecting a season filters posters and backdrops to official season artwork, falling back gracefully to series assets.
- **Desktop Split-Screen Studio**: 12-column responsive layout on $\ge 1024\text{px}$ viewports pairing controls & artwork settings on the left with a sticky live poster canvas on the right.
- **Header Desktop Navigation**: Direct access buttons for Review Form, Poster Studio, and History on desktop.

### Changed
- **Default Ratings**: New media loads default to the actual TMDB score (`vote_average / 2` rounded to 0.5★) rather than stale previous ratings.
- **Live History Progress**: Any edits to ratings, likes, review quotes, medium, or episode selections now update the browser fetch history.
- **Mobile-Only Bottom Bar**: Bottom navigation bar is strictly hidden on desktop screens to maximize usable real estate.
- **TV Media Filtering**: Suppresses movie-only poster archetypes (Full Ticket, Marquee) and theater formats when TV series are loaded.

---

## [v1.1.0] - 2026-10-22

### Added
- Modular ES6 architecture in `src/` (`rendering/`, `controllers/`, `services/`, `ui/`, `data/`).
- Direct drag-and-drop repositioning and scaling toolbar for all poster elements.
- Letterboxd review importer with automatic TMDB asset enrichment.
- Scannable QR code generator for Letterboxd reviews.
- 11 distinct poster styles (Floating Ticket, Classic, Editorial, Polaroid, Criterion, etc.).
- Regional Now Playing cinema presets and TMDB API key manager.
