import Link from "next/link";
import { type CatalogProduct, formatPrice } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { WebsiteImage } from "./WebsiteImage";

export function ProductGrid({ products }: { products: CatalogProduct[] }) {
  return (
    <div className="product-list website-product-list">
      {products.map((product) => (
        <article key={product.slug} className="product-card">
          <div className="product-card__figure">
            <Link
              prefetch={false}
              href={`/products/${product.slug}`}
              className="product-card__media"
              aria-label={product.title}
            >
              <WebsiteImage
                asset={product.images[0]}
                alt={product.title}
                sizes="(max-width: 699px) 50vw, 33vw"
                className="product-card__image product-card__image--primary aspect-natural"
              />
              {product.images[1] ? (
                <WebsiteImage
                  asset={product.images[1]}
                  alt=""
                  sizes="(max-width: 699px) 50vw, 33vw"
                  className="product-card__image product-card__image--secondary"
                  aria-hidden="true"
                />
              ) : null}
            </Link>
          </div>
          <div className="product-card__info">
            <div className="v-stack justify-items-center gap-2">
              <div className="v-stack justify-items-center gap-1">
                <Link
                  prefetch={false}
                  href={`/products/${product.slug}`}
                  className="product-title h6"
                >
                  {product.title}
                </Link>
                <p className="price-list h6 text-subdued">
                  {product.variants.length > 1 ? websiteCopy.product.fromPrice : ""}
                  {formatPrice(Math.min(...product.variants.map((variant) => variant.price)))}
                </p>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
