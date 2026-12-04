import { PageTransition } from "@/components/PageTransition";
import { SearchList } from "@/components/SearchList";
import { SearchPanel } from "@/components/SearchPanel";
import { PageHeader } from "@/components/ui";

export default function Home() {
  return (
    <PageTransition>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <PageHeader
          title="Find businesses to sell to"
          subtitle="Search Google Maps by PIN code, city, state or country. Get phone numbers, websites, emails and directions, then export to Excel or PDF."
        />
        <SearchPanel />
        <SearchList limit={6} />
      </div>
    </PageTransition>
  );
}
