import { ItemClient } from "./item-client";

export default async function ItemPage({ params }: { params: Promise<{ partId: string }> }) {
  const { partId } = await params;
  return <ItemClient partId={partId} />;
}
