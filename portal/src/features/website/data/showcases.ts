import data from "./showcases.json";

/** Section order, media spans and selected assets from the supplied page HTML. */
export const showcases = data;
export type ShowcasePage = (typeof showcases)[number];
export type ShowcaseGallery = ShowcasePage["galleries"][number];
export const getShowcase = (slug: string) => showcases.find((page) => page.slug === slug);
