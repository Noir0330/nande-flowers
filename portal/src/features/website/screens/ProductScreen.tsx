"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FeaturedProductCollections } from "../components/FeaturedProductCollections";
import { ProductCarousel } from "../components/ProductCarousel";
import { ProductGallery } from "../components/ProductGallery";
import { QuantitySelector } from "../components/QuantitySelector";
import { useWebsiteCart } from "../components/WebsiteCartProvider";
import { WebsiteImage } from "../components/WebsiteImage";
import { type CatalogProduct, formatPrice, getRecommendedProducts } from "../data/catalog";
import { websiteCopy } from "../data/copy";

export function ProductScreen({ product }: { product: CatalogProduct }) {
  const router = useRouter();
  const optionId = useId();
  const formId = `${optionId}-product-form`;
  const mainRef = useRef<HTMLElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [stickyVisible, setStickyVisible] = useState(false);
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [gift, setGift] = useState(false);
  const [giftNote, setGiftNote] = useState("");
  const { addItem } = useWebsiteCart();
  const selected =
    product.variants.find((variant) => variant.id === variantId) ?? product.variants[0];

  useEffect(() => {
    const info = infoRef.current;
    const buy = buyRef.current;
    const bar = barRef.current;
    if (!info || !buy || !bar) return;
    let frame = 0;
    function updateSticky() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setStickyVisible((buy?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY) < 0);
      });
    }
    function measure() {
      info?.style.setProperty(
        "--website-info-sticky-top",
        `${window.innerHeight - info.getBoundingClientRect().height - 20}px`,
      );
      mainRef.current?.style.setProperty(
        "--website-product-bar-height",
        `${bar?.getBoundingClientRect().height ?? 0}px`,
      );
      updateSticky();
    }
    const resize = new ResizeObserver(measure);
    resize.observe(info);
    resize.observe(bar);
    // A jump can skip the button entirely, so intersection changes alone are insufficient.
    window.addEventListener("scroll", updateSticky, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateSticky);
      resize.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <main
      ref={mainRef}
      id="main"
      className="anchor website-product-detail"
      data-sticky-cart={stickyVisible}
    >
      <section className="shopify-section shopify-section--main-product website-product-page">
        <div className="section-spacing section-spacing--tight color-scheme color-scheme--scheme-2">
          <div className="container container--lg">
            <div className="product">
              <ProductGallery product={product} />
              <div ref={infoRef} className="product-info website-product-info">
                <form
                  id={formId}
                  className="product-info__block-list website-product-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addItem({
                      productSlug: product.slug,
                      variantId: selected.id,
                      quantity,
                      giftNote: gift ? giftNote : "",
                    });
                    router.push("/cart");
                  }}
                >
                  <div className="product-info__block-item" data-block-type="title">
                    <h1 className="h3">{product.title}</h1>
                  </div>
                  <div className="product-info__block-item" data-block-type="price">
                    <p className="h4 text-subdued" aria-live="polite">
                      {formatPrice(selected.price)}
                    </p>
                  </div>
                  <div className="product-info__block-item" data-block-type="separator">
                    <hr />
                  </div>
                  <div className="product-info__block-item" data-block-type="variant-picker">
                    <fieldset className="variant-picker__option v-stack gap-2">
                      <legend>{product.optionLabel}:</legend>
                      <div className="variant-picker__option-values h-stack gap-2.5 wrap">
                        {product.variants.map((variant) => (
                          <div key={variant.id}>
                            <input
                              className="sr-only"
                              type="radio"
                              name={`${optionId}-variant`}
                              id={`${optionId}-${variant.id}`}
                              value={variant.id}
                              checked={selected.id === variant.id}
                              onChange={() => setVariantId(variant.id)}
                            />
                            <label className="block-swatch" htmlFor={`${optionId}-${variant.id}`}>
                              {variant.label}
                            </label>
                          </div>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                  <div className="product-info__block-item" data-block-type="quantity-selector">
                    <QuantitySelector value={quantity} onChange={setQuantity} />
                  </div>
                  <div
                    ref={buyRef}
                    className="product-info__block-item"
                    data-block-type="buy-buttons"
                  >
                    <div className="v-stack gap-4">
                      <label className="h-stack gap-3">
                        <input
                          className="checkbox"
                          type="checkbox"
                          checked={gift}
                          onChange={(event) => setGift(event.target.checked)}
                        />
                        {websiteCopy.product.giftOption}
                      </label>
                      {gift ? (
                        <div className="v-stack gap-2">
                          <label htmlFor={`${optionId}-note`}>
                            {websiteCopy.product.giftMessage}
                          </label>
                          <Textarea
                            id={`${optionId}-note`}
                            className="input"
                            maxLength={200}
                            value={giftNote}
                            onChange={(event) => setGiftNote(event.target.value)}
                          />
                        </div>
                      ) : null}
                      <Button type="submit" className="button website-add-cart">
                        {websiteCopy.product.addToCart}
                      </Button>
                    </div>
                  </div>
                  <div
                    className="product-info__block-item prose website-product-description"
                    data-block-type="description"
                  >
                    {product.description.map((paragraph, index) => (
                      <p key={paragraph}>{index === 1 ? <em>{paragraph}</em> : paragraph}</p>
                    ))}
                  </div>
                  <div
                    className="product-info__block-item v-stack gap-4"
                    data-block-type="more-information"
                  >
                    <Link
                      prefetch={false}
                      href="/pages/delivery-information"
                      className="product-info__more-info"
                    >
                      {websiteCopy.product.deliveryInformation}
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      prefetch={false}
                      href="/pages/care-guide"
                      className="product-info__more-info"
                    >
                      {websiteCopy.product.careInformation}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
      <div
        ref={barRef}
        className={`product-sticky-bar color-scheme color-scheme--scheme-2 website-product-sticky-bar${stickyVisible ? " is-visible" : ""}`}
        aria-hidden={!stickyVisible}
        inert={!stickyVisible}
      >
        <div className="product-sticky-bar__info h-stack gap-6">
          <WebsiteImage asset={product.images[0]} alt="" sizes="60px" />
          <div className="v-stack">
            <span className="h6">{product.title}</span>
            <span className="text-subdued">{formatPrice(selected.price)}</span>
          </div>
        </div>
        <Button type="submit" form={formId} className="button">
          {websiteCopy.product.addToCart}
        </Button>
      </div>
      <ProductCarousel
        products={getRecommendedProducts(product.slug)}
        title={websiteCopy.product.recommendations}
      />
      <FeaturedProductCollections />
    </main>
  );
}
