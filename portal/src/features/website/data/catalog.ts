import data from "./catalog.json";

export const products = data.products;
export const collections = data.collections;
export const informationPages = data.pages;
export const articles = data.articles;

export type CatalogProduct = (typeof products)[number];
export type CatalogVariant = CatalogProduct["variants"][number];
export type CatalogCollection = (typeof collections)[number];
export type InformationPage = (typeof informationPages)[number];
export type JournalArticle = (typeof articles)[number];

export const getProduct = (slug: string) => products.find((product) => product.slug === slug);
export const getCollection = (slug: string) =>
  collections.find((collection) => collection.slug === slug);
export const getInformationPage = (slug: string) =>
  informationPages.find((page) => page.slug === slug);
export const getArticle = (slug: string) => articles.find((article) => article.slug === slug);

export function getRecommendedProducts(slug: string, limit = 10) {
  const product = getProduct(slug);
  if (!product) return [];
  const groups = collections.filter(
    (collection) =>
      !["all", "flowers", "bouquets", "gifts"].includes(collection.slug) &&
      collection.products.includes(slug),
  );
  function score(candidate: CatalogProduct) {
    return (
      (candidate.kind === product?.kind ? 2 : 0) +
      groups.filter((group) => group.products.includes(candidate.slug)).length
    );
  }
  return products
    .filter((candidate) => candidate.slug !== slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, Math.max(0, limit));
}

export function formatPrice(tugrik: number) {
  // Catalog values are whole MNT; explicit symbol spacing stays identical during hydration.
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(tugrik)} ₮`;
}
