"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ProductGrid } from "../components/ProductGrid";
import { SearchContentCards } from "../components/SearchContentCards";
import { SearchTabs } from "../components/SearchTabs";
import { WebsiteIcon } from "../components/WebsiteIcon";
import type { CatalogProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import {
  filterSearchProducts,
  type SearchSort,
  searchCatalog,
  searchPrice,
  searchSorts,
} from "../lib/search";

type SearchTab = "products" | "articles" | "pages";
const copy = websiteCopy.search;
const tabs: { id: SearchTab; label: string }[] = [
  { id: "products", label: copy.products },
  { id: "articles", label: copy.articles },
  { id: "pages", label: copy.pages },
];
const kinds = [
  { value: "", label: copy.allKinds },
  { value: "flowers", label: copy.bouquets },
  { value: "basket", label: copy.baskets },
  { value: "plant", label: copy.plants },
];
const sorts: { value: SearchSort; label: string }[] = [
  { value: "relevance", label: copy.relevance },
  { value: "price-ascending", label: copy.priceAscending },
  { value: "price-descending", label: copy.priceDescending },
];

export function SearchScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const id = useId();
  const sortRef = useRef<HTMLDetailsElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [priceError, setPriceError] = useState("");
  const query = (params.get("q") ?? "").trim().slice(0, 120);
  const activeTab = tabs.find((tab) => tab.id === params.get("tab"))?.id ?? "products";
  const sort = searchSorts.find((value) => value === params.get("sort_by")) ?? "relevance";
  const kind = kinds.find((item) => item.value === params.get("kind"))?.value ?? "";
  const min = searchPrice(params.get("min"));
  const max = searchPrice(params.get("max"));
  const results = searchCatalog(query);
  const filtered = filterSearchProducts(results.products, {
    min,
    max,
    kind: kind || undefined,
    sort,
  });
  const count = results.products.length + results.pages.length + results.articles.length;
  const hasFilters = !!kind || min !== undefined || max !== undefined;

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    // These filters only read the local catalog; keep URL/back navigation without a server round trip.
    const href = `/search?${next}`;
    if (href !== `${window.location.pathname}${window.location.search}`)
      window.history.pushState(null, "", href);
  }

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !sortRef.current?.contains(event.target))
        sortRef.current?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  function submitSearch(form: HTMLFormElement) {
    const value = String(new FormData(form).get("q") ?? "")
      .trim()
      .slice(0, 120);
    if (value) router.push(`/search?${new URLSearchParams({ q: value })}`);
  }

  function contentCards(type: "articles" | "pages") {
    const items = results[type].map((item) => ({
      title: item.title,
      image: item.image,
      description: item.paragraphs[0],
      href: type === "articles" ? `/blogs/news/${item.slug}` : `/pages/${item.slug}`,
    }));
    return items.length ? (
      <SearchContentCards items={items} />
    ) : (
      <p className="website-search-empty">{copy.noResults}</p>
    );
  }

  return (
    <main id="main" className="anchor website-search-page color-scheme color-scheme--scheme-1">
      <section className="website-search-heading section-spacing section-spacing--tight">
        <div className="container container--sm">
          <div className="v-stack gap-6 text-center">
            <h1 className="h2">{copy.title}</h1>
            {query ? (
              <p aria-live="polite">{copy.results(count, query)}</p>
            ) : (
              <>
                <p>{copy.empty}</p>
                <search>
                  <form
                    action="/search"
                    method="get"
                    className="website-search-empty-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      submitSearch(event.currentTarget);
                    }}
                  >
                    <label className="sr-only" htmlFor={`${id}-query`}>
                      {copy.inputLabel}
                    </label>
                    <input
                      id={`${id}-query`}
                      type="search"
                      name="q"
                      className="input"
                      placeholder={copy.placeholder}
                      maxLength={120}
                      required
                    />
                    <button
                      type="submit"
                      className="tap-area"
                      aria-label={websiteCopy.header.search}
                    >
                      <WebsiteIcon name="search" />
                    </button>
                  </form>
                </search>
              </>
            )}
          </div>
          {query ? (
            <SearchTabs
              id={id}
              tabs={tabs}
              value={activeTab}
              onChange={(tab) => update({ tab: tab === "products" ? null : tab })}
              label={copy.title}
            />
          ) : null}
        </div>
      </section>
      {query ? (
        <>
          <div
            role="tabpanel"
            id={`${id}-panel-products`}
            aria-labelledby={`${id}-tab-products`}
            hidden={activeTab !== "products"}
          >
            <div className="website-search-toolbar">
              <div className="container h-stack justify-between gap-4">
                <div className="h-stack gap-4">
                  <button
                    type="button"
                    className="h6 website-search-filter-toggle"
                    aria-expanded={filtersOpen}
                    aria-controls={`${id}-filters`}
                    onClick={() => setFiltersOpen(!filtersOpen)}
                  >
                    {copy.filter}
                  </button>
                  <span className="smallcaps text-subdued" aria-live="polite">
                    {copy.productCount(filtered.length)}
                  </span>
                </div>
                <details
                  ref={sortRef}
                  className="website-search-sort"
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.currentTarget.removeAttribute("open");
                      event.currentTarget.querySelector("summary")?.focus();
                    }
                  }}
                >
                  <summary className="smallcaps">
                    {copy.sort}
                    <span aria-hidden="true">⌄</span>
                  </summary>
                  <ul className="unstyled-list" aria-label={copy.sort}>
                    {sorts.map((item) => (
                      <li key={item.value}>
                        <button
                          type="button"
                          aria-pressed={sort === item.value}
                          onClick={() => {
                            update({ sort_by: item.value === "relevance" ? null : item.value });
                            sortRef.current?.removeAttribute("open");
                          }}
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </div>
            <div className="container website-search-results-layout">
              <aside
                id={`${id}-filters`}
                className={`website-search-filters${filtersOpen ? " is-open" : ""}`}
                aria-label={copy.filter}
              >
                {hasFilters ? (
                  <button
                    type="button"
                    className="link text-sm"
                    onClick={() => {
                      setPriceError("");
                      update({ min: null, max: null, kind: null });
                    }}
                  >
                    {copy.clear}
                  </button>
                ) : null}
                <details className="website-search-filter-section">
                  <summary className="h6">
                    {copy.kind}
                    <span aria-hidden="true">⌄</span>
                  </summary>
                  <fieldset className="v-stack gap-3">
                    <legend className="sr-only">{copy.kind}</legend>
                    {kinds.map((item) => (
                      <label key={item.value} className="h-stack gap-3">
                        <input
                          type="radio"
                          name={`${id}-kind`}
                          value={item.value}
                          checked={kind === item.value}
                          onChange={() => update({ kind: item.value || null })}
                        />
                        <span>{item.label}</span>
                        <span className="text-subdued">
                          (
                          {item.value
                            ? results.products.filter(
                                (product: CatalogProduct) => product.kind === item.value,
                              ).length
                            : results.products.length}
                          )
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </details>
                <details className="website-search-filter-section">
                  <summary className="h6">
                    {copy.price}
                    <span aria-hidden="true">⌄</span>
                  </summary>
                  <form
                    key={`${min}-${max}`}
                    className="v-stack gap-4"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      const lower = searchPrice(String(data.get("min") ?? ""));
                      const upper = searchPrice(String(data.get("max") ?? ""));
                      if (lower !== undefined && upper !== undefined && lower > upper) {
                        setPriceError(copy.invalidPrice);
                        return;
                      }
                      setPriceError("");
                      update({
                        min: lower === undefined ? null : String(lower),
                        max: upper === undefined ? null : String(upper),
                      });
                    }}
                  >
                    <label className="v-stack gap-2">
                      {copy.minPrice}
                      <input
                        type="number"
                        className="input"
                        name="min"
                        min={0}
                        step={1}
                        defaultValue={min ?? ""}
                        placeholder="220000"
                      />
                    </label>
                    <label className="v-stack gap-2">
                      {copy.maxPrice}
                      <input
                        type="number"
                        className="input"
                        name="max"
                        min={0}
                        step={1}
                        defaultValue={max ?? ""}
                        placeholder="450000"
                      />
                    </label>
                    {priceError ? (
                      <p role="alert" className="text-sm">
                        {priceError}
                      </p>
                    ) : null}
                    <button type="submit" className="button button--outline">
                      {copy.apply}
                    </button>
                  </form>
                </details>
              </aside>
              <div className="website-search-products">
                {filtered.length ? (
                  <ProductGrid products={filtered} />
                ) : (
                  <p className="website-search-empty" role="status">
                    {copy.noResults}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div
            className="container website-search-text-results"
            role="tabpanel"
            id={`${id}-panel-articles`}
            aria-labelledby={`${id}-tab-articles`}
            hidden={activeTab !== "articles"}
          >
            {contentCards("articles")}
          </div>
          <div
            className="container website-search-text-results"
            role="tabpanel"
            id={`${id}-panel-pages`}
            aria-labelledby={`${id}-tab-pages`}
            hidden={activeTab !== "pages"}
          >
            {contentCards("pages")}
          </div>
        </>
      ) : null}
    </main>
  );
}
