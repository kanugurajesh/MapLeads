import { PageTransition } from "@/components/PageTransition";
import { SearchResults } from "@/components/SearchResults";

export default async function SearchPage({ params }: PageProps<"/searches/[id]">) {
  const { id } = await params;
  return (
    <PageTransition>
      <SearchResults id={Number(id)} />
    </PageTransition>
  );
}
