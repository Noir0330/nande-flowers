import { Suspense } from "react";
import { websiteCopy } from "@/features/website/data/copy";
import { SearchScreen } from "@/features/website/screens/SearchScreen";

export const metadata = { title: websiteCopy.search.title };

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="container section-spacing">
          <h1 className="h2">{websiteCopy.search.title}</h1>
        </main>
      }
    >
      <SearchScreen />
    </Suspense>
  );
}
