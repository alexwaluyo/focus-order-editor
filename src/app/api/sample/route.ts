import { NextResponse } from "next/server";
import { inferScreen } from "@/lib/a11y/infer";
import { SAMPLE_FILE_KEY, SAMPLE_NODE_ID, sampleFrame } from "@/lib/sample";
import { readSessionToken } from "@/lib/session";

export async function GET() {
  const token = await readSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Enter a Figma personal access token first." }, { status: 401 });
  }

  return NextResponse.json(
    inferScreen({
      fileKey: SAMPLE_FILE_KEY,
      nodeId: SAMPLE_NODE_ID,
      imageUrl: "/sample-frame.svg",
      frame: sampleFrame,
    }),
  );
}
