import { notFound } from "next/navigation";
import { getProduct, products } from "@/features/website/data/catalog";
import { ProductScreen } from "@/features/website/screens/ProductScreen";

export const dynamicParams = false;
export const generateStaticParams = () => products.map((product) => ({ slug: product.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: getProduct((await params).slug)?.title };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = getProduct((await params).slug);
  if (!product) notFound();
  return <ProductScreen key={product.slug} product={product} />;
}
