"use client";

import { Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function LandingForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(body.error ?? "That token was not accepted.");
        return;
      }
      router.push("/studio");
      router.refresh();
    } catch {
      setError("The token could not be checked. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
      <div className="flex items-center gap-2">
        <Label htmlFor="figma-token">Figma personal access token</Label>
        <Popover>
          <PopoverTrigger
            aria-label="Why a Figma personal access token is needed"
            className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-foreground"
          >
            <Info className="size-4" />
          </PopoverTrigger>
          <PopoverContent side="top" align="start" className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-4 text-sm leading-6">
            <p>
              This app reads your Figma file, including the layer tree and a picture of the frame.
              Figma allows that read only with your own token. The token is used to read the file,
              not to edit the design.
            </p>
            <p>
              In Figma, open the account menu, then Settings, then the Security tab. Under Personal
              access tokens, generate a new token with File content set to read-only. Figma shows the
              token once, so copy it then.
            </p>
          </PopoverContent>
        </Popover>
      </div>
      <Input
        id="figma-token"
        name="token"
        type="password"
        autoComplete="off"
        value={token}
        onChange={(event) => setToken(event.target.value)}
        placeholder="Paste your token"
        aria-invalid={Boolean(error)}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending || token.trim().length === 0}>
        {pending ? "Checking token…" : "Continue"}
      </Button>
      <p className="text-sm text-muted-foreground">
        To try the sample screen without a Figma token, enter <span className="font-medium text-foreground">sample-preview</span>.
      </p>
    </form>
  );
}
