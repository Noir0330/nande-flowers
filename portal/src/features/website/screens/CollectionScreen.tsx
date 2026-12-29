import { FeaturedProductCollections } from "../components/FeaturedProductCollections";
import { PageHeading } from "../components/PageHeading";
import { ProductGrid } from "../components/ProductGrid";
import { type CatalogCollection, getProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";

export function CollectionScreen({ collection }: { collection: CatalogCollection }) {
  const selectedProducts = collection.products.flatMap((slug) => {
    const product = getProduct(slug);
    return product ? [product] : [];
  });
  return (
    <main id="main" className="anchor website-collection-page">
      <PageHeading
        title={collection.title}
        breadcrumbs={[{ label: websiteCopy.common.shop, href: "/collections/all" }]}
        description={<p>{collection.description}</p>}
      />
      <section className="shopify-section shopify-section--main-collection website-catalog">
        <div className="color-scheme color-scheme--scheme-2">
          <div className="container">
            <div className="v-stack gap-6 sm:gap-12">
              <div className="collection">
                <div className="collection__main">
                  <ProductGrid products={selectedProducts} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <FeaturedProductCollections />
    </main>
  );
}
