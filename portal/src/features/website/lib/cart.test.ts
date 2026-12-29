import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assets from "../data/assets.json";
import {
  articles,
  collections,
  formatPrice,
  getProduct,
  getRecommendedProducts,
  informationPages,
  products,
} from "../data/catalog";
import clientAssets from "../data/client-assets.json";
import { websiteCopy } from "../data/copy";
import {
  announcements,
  collectionCards,
  footerGroups,
  heroSlides,
  homeFeature,
  homeIntro,
  testimonials,
} from "../data/home";
import navigation from "../data/navigation.json";
import referenceAssets from "../data/reference-assets.json";
import { getShowcase, showcases } from "../data/showcases";
import {
  addCartItem,
  type CartItem,
  cartItemKey,
  cartSubtotal,
  MAX_CART_MESSAGE_LENGTH,
  MAX_CART_QUANTITY,
  restoreCart,
  restoreCartMessage,
  updateCartQuantity,
} from "./cart";
import { filterSearchProducts, searchCatalog, searchPrice } from "./search";

const gift: CartItem = {
  productSlug: products[0].slug,
  variantId: products[0].variants[0].id,
  quantity: 1,
  giftNote: "",
};

test("the optional card message rejects invalid storage and preserves bounded multiline text", () => {
  for (const value of [null, undefined, 42, {}, []]) assert.equal(restoreCartMessage(value), "");
  const message = "Төрсөн өдрийн мэнд!\nХайртай шүү. ";
  assert.equal(restoreCartMessage(message), message);
  assert.equal(restoreCartMessage("Ө".repeat(250)).length, MAX_CART_MESSAGE_LENGTH);
});

test("the same selection merges while different client products stay separate", () => {
  let items = addCartItem([], gift);
  items = addCartItem(items, { ...gift, quantity: 2 });
  items = addCartItem(items, {
    ...gift,
    productSlug: products[1].slug,
    variantId: products[1].variants[0].id,
    quantity: 2,
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].quantity, 3);
  assert.equal(cartSubtotal(items), 2140000);
});

test("gift messages identify separate lines and are trimmed and bounded", () => {
  let items = addCartItem([], { ...gift, giftNote: "  Happy birthday!  " });
  items = addCartItem(items, { ...gift, giftNote: "Happy birthday!" });
  items = addCartItem(items, { ...gift, giftNote: "Congratulations!" });
  assert.equal(items.length, 2);
  assert.equal(items[0].quantity, 2);
  assert.equal(items[0].giftNote, "Happy birthday!");
  assert.equal(addCartItem([], { ...gift, giftNote: "x".repeat(300) })[0].giftNote.length, 200);
});

test("quantity limits, removal and invalid updates preserve valid cart state", () => {
  const items = addCartItem([], { ...gift, quantity: 1000 });
  assert.equal(items[0].quantity, MAX_CART_QUANTITY);
  const key = cartItemKey(items[0]);
  assert.equal(updateCartQuantity(items, key, 3)[0].quantity, 3);
  assert.deepEqual(updateCartQuantity(items, key, 0), []);
  for (const invalid of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.deepEqual(updateCartQuantity(items, key, invalid), items);
    assert.deepEqual(addCartItem([], { ...gift, quantity: invalid }), []);
  }
});

test("restoring storage rejects malformed, removed and unknown selections", () => {
  for (const invalid of [null, "[]", {}, 42]) assert.deepEqual(restoreCart(invalid), []);
  const items = restoreCart([
    null,
    { ...gift, productSlug: "unknown-product" },
    { ...gift, variantId: "missing-variant" },
    { ...gift, giftNote: { message: "invalid" } },
    { ...gift, quantity: -1 },
    gift,
    { ...gift, quantity: 2 },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].quantity, 3);
});

test("persisted prices cannot change catalog pricing", () => {
  const restored = restoreCart([{ ...gift, quantity: 2, price: 1 }]);
  const product = getProduct(gift.productSlug);
  assert.ok(product);
  assert.equal(cartSubtotal(restored), product.variants[0].price * 2);
  assert.equal("price" in restored[0], false);
});

