import { SearchList } from "@/components/SearchList";
import { PageHeader } from "@/components/ui";

export default function SearchesPage() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <PageHeader title="Search history" subtitle="Every search you ran, with its results saved locally." />
      <SearchList title="All searches" />
    </div>
  );
}
