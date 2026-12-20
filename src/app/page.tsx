import { redirect } from "next/navigation";
import { LandingForm } from "@/components/landing-form";
import { readSessionToken } from "@/lib/session";

export default async function HomePage() {
  const token = await readSessionToken();
  if (token) redirect("/studio");

  return (
    <main className="mx-auto flex min-h-full w-full max-w-xl flex-1 flex-col justify-center px-5 py-12">
      <p className="text-sm font-medium tracking-wide text-muted-foreground">Focus order editor</p>
      <h1 className="mt-3 font-heading text-4xl leading-tight text-foreground">
        See how a mobile screen will be read.
      </h1>
      <p className="mt-4 text-base leading-7 text-muted-foreground">
        Connect a Figma frame, preview a likely VoiceOver and TalkBack order, and adjust what gets
        spoken before you hand the screen to a developer.
      </p>
      <div className="mt-8 rounded-2xl border border-border bg-card p-5">
        <LandingForm />
      </div>
    </main>
  );
}
