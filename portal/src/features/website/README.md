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

## Brand and typography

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
