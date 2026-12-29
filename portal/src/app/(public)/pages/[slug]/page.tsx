import { notFound } from "next/navigation";
import { getInformationPage, informationPages } from "@/features/website/data/catalog";
import { getShowcase } from "@/features/website/data/showcases";
import { InformationScreen } from "@/features/website/screens/InformationScreen";
import { ShowcaseScreen } from "@/features/website/screens/ShowcaseScreen";

export const dynamicParams = false;
export const generateStaticParams = () => informationPages.map((page) => ({ slug: page.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: getInformationPage((await params).slug)?.title };
}

export default async function InformationPageRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const page = getInformationPage((await params).slug);
  if (!page) notFound();
  const showcase = getShowcase(page.slug);
  if (showcase) return <ShowcaseScreen page={page} showcase={showcase} />;
  return <InformationScreen page={page} />;
}
