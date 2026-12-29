import { notFound } from "next/navigation";
import { collections, getCollection } from "@/features/website/data/catalog";
import { CollectionScreen } from "@/features/website/screens/CollectionScreen";

export const dynamicParams = false;
export const generateStaticParams = () =>
  collections.map((collection) => ({ slug: collection.slug.split("/") }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  return { title: getCollection((await params).slug.join("/"))?.title };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const collection = getCollection((await params).slug.join("/"));
  if (!collection) notFound();
  return <CollectionScreen collection={collection} />;
}
