import {
  articles,
  type CatalogProduct,
  collections,
  informationPages,
  products,
} from "../data/catalog";

const aliases: Record<string, string> = {
  rose: "сарнай",
  roses: "сарнай",
  flower: "цэцэг",
  flowers: "цэцэг",
  bouquet: "баглаа",
  bouquets: "баглаа",
  gift: "бэлэг",
  gifts: "бэлэг",
  red: "улаан",
  pink: "ягаан",
  blue: "цэнхэр",
  white: "цагаан",
};

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("mn").trim().replace(/\s+/g, " ");
}

function matchScore(title: string, text: string, tokens: string[]) {
  const heading = normalize(title);
  const content = `${heading} ${normalize(text)}`;
  if (!tokens.every((token) => content.includes(token))) return 0;
  return (
    1 +
    tokens.filter((token) => heading.includes(token)).length * 3 +
    (heading === tokens.join(" ") ? 10 : 0)
  );
}

function ranked<T extends { title: string }>(
  items: T[],
  text: (item: T) => string,
  tokens: string[],
) {
  return items
    .map((item) => ({ item, score: matchScore(item.title, text(item), tokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

/** One local index powers both predictive search and the full results page. */
export function searchCatalog(query: string) {
  const tokens = normalize(query.slice(0, 120))
    .split(" ")
    .filter(Boolean)
    .map((token) => aliases[token] ?? token);
  if (!tokens.length) return { products: [], collections: [], pages: [], articles: [] };
  return {
    products: ranked(products, (item) => `${item.slug} ${item.description.join(" ")}`, tokens),
    collections: ranked(collections, (item) => `${item.slug} ${item.description}`, tokens),
    pages: ranked(informationPages, (item) => `${item.slug} ${item.paragraphs.join(" ")}`, tokens),
    articles: ranked(articles, (item) => `${item.slug} ${item.paragraphs.join(" ")}`, tokens),
  };
}

export type SearchSort = "relevance" | "price-ascending" | "price-descending";
export const searchSorts: SearchSort[] = ["relevance", "price-ascending", "price-descending"];
export type SearchProductFilters = {
  min?: number;
  max?: number;
  kind?: CatalogProduct["kind"];
  sort?: SearchSort;
};

export function searchPrice(value: string | null | undefined) {
  if (!value?.trim()) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : undefined;
}

export function filterSearchProducts(items: CatalogProduct[], filters: SearchProductFilters) {
  const price = (product: CatalogProduct) =>
    Math.min(...product.variants.map((variant) => variant.price));
  const filtered = items.filter(
    (product) =>
      (!filters.kind || product.kind === filters.kind) &&
      (filters.min === undefined || price(product) >= filters.min) &&
      (filters.max === undefined || price(product) <= filters.max),
  );
  if (filters.sort === "price-ascending") filtered.sort((a, b) => price(a) - price(b));
  if (filters.sort === "price-descending") filtered.sort((a, b) => price(b) - price(a));
  return filtered;
}
