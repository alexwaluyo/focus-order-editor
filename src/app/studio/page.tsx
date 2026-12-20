import { redirect } from "next/navigation";
import { StudioApp } from "@/components/studio-app";
import { readSessionToken, SAMPLE_TOKEN } from "@/lib/session";

export default async function StudioPage() {
  const token = await readSessionToken();
  if (!token) redirect("/");
  return <StudioApp sampleOnly={token === SAMPLE_TOKEN} />;
}
