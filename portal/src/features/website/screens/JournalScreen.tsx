import Link from "next/link";
import { PageHeading } from "../components/PageHeading";
import { WebsiteImage } from "../components/WebsiteImage";
import { articles, type JournalArticle } from "../data/catalog";
import { websiteCopy } from "../data/copy";

export function JournalScreen() {
  return (
    <main id="main" className="anchor">
      <PageHeading
        title={websiteCopy.journal.title}
        description={<p>{websiteCopy.journal.description}</p>}
      />
      <section className="container section-spacing section-spacing--tight">
        <div className="product-list website-product-list">
          {articles.map((article) => (
            <article key={article.slug} className="product-card">
              <Link prefetch={false} href={`/blogs/news/${article.slug}`} className="v-stack gap-5">
                <WebsiteImage
                  asset={article.image}
                  alt={article.title}
                  sizes="(max-width: 699px) 100vw, 33vw"
                  className="website-journal-image"
                />
                <h2 className="h5 text-center">{article.title}</h2>
              </Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export function JournalArticleScreen({ article }: { article: JournalArticle }) {
  return (
    <main id="main" className="anchor">
      <PageHeading
        title={article.title}
        breadcrumbs={[{ label: websiteCopy.journal.title, href: "/blogs/news" }]}
      />
      <article className="container container--sm section-spacing section-spacing--tight">
        <WebsiteImage
          asset={article.image}
          alt={article.title}
          loading="eager"
          sizes="(max-width: 999px) 100vw, 980px"
        />
        <div className="prose website-article-body">
          {article.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <Link prefetch={false} href="/blogs/news" className="link">
            {websiteCopy.journal.back}
          </Link>
        </div>
      </article>
    </main>
  );
}
