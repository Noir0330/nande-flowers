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

export function formatPrice(tugrik: number) {
  // Catalog values are whole MNT; explicit symbol spacing stays identical during hydration.
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(tugrik)} ₮`;
}

export const websiteSearchItems = [
  ...collections
    .filter((collection) => !collection.slug.includes("/"))
    .map((collection) => ({
      title: collection.title,
      href: `/collections/${collection.slug}`,
    })),
  ...products.map((product) => ({ title: product.title, href: `/products/${product.slug}` })),
  ...informationPages.map((page) => ({ title: page.title, href: `/pages/${page.slug}` })),
  { title: "Нийтлэл", href: "/blogs/news" },
];
