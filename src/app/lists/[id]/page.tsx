import { ListView } from "@/components/ListView";

export default async function ListPage({ params }: PageProps<"/lists/[id]">) {
  const { id } = await params;
  return <ListView id={Number(id)} />;
}
