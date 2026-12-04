import { SearchResults } from "@/components/SearchResults";

export default async function SearchPage({ params }: PageProps<"/searches/[id]">) {
  const { id } = await params;
  return <SearchResults id={Number(id)} />;
}
