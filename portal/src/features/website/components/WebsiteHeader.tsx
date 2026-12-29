"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import assets from "../data/assets.json";
import { websiteSearchItems } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import navigation from "../data/navigation.json";
import { useWebsiteCart } from "./WebsiteCartProvider";
import { WebsiteIcon } from "./WebsiteIcon";
import { WebsiteImage } from "./WebsiteImage";

type NavigationItem = (typeof navigation)[number];
type NavigationLink = { label: string; href: string; badge?: string };
type HeaderDialog = "menu" | "search" | "account" | null;

function closeMenus(header: HTMLElement | null) {
  header?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((menu) => {
    menu.open = false;
  });
}

function MenuLinks({ links }: { links: NavigationLink[] }) {
  return (
    <ul className="v-stack gap-2.5 unstyled-list">
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <Link
            prefetch={false}
            href={link.href}
            className={
              link.badge ? "link-faded h-stack gap-2 website-badged-menu-link" : "link-faded"
            }
          >
            {link.label}
            {link.badge ? (
              <span className="badge badge--custom badge--new">{link.badge}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MegaMenu({ item }: { item: NavigationItem }) {
  if (item.groups.length === 1 && !item.promos.length) {
    return (
      <ul className="header__dropdown-menu header__dropdown-menu--restrictable unstyled-list">
        {item.groups[0].links.map((link) => (
          <li key={link.href}>
            <Link prefetch={false} href={link.href} className="link-faded-reverse">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="mega-menu">
      <ul className="mega-menu__linklist unstyled-list">
        {item.groups.map((group) => (
          <li key={group.label} className="v-stack justify-items-start gap-5">
            <Link prefetch={false} href={group.href} className="h6">
              {group.label}
            </Link>
            <MenuLinks links={group.links} />
          </li>
        ))}
      </ul>
      <div className="mega-menu__promo">
        {item.promos.map((promo) => (
          <Link
            prefetch={false}
            key={promo.href}
            href={promo.href}
            className="v-stack justify-items-center gap-4 sm:gap-5 group"
          >
            <div className="overflow-hidden">
              <WebsiteImage
                asset={assets[promo.image as keyof typeof assets]}
                alt={promo.title}
                sizes="315px"
                className="zoom-image group-hover:zoom"
              />
            </div>
            <div className="v-stack text-center gap-2.5">
              <p className="h6">{promo.title}</p>
              <p className="smallcaps text-xs text-subdued">{promo.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function MobileNavigation({ onNavigate }: { onNavigate: () => void }) {
  return (
    <nav aria-label={websiteCopy.header.mobileNavigation} className="website-mobile-navigation">
      {navigation.map((item) =>
        item.groups.length ? (
          <details key={item.label}>
            <summary className="h6">{item.label}</summary>
            <div className="website-mobile-groups">
              {item.groups.map((group) => (
                <div key={group.label} className="v-stack gap-5">
                  <Link prefetch={false} href={group.href} className="h6" onClick={onNavigate}>
                    {group.label}
                  </Link>
                  <ul className="v-stack gap-2.5 unstyled-list">
                    {group.links.map((link) => (
                      <li key={`${link.href}-${link.label}`}>
                        <Link
                          prefetch={false}
                          href={link.href}
                          className="link-faded"
                          onClick={onNavigate}
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        ) : (
          <Link
            prefetch={false}
            key={item.label}
            href={item.href}
            className="h6"
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
}

export function WebsiteHeader() {
  const headerRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const { count } = useWebsiteCart();
  const [dialog, setDialog] = useState<HeaderDialog>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (pathname) {
      closeMenus(headerRef.current);
      setDialog(null);
    }
  }, [pathname]);

  useEffect(() => {
    const header = headerRef.current;
    function closeOnLeave() {
      closeMenus(header);
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target))
        closeMenus(headerRef.current);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      headerRef.current?.querySelector<HTMLElement>("details[open] > summary")?.focus();
      closeMenus(headerRef.current);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    header?.addEventListener("mouseleave", closeOnLeave);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      header?.removeEventListener("mouseleave", closeOnLeave);
    };
  }, []);

  useEffect(() => {
    const header = headerRef.current?.querySelector<HTMLElement>(".header");
    if (!header) return;
    function updateHeight() {
      // offsetHeight rounds away subpixels, leaving a visible seam above the hero.
      document.documentElement.style.setProperty(
        "--header-height",
        `${header?.getBoundingClientRect().height ?? 0}px`,
      );
    }
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    updateHeight();
    return () => observer.disconnect();
  }, []);

  const searchResults = search.trim()
    ? websiteSearchItems
        .filter((item) => item.title.toLowerCase().includes(search.trim().toLowerCase()))
        .slice(0, 8)
    : navigation.map((item) => ({ title: item.label, href: item.href }));
  const titles = {
    menu: websiteCopy.header.navigation,
    search: websiteCopy.header.search,
    account: websiteCopy.header.account,
  };

  return (
    <>
      <header
        ref={headerRef}
        id="shopify-section-sections--31224625135999__header"
        className="shopify-section shopify-section-group-header-group shopify-section--header"
      >
        <div className="header color-scheme color-scheme--scheme-2">
          <h1 className="header__logo">
            <Link
              prefetch={false}
              href="/"
              aria-label={websiteCopy.header.homeLabel}
              onClick={() => closeMenus(headerRef.current)}
            >
              <WebsiteImage
                asset={assets.logo}
                alt={websiteCopy.header.brandName}
                loading="eager"
                sizes="(max-width: 699px) 110px, 180px"
                className="header__logo-image"
              />
              <WebsiteImage
                asset={assets.logoWhite}
                alt=""
                loading="eager"
                sizes="(max-width: 699px) 110px, 180px"
                className="header__logo-image header__logo-image--transparent"
              />
            </Link>
          </h1>
          <nav
            className="header__primary-nav header__primary-nav--center"
            aria-label={websiteCopy.header.primaryNavigation}
          >
            <button
              type="button"
              className="md:hidden tap-area"
              aria-label={websiteCopy.header.menuButton}
              onClick={() => setDialog("menu")}
            >
              <WebsiteIcon name="menu" />
            </button>
            <ul className="contents unstyled-list md-max:hidden">
              {navigation.map((item) => (
                <li key={item.label} className="header__primary-nav-item">
                  {item.groups.length ? (
                    <details
                      className="header__menu-disclosure"
                      name="website-primary-navigation"
                      onPointerEnter={(event) => {
                        // A mouse can hover even when the device's primary input is touch.
                        if (event.pointerType === "mouse") event.currentTarget.open = true;
                      }}
                    >
                      <summary className="h6" data-title={item.label}>
                        {item.label}
                      </summary>
                      <MegaMenu item={item} />
                    </details>
                  ) : (
                    <Link
                      prefetch={false}
                      href={item.href}
                      className="block h6"
                      data-title={item.label}
                      onMouseEnter={() => closeMenus(headerRef.current)}
                      onClick={() => closeMenus(headerRef.current)}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <nav
            className="header__secondary-nav"
            aria-label={websiteCopy.header.secondaryNavigation}
          >
            <ul className="contents unstyled-list">
              {(["account", "search"] as const).map((name) => (
                <li
                  key={name}
                  className={`header__${name}-link${name === "account" ? " sm-max:hidden" : ""}`}
                >
                  <button
                    type="button"
                    className="tap-area"
                    aria-label={titles[name]}
                    onClick={() => {
                      closeMenus(headerRef.current);
                      setDialog(name);
                    }}
                  >
                    <WebsiteIcon name={name} />
                  </button>
                </li>
              ))}
              <li className="header__cart-link">
                <Link
                  prefetch={false}
                  href="/cart"
                  className="tap-area"
                  aria-label={count ? websiteCopy.header.cartLabel(count) : websiteCopy.header.cart}
                  onClick={() => closeMenus(headerRef.current)}
                >
                  <WebsiteIcon name="cart" />
                  {count ? (
                    <span className="website-cart-count" aria-hidden="true">
                      {count}
                    </span>
                  ) : null}
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <ResponsiveDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title={
          dialog === "menu" ? (
            <WebsiteImage asset={assets.logo} alt={websiteCopy.header.brandName} />
          ) : dialog ? (
            titles[dialog]
          ) : (
            ""
          )
        }
        description={
          dialog === "menu" ? websiteCopy.header.menuDescription : websiteCopy.header.brandName
        }
        closeLabel={websiteCopy.common.close}
        className={`website-dialog${dialog === "menu" ? " website-menu-dialog" : ""}`}
        bodyClassName="website-dialog-body"
      >
        {dialog === "menu" ? <MobileNavigation onNavigate={() => setDialog(null)} /> : null}
        {dialog === "search" ? (
          <div className="v-stack gap-5">
            <label htmlFor="website-search" className="h6">
              {websiteCopy.header.searchPrompt}
            </label>
            <Input
              id="website-search"
              type="search"
              className="input"
              placeholder={websiteCopy.header.searchPlaceholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ul
              className="v-stack gap-4 unstyled-list"
              aria-label={websiteCopy.header.searchResults}
            >
              {searchResults.map((item) => (
                <li key={item.href}>
                  <Link
                    prefetch={false}
                    href={item.href}
                    className="link"
                    onClick={() => setDialog(null)}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
            {!searchResults.length ? <p>{websiteCopy.header.noResults}</p> : null}
          </div>
        ) : null}
        {dialog === "account" ? <p>{websiteCopy.header.accountUnavailable}</p> : null}
      </ResponsiveDialog>
    </>
  );
}