test("every navigation, home and footer destination resolves to a static page", () => {
  const routes = new Set([
    "/",
    "/blogs/news",
    "/cart",
    ...collections.map((item) => `/collections/${item.slug}`),
    ...products.map((item) => `/products/${item.slug}`),
    ...informationPages.map((item) => `/pages/${item.slug}`),
    ...articles.map((item) => `/blogs/news/${item.slug}`),
  ]);
  const links = navigation.flatMap((item) => [
    item.href,
    ...item.groups.flatMap((group) => [group.href, ...group.links.map((link) => link.href)]),
    ...item.promos.map((promo) => promo.href),
  ]);
  links.push(
    ...footerGroups.flatMap((group) => group.links.map((link) => link.href)),
    ...heroSlides.map((slide) => slide.href),
    ...collectionCards.map((card) => card.href),
    ...showcases.map((page) => page.contactHref),
    homeIntro.href,
    homeFeature.href,
  );
  for (const href of links) assert.ok(routes.has(href.split("?")[0]), `Missing route: ${href}`);
  assert.ok(!links.some((href) => href.includes("/services")));
});

test("public catalog, navigation and shared copy are in Mongolian", () => {
  const text = [
    ...products.flatMap((item) => [item.title, item.optionLabel, ...item.description]),
    ...collections.flatMap((item) => [item.title, item.description]),
    ...[...informationPages, ...articles].flatMap((item) => [item.title, ...item.paragraphs]),
    ...navigation.flatMap((item) => [
      item.label,
      ...item.groups.flatMap((group) => [group.label, ...group.links.map((link) => link.label)]),
      ...item.promos.flatMap((promo) => [promo.title, promo.description]),
    ]),
    ...heroSlides.flatMap((item) => [item.title, item.alt, item.action]),
    ...collectionCards.map((item) => item.title),
    ...footerGroups.flatMap((group) => [group.title, ...group.links.map((link) => link.label)]),
    ...testimonials.flatMap((item) => [item.quote, item.author]),
    ...announcements.flatMap((item) => [item.title, item.text]),
    homeIntro.title,
    ...homeIntro.paragraphs,
    homeFeature.title,
    ...homeFeature.paragraphs,
    ...showcases.flatMap((page) => [
      page.hero.alt,
      ...page.galleries
        .flatMap((gallery) => [
          gallery.title,
          gallery.credit,
          ...gallery.images.map((image) => image.alt),
        ])
        .filter(Boolean),
    ]),
    ...Object.values(websiteCopy).flatMap((group) =>
      Object.values(group).filter((value): value is string => typeof value === "string"),
    ),
  ];
  for (const value of text) {
    // A supplied brand name is a proper noun, not untranslated interface copy.
    if (value !== websiteCopy.header.brandName) assert.match(value, /[А-Яа-яӨөҮүЁё]/u, value);
  }
  for (const product of products) {
    for (const variant of product.variants) {
      // Numeric dates and currency values do not require translated words.
      assert.doesNotMatch(variant.label, /[A-Za-z]/, `${product.slug}: ${variant.label}`);
    }
  }
});

test("collections reference known products with valid variants and local images", () => {
  for (const collection of collections) {
    assert.ok(collection.products.length > 0, collection.slug);
    for (const slug of collection.products) assert.ok(getProduct(slug), slug);
  }
  assert.equal(new Set(products.map((product) => product.slug)).size, products.length);
  for (const product of products) {
    assert.ok(product.variants.length > 0, product.slug);
    assert.equal(
      new Set(product.variants.map((variant) => variant.id)).size,
      product.variants.length,
    );
    for (const variant of product.variants)
      assert.ok(Number.isSafeInteger(variant.price) && variant.price >= 0, product.slug);
  }
  const images = [
    ...Object.entries(assets)
      .filter(([key]) => key !== "logo" && key !== "logoWhite")
      .map(([, asset]) => asset),
    ...products.flatMap((product) => product.images),
    ...informationPages.map((page) => page.image),
    ...articles.map((article) => article.image),
    ...showcases.flatMap((page) => [
      page.hero.asset,
      ...page.galleries.flatMap((gallery) => gallery.images.map((image) => image.asset)),
    ]),
  ];
  const clientPaths = new Set(clientAssets.images.map((image) => image.src));
  const referencePaths = new Set(referenceAssets.paths);
  for (const product of products)
    for (const image of product.images)
      assert.ok(clientPaths.has(image.src), `Product must use a client image: ${product.slug}`);
  for (const slide of heroSlides) assert.ok(referencePaths.has(slide.image.src));
  for (const page of showcases) assert.ok(referencePaths.has(page.hero.asset.src));
  for (const image of images) {
    const paths = [
      image.src,
      ...image.srcSet
        .split(",")
        .filter(Boolean)
        .map((source) => source.trim().split(" ")[0]),
    ];
    for (const src of paths) {
      assert.ok(clientPaths.has(src) || referencePaths.has(src), src);
      assert.ok(existsSync(path.join(process.cwd(), "public", src.slice(1))), src);
    }
  }
});

