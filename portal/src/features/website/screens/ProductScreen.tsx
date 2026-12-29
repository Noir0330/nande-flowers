"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuantitySelector } from "../components/QuantitySelector";
import { useWebsiteCart } from "../components/WebsiteCartProvider";
import { WebsiteImage } from "../components/WebsiteImage";
import { type CatalogProduct, formatPrice } from "../data/catalog";
import { websiteCopy } from "../data/copy";

export function ProductScreen({ product }: { product: CatalogProduct }) {
  const router = useRouter();
  const optionId = useId();
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [gift, setGift] = useState(false);
  const [giftNote, setGiftNote] = useState("");
  const { addItem } = useWebsiteCart();
  const selected =
    product.variants.find((variant) => variant.id === variantId) ?? product.variants[0];
  return (
    <main id="main" className="anchor">
      <section className="shopify-section shopify-section--main-product website-product-page">
        <div className="section-spacing section-spacing--tight color-scheme color-scheme--scheme-2">
          <div className="container">
            <div className="product">
              <div className="product-gallery">
                <div className="product-gallery__image-list">
                  {product.images.map((image, index) => (
                    <div key={image.src} className="product-gallery__media">
                      <WebsiteImage
                        asset={image}
                        alt={`${product.title}${index ? ` — ${websiteCopy.product.imageView(index + 1)}` : ""}`}
                        sizes="(max-width: 999px) 100vw, 65vw"
                        loading={index === 0 ? "eager" : "lazy"}
                        fetchPriority={index === 0 ? "high" : "auto"}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="product-info website-product-info">
                <form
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
                  <div className="product-info__block-item" data-block-type="buy-buttons">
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
                  <div className="product-info__block-item prose" data-block-type="description">
                    {product.description.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                  <div className="product-info__block-item" data-block-type="more-information">
                    <Link
                      prefetch={false}
                      href={
                        product.kind === "plant"
                          ? "/collections/seasonal-collection"
                          : "/collections/flowers"
                      }
                      className="link"
                    >
                      {websiteCopy.product.backToCollection}
                    </Link>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
