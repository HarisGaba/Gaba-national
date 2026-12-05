import { permanentRedirect } from "next/navigation";

/** Old /pages/<slug> links (before policy pages moved to /policies). */
export default async function OldInfoPage({ params }: { params: Promise<{ slug: string }> }) {
  permanentRedirect(`/policies/${(await params).slug}`);
}