test("recommendations stay within the client catalog and exclude the current product", () => {
  for (const product of products) {
    const recommended = getRecommendedProducts(product.slug, 6);
    assert.equal(recommended.length, 6);
    assert.equal(new Set(recommended.map((item) => item.slug)).size, 6);
    assert.ok(recommended.every((item) => item.slug !== product.slug && getProduct(item.slug)));
    assert.equal(recommended[0].kind, product.kind);
  }
  assert.deepEqual(getRecommendedProducts("unknown-product"), []);
  assert.deepEqual(getRecommendedProducts(products[0].slug, 0), []);
});

test("public search matches titles, descriptions and Mongolian/English rose queries", () => {
  assert.deepEqual(searchCatalog("   "), {
    products: [],
    collections: [],
    pages: [],
    articles: [],
  });
  assert.equal(searchCatalog(products[0].title).products[0].slug, products[0].slug);
  assert.ok(
    searchCatalog("улаан тууз").products.some((product) => product.slug === "ulaan-durlal"),
  );
  assert.deepEqual(searchCatalog("  САРНАЙ  "), searchCatalog("rose"));
  assert.ok(searchCatalog("арчил").pages.some((page) => page.slug === "care-guide"));
  assert.ok(
    searchCatalog("арчил").articles.some((article) => article.slug === "tsetsgiin-archilgaa"),
  );
  assert.deepEqual(searchCatalog("zzzz-no-match"), {
    products: [],
    collections: [],
    pages: [],
    articles: [],
  });
});

test("search price sorting and filters keep catalog prices and order intact", () => {
  const original = products.map((product) => product.slug);
  const filtered = filterSearchProducts(products, {
    min: 300000,
    max: 350000,
    sort: "price-ascending",
  });
  const prices = filtered.map((product) => product.variants[0].price);
  assert.ok(prices.length > 0 && prices.every((price) => price >= 300000 && price <= 350000));
  assert.deepEqual(
    prices,
    [...prices].sort((a, b) => a - b),
  );
  assert.ok(
    filterSearchProducts(products, { kind: "plant" }).every((product) => product.kind === "plant"),
  );
  assert.deepEqual(filterSearchProducts(products, { min: 900000 }), []);
  const descending = filterSearchProducts(products, {
    min: 300000,
    max: 350000,
    sort: "price-descending",
  }).map((product) => product.variants[0].price);
  assert.deepEqual(descending, [...prices].reverse());
  assert.deepEqual(
    products.map((product) => product.slug),
    original,
  );
  assert.equal(searchPrice("220000"), 220000);
  for (const value of ["", "-1", "1.5", "NaN", "Infinity", "9007199254740992"])
    assert.equal(searchPrice(value), undefined);
});

test("showcase pages retain the distinct section compositions from the supplied HTML", () => {
  const expected = [
    { slug: "weddings", galleries: 4, images: 16, hero: "sm", layout: "mosaic" },
    { slug: "events-page", galleries: 2, images: 16, hero: "xs", layout: "columns" },
    { slug: "weekly-flowers", galleries: 3, images: 10, hero: "sm", layout: "mosaic" },
  ];
  for (const entry of expected) {
    const page = getShowcase(entry.slug);
    assert.ok(page);
    assert.ok(informationPages.some((item) => item.slug === page.slug));
    assert.equal(page.hero.size, entry.hero);
    assert.equal(page.galleryLayout, entry.layout);
    assert.equal(page.galleries.length, entry.galleries);
    assert.equal(
      page.galleries.reduce((sum, gallery) => sum + gallery.images.length, 0),
      entry.images,
    );
    assert.equal(new Set(page.galleries.map((gallery) => gallery.id)).size, entry.galleries);
  }
  assert.equal(getShowcase("care-guide"), undefined);
});

test("client prices use whole MNT in the requested range and reference products are removed", () => {
  assert.equal(formatPrice(220000), "220,000 ₮");
  assert.equal(formatPrice(450000), "450,000 ₮");
  for (const product of products) {
    for (const variant of product.variants)
      assert.ok(
        Number.isInteger(variant.price) && variant.price >= 220000 && variant.price <= 450000,
        product.slug,
      );
  }
  assert.deepEqual(
    restoreCart([
      { ...gift, productSlug: "gift-card" },
      { ...gift, productSlug: "career-course" },
    ]),
    [],
  );
  assert.ok(!products.some((product) => product.kind === "course"));
});
