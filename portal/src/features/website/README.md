# Static public website

Nandé's public site uses the reference theme's shared UI with the client's product
photographs, selected reference editorial images and provisional Mongolian copy. Admin and backend remain
independent; no product API, checkout or customer login is connected.

## Client catalog

- Source: the user-provided `Downloads/web zurag` folder, 60 photographs.
- 58 unique photographs are imported. One exact duplicate was deduplicated; the photo
  with an embedded 3,600,000 price was excluded from the requested price range.
- `data/catalog.json`: 41 products, 19 collections, 12 information pages and 3 articles.
- Names/descriptions are drafts based on the photographs. Prices are provisional
  **220,000–450,000 MNT**, stored as whole tugrik integers, never pence/cents.
- `data/client-assets.json`: original filenames, image provenance, grouping and draft
  prices, for later client review. No contact details or business credentials were invented.
- `public/website/images/client/`: unchanged client JPG files, copied locally.
- `data/home.ts`, `navigation.json`, `showcases.json`: client content across the site.
  The unsupported reference school menu is now Collections. Reference reviews were
  replaced with brand inspiration copy rather than invented customer testimonials.

The reference site's products, pound prices, school/course content and foreign company
information are no longer referenced by the public UI. Contact and
policy pages have neutral placeholders until verified client details are supplied.

At the user's request, the home slideshow and the weddings/events/weekly-flower
heroes and galleries use their original reference photographs. Those images fit
the wide editorial layouts without enlarging portrait product photos. Responsive
variants were restored from the supplied local library; `data/reference-assets.json`
records the allowed paths. Product listings, detail pages and the cart continue to
use client product photos and MNT prices. Home collection cards and the basket
feature also retain client photos.

## Shared UI and routes

- `screens/`: page content; App Router pages stay thin.
- `components/`: public shell and interactive presentation components.
- `styles/settings.css`: shared typography, colour and spacing tokens.
- `styles/website.css`: public-only utilities and React adaptations.
- `lib/cart.ts`: cart validation, merging, quantity limits, totals and message bounds.

All menu/home/footer links resolve locally. Dynamic routes enumerate known slugs
at build time; removed reference and unknown slugs return 404.

Weddings, events and weekly flowers use `ShowcaseScreen`, `ShowcaseHero` and
`MediaGallery`. They retain their distinct reference layouts (four titled mosaics,
two eight-image column galleries, and three mosaics), with original editorial images.
Those images present flower/colour inspiration, without claiming foreign event work.
Consultation buttons lead to the existing contact page with the inquiry type.

The original theme CSS is served unchanged because some legacy shadow-part selectors
cannot pass Next's CSS parser. Tailwind scans only shared button/input/dialog
components; scanning all source theme utilities changes the layout.

## Cart and browser interactions

The header cart link and product add action lead to `/cart`. Selections and the
optional 200-character card message persist locally. The message clears when the
last item is removed. The MNT catalog uses `nande:public-cart:mnt:v2` storage so old
reference selections cannot silently mix with client products or currency units.
Restoration validates product/variant IDs; prices always come from the current catalog.

Menu, slides, search, product options and cart work in React. Shared swipe handling
supports touch and mouse drag, including the home hero. Nested links and buttons
retain normal clicks. Carousel transitions respect reduced motion. The
newsletter stays in the browser and does not submit an address. Checkout is disabled
with a visible explanation; delivery/care links lead to information pages.

`pnpm test:website` verifies cart behavior, whole-MNT pricing/range, removal of old
products, Mongolian copy, internal links, showcase layouts and image provenance.
Use browser checks for desktop/mobile layout and menu → collection → product → cart.

## Product detail and recommendations

`ProductGallery` retains the source desktop stacked images and 56px thumbnails on
the left. Thumbnails remain visible even for a single-image product, stick while
scrolling, and follow the visible image. Mobile uses native swipe/scroll snapping,
dots and adaptive image height. The supplied circular plus cursor opens the shared
`ImageLightbox`, built with the existing Radix dialog primitives. It fills the
viewport with an uncropped image and the reference's three bottom circular controls.
Product and showcase gallery images share this viewer: arrows, Escape, focus return,
background click to close, swipe navigation, click-to-zoom, pan and touch pinch are
supported. Scroll locking and focus trapping remain handled by Radix. Transitions
honor reduced motion.

## Public search

`HeaderSearch` opens a full-width panel directly below the measured header, with a
dimmed page backdrop and product/collection/page tabs. The same local index in
`lib/search.ts` powers predictive results and `/search?q=...`. Search covers titles
and descriptions, normalizes Mongolian text and supports common English flower
queries such as “rose”. No search API is required.

The static `/search` route reads its query string inside a Suspense-wrapped client
screen. Products, articles and pages have separate tabs. Product type, price bounds
and price sorting are reflected in the URL so Back/Forward and shared links retain
the selection. Inventory is unknown: the sidebar uses the existing product kinds
and prices rather than inventing stock availability. Empty, unmatched and invalid
price-range states are handled locally. Public search components and styles do not
use admin search or authentication.

Product information sticks within its column and accounts for content taller than
the viewport. After the primary buy button scrolls above the viewport, a second
button appears at the top on desktop and bottom on mobile. Both submit the same
form, preserving the selected variant, quantity and optional gift message.

`ProductCarousel` reuses `ProductCard` for related client products. The shared
`useScrollCarousel` hook provides native touch scrolling, mouse dragging, arrows
and keyboard access; dragging a link does not accidentally open it. Related items
exclude the current product and prefer the same kind/collections. Detail and
collection pages also share `FeaturedProductCollections`, with Mongolian tabs for
the existing featured bouquets and flower baskets. Transitions honor reduced motion.

## Brand and typography

`styles/brand.css` contains the public-only burgundy palette sampled from the
client's `Downloads/logo.jpg`: highlight `#5D0E23`, primary `#4C091B`, middle
`#3A0412` and deep `#200109`. The announcement bar uses the unchanged supplied
artwork at `public/website/brand/nande-artwork.jpg`, aligned to its lettering-free
upper edge. Primary buttons use the sampled gradient; outline buttons, active
tabs, new badges and controls reuse the same palette. Admin theme tokens remain
independent.

The public language is Mongolian (`lang="mn"`), with shared UI copy in `data/copy.ts`.
PT Serif headings/navigation and Source Serif 4 body text are served locally and
cover Mongolian Cyrillic including Ө/Ү. Licenses remain in `public/website/fonts`.

`public/website/images/nande-logo.png` is the supplied Nandé wordmark extracted from
`Artboard 0.png`, rendered as an image without substituting a typeface. It is dark
on light surfaces and white over photography. Header padding is 4px on phones and
6px on tablets. Desktop spacing above the logo and from logo to navigation is 24px;
the bottom padding stays compact at 6px.

Public styles load only from `(public)/layout.tsx`. Do not import admin CSS or
connect public presentation controls to admin authentication.
