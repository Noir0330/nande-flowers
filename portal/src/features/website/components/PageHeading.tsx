import Link from "next/link";
import type { ReactNode } from "react";
import { websiteCopy } from "../data/copy";

type Breadcrumb = { label: string; href: string };

export function PageHeading({
  title,
  description,
  breadcrumbs = [],
}: {
  title: string;
  description?: ReactNode;
  breadcrumbs?: Breadcrumb[];
}) {
  return (
    <section className="shopify-section shopify-section--collection-banner">
      <div className="color-scheme color-scheme--scheme-2">
        <div className="relative section-spacing section-spacing--tight">
          <div className="container container--xs">
            <nav
              className="breadcrumb breadcrumb--floating"
              aria-label={websiteCopy.common.breadcrumb}
            >
              <ol className="breadcrumb__list unstyled-list">
                <li className="breadcrumb__list-item">
                  <Link prefetch={false} href="/" className="smallcaps link-faded">
                    {websiteCopy.common.home}
                  </Link>
                </li>
                {breadcrumbs.map((item) => (
                  <li key={item.href} className="breadcrumb__list-item">
                    <Link prefetch={false} href={item.href} className="smallcaps link-faded">
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li className="breadcrumb__list-item">
                  <span className="smallcaps text-subdued" aria-current="page">
                    {title}
                  </span>
                </li>
              </ol>
            </nav>
            <div className="prose text-center">
              <h1 className="h1">{title}</h1>
              {description ? <div className="collection-description">{description}</div> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
