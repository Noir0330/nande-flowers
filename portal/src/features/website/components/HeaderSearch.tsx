"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { type RefObject, useId, useLayoutEffect, useRef, useState } from "react";
import { getProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { searchCatalog } from "../lib/search";
import { ProductGrid } from "./ProductGrid";
import { SearchContentCards } from "./SearchContentCards";
import { SearchTabs } from "./SearchTabs";
import { WebsiteIcon } from "./WebsiteIcon";

type SearchTab = "products" | "collections" | "pages";
const tabs: { id: SearchTab; label: string }[] = [
  { id: "products", label: websiteCopy.search.products },
  { id: "collections", label: websiteCopy.search.collections },
  { id: "pages", label: websiteCopy.search.pages },
];

export function HeaderSearch({
  open,
  onClose,
  anchorRef,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("products");
  const [top, setTop] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const id = useId();
  const copy = websiteCopy.search;
  const results = searchCatalog(query);
  const href = `/search?${new URLSearchParams({ q: query.trim() })}`;

  useLayoutEffect(() => {
    const header = anchorRef.current?.querySelector<HTMLElement>(".header");
    if (!open || !header) return;
    function measure() {
      setTop(Math.max(0, header?.getBoundingClientRect().bottom ?? 0));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [anchorRef, open]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="website-search-backdrop" style={{ top }} />
        <Dialog.Content
          className="website-header-search"
          style={{ top, maxHeight: `calc(100dvh - ${top}px)` }}
          onOpenAutoFocus={(event) => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            inputRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus.current?.isConnected)
              returnFocus.current.focus({ preventScroll: true });
          }}
          onClickCapture={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) onClose();
          }}
        >
          <Dialog.Title className="sr-only">{copy.title}</Dialog.Title>
          <Dialog.Description className="sr-only">{copy.description}</Dialog.Description>
          <div className="container">
            <search>
              <form
                className="header-search__form-control"
                action="/search"
                method="get"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!query.trim()) return;
                  onClose();
                  router.push(href);
                }}
              >
                <button type="submit" className="tap-area" aria-label={websiteCopy.header.search}>
                  <WebsiteIcon name="search" width={20} />
                </button>
                <label htmlFor={`${id}-input`} className="sr-only">
                  {copy.inputLabel}
                </label>
                <input
                  ref={inputRef}
                  id={`${id}-input`}
                  name="q"
                  type="search"
                  className="header-search__input h5"
                  autoComplete="off"
                  placeholder={copy.placeholder}
                  value={query}
                  maxLength={120}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <Dialog.Close asChild>
                  <button type="button" className="tap-area" aria-label={websiteCopy.common.close}>
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <path d="m1 1 16 16M1 17 17 1" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </button>
                </Dialog.Close>
              </form>
            </search>
            {query.trim() ? (
              <div className="website-search-predictive">
                <SearchTabs id={id} tabs={tabs} value={tab} onChange={setTab} label={copy.title} />
                <div className="website-search-predictive-results">
                  <div
                    role="tabpanel"
                    id={`${id}-panel-products`}
                    aria-labelledby={`${id}-tab-products`}
                    hidden={tab !== "products"}
                  >
                    {results.products.length ? (
                      <ProductGrid products={results.products.slice(0, 5)} />
                    ) : (
                      <p className="website-search-empty">{copy.noResults}</p>
                    )}
                  </div>
                  <div
                    role="tabpanel"
                    id={`${id}-panel-collections`}
                    aria-labelledby={`${id}-tab-collections`}
                    hidden={tab !== "collections"}
                  >
                    {results.collections.length ? (
                      <SearchContentCards
                        items={results.collections.slice(0, 5).flatMap((item) => {
                          const product = getProduct(item.products[0]);
                          return product
                            ? [
                                {
                                  title: item.title,
                                  href: `/collections/${item.slug}`,
                                  description: item.description,
                                  image: product.images[0],
                                },
                              ]
                            : [];
                        })}
                        onNavigate={onClose}
                      />
                    ) : (
                      <p className="website-search-empty">{copy.noResults}</p>
                    )}
                  </div>
                  <div
                    role="tabpanel"
                    id={`${id}-panel-pages`}
                    aria-labelledby={`${id}-tab-pages`}
                    hidden={tab !== "pages"}
                  >
                    {results.pages.length ? (
                      <SearchContentCards
                        items={results.pages.slice(0, 5).map((item) => ({
                          title: item.title,
                          href: `/pages/${item.slug}`,
                          description: item.paragraphs[0],
                          image: item.image,
                        }))}
                        onNavigate={onClose}
                      />
                    ) : (
                      <p className="website-search-empty">{copy.noResults}</p>
                    )}
                  </div>
                </div>
                <div className="website-search-view-all">
                  <Link
                    prefetch={false}
                    href={href}
                    className="button button--outline"
                    onClick={onClose}
                  >
                    {copy.viewAll}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
