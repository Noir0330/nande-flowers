import Link from "next/link";
import type { WebsiteImageAsset } from "../data/home";
import { WebsiteImage } from "./WebsiteImage";

export type SearchContentItem = {
  title: string;
  href: string;
  description: string;
  image: WebsiteImageAsset;
};

export function SearchContentCards({
  items,
  onNavigate,
}: {
  items: SearchContentItem[];
  onNavigate?: () => void;
}) {
  return (
    <div className="website-search-content-cards">
      {items.map((item) => (
        <article key={item.href} className="v-stack gap-4">
          <Link prefetch={false} href={item.href} className="v-stack gap-4" onClick={onNavigate}>
            <WebsiteImage asset={item.image} alt="" sizes="(max-width: 699px) 50vw, 25vw" />
            <h2 className="h6">{item.title}</h2>
          </Link>
          <p className="text-subdued">{item.description}</p>
        </article>
      ))}
    </div>
  );
}
