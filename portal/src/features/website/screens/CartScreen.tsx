"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuantitySelector } from "../components/QuantitySelector";
import { useWebsiteCart } from "../components/WebsiteCartProvider";
import { WebsiteImage } from "../components/WebsiteImage";
import { formatPrice, getProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { cartItemKey, MAX_CART_MESSAGE_LENGTH } from "../lib/cart";

export function CartScreen() {
  const { items, message, ready, subtotal, changeQuantity, setMessage } = useWebsiteCart();
  const copy = websiteCopy.cart;

  return (
    <main id="main" className="anchor website-cart-page">
      <section className="shopify-section shopify-section--main-cart">
        <div className="section-spacing color-scheme color-scheme--scheme-2">
          <div className="container container--lg">
            <div className="cart-page">
              <h1 className="h2 text-center">{copy.title}</h1>
              {!ready ? (
                <p role="status" className="text-center">
                  {copy.loading}
                </p>
              ) : !items.length ? (
                <div className="website-cart-empty v-stack gap-6 text-center">
                  <p>{copy.empty}</p>
                  <Button asChild className="button">
                    <Link prefetch={false} href="/collections/flowers">
                      {copy.continueShopping}
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="website-cart-content">
                  <table
                    className="website-cart-table table--reduce-border"
                    aria-label={copy.description}
                  >
                    <thead>
                      <tr className="smallcaps">
                        <th scope="col">{copy.product}</th>
                        <th scope="col">{copy.quantity}</th>
                        <th scope="col">{copy.lineTotal}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const product = getProduct(item.productSlug);
                        const variant = product?.variants.find(
                          (value) => value.id === item.variantId,
                        );
                        if (!product || !variant) return null;
                        const key = cartItemKey(item);
                        return (
                          <tr key={key}>
                            <td>
                              <div className="line-item">
                                <Link
                                  prefetch={false}
                                  href={`/products/${product.slug}`}
                                  className="line-item__media"
                                  aria-label={product.title}
                                >
                                  <WebsiteImage
                                    asset={product.images[0]}
                                    alt=""
                                    sizes="(max-width: 699px) 90px, 120px"
                                  />
                                </Link>
                                <div className="v-stack gap-2.5 website-cart-product-info">
                                  <Link
                                    prefetch={false}
                                    href={`/products/${product.slug}`}
                                    className="h6"
                                  >
                                    {product.title}
                                  </Link>
                                  <p className="text-subdued">{formatPrice(variant.price)}</p>
                                  <p className="smallcaps text-subdued">{variant.label}</p>
                                  {item.giftNote ? (
                                    <p className="text-sm website-cart-gift-note">
                                      {copy.giftNote} {item.giftNote}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                            <td className="website-cart-quantity-cell">
                              <div className="v-stack gap-2.5 website-cart-quantity-controls">
                                <QuantitySelector
                                  value={item.quantity}
                                  label={websiteCopy.quantity.productLabel(product.title)}
                                  onChange={(quantity) => changeQuantity(key, quantity)}
                                />
                                <button
                                  type="button"
                                  className="link text-sm"
                                  aria-label={copy.removeLabel(product.title)}
                                  onClick={() => changeQuantity(key, 0)}
                                >
                                  {copy.remove}
                                </button>
                              </div>
                            </td>
                            <td className="website-cart-line-total">
                              <span className="website-cart-mobile-label smallcaps text-subdued">
                                {copy.lineTotal}
                              </span>
                              {formatPrice(variant.price * item.quantity)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="cart-footer justify-between">
                    <div className="v-stack gap-3">
                      <label htmlFor="cart-card-message">{copy.cardMessage}</label>
                      <Textarea
                        id="cart-card-message"
                        className="input website-cart-message"
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        maxLength={MAX_CART_MESSAGE_LENGTH}
                        rows={4}
                        aria-describedby="cart-message-hint cart-message-length"
                      />
                      <p id="cart-message-hint" className="text-sm text-subdued">
                        {copy.messageHint}
                      </p>
                      <p id="cart-message-length" className="text-xs text-subdued">
                        {copy.messageLength(message.length, MAX_CART_MESSAGE_LENGTH)}
                      </p>
                      <Link
                        prefetch={false}
                        href="/collections/flowers"
                        className="link justify-self-start"
                      >
                        {copy.continueBrowsing}
                      </Link>
                    </div>
                    <div className="v-stack gap-5 website-cart-summary">
                      <p className="text-lg" aria-live="polite">
                        {copy.subtotal}: <span>{formatPrice(subtotal)}</span>
                      </p>
                      <div className="v-stack gap-2 text-subdued text-sm">
                        <p>{copy.deliveryNote}</p>
                        <Link
                          prefetch={false}
                          href="/pages/delivery-information"
                          className="link justify-self-end"
                        >
                          {copy.deliveryLink}
                        </Link>
                      </div>
                      <Button
                        type="button"
                        className="button"
                        disabled
                        aria-describedby="cart-checkout-notice"
                      >
                        {copy.checkout}
                      </Button>
                      <p id="cart-checkout-notice" className="text-sm text-subdued">
                        {copy.checkoutUnavailable}
                      </p>
                      <div className="website-cart-care-note text-sm text-subdued">
                        <p>{copy.careNote}</p>
                        <Link prefetch={false} href="/pages/care-guide" className="link">
                          {copy.careLink}
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
