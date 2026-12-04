import { PageTransition } from "@/components/PageTransition";
import { ListView } from "@/components/ListView";

export default async function ListPage({ params }: PageProps<"/lists/[id]">) {
  const { id } = await params;
  return (
    <PageTransition>
      <ListView id={Number(id)} />
    </PageTransition>
  );
}
