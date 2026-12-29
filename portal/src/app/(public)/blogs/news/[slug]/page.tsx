import { notFound } from "next/navigation";
import { articles, getArticle } from "@/features/website/data/catalog";
import { JournalArticleScreen } from "@/features/website/screens/JournalScreen";

export const dynamicParams = false;
export const generateStaticParams = () => articles.map((article) => ({ slug: article.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: getArticle((await params).slug)?.title };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const article = getArticle((await params).slug);
  if (!article) notFound();
  return <JournalArticleScreen article={article} />;
}
