import { NextResponse } from "next/server";
import { inferScreen } from "@/lib/a11y/infer";
import {
  collectFrames,
  figmaGet,
  FigmaError,
  parseFigmaUrl,
  type FigmaNode,
} from "@/lib/figma";
import { readSessionToken, SAMPLE_TOKEN } from "@/lib/session";

type FileResponse = {
  name: string;
  document: FigmaNode;
};

type NodesResponse = {
  nodes: Record<string, { document: FigmaNode } | null>;
};

type ImagesResponse = {
  images: Record<string, string | null>;
};

export async function GET(request: Request) {
  const token = await readSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Enter a Figma personal access token first." }, { status: 401 });
  }
  if (token === SAMPLE_TOKEN) {
    return NextResponse.json(
      { error: "sample-preview can open the sample screen only. Enter a real Figma token to load a file." },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const figmaUrl = url.searchParams.get("url") ?? "";
  const requestedNode = url.searchParams.get("nodeId");
  const parsed = parseFigmaUrl(figmaUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Paste a Figma file or frame URL." }, { status: 400 });
  }

  try {
    const nodeId = requestedNode || parsed.nodeId;
    if (!nodeId) {
      const file = await figmaGet<FileResponse>(
        token,
        `/v1/files/${parsed.fileKey}?depth=2`,
      );
      return NextResponse.json({
        fileKey: parsed.fileKey,
        fileName: file.name,
        frames: collectFrames(file.document),
      });
    }

    const nodes = await figmaGet<NodesResponse>(
      token,
      `/v1/files/${parsed.fileKey}/nodes?ids=${encodeURIComponent(nodeId)}`,
    );
    const frame = nodes.nodes[nodeId]?.document;
    if (!frame) {
      return NextResponse.json({ error: "That frame is not in this file." }, { status: 404 });
    }

    const images = await figmaGet<ImagesResponse>(
      token,
      `/v1/images/${parsed.fileKey}?ids=${encodeURIComponent(nodeId)}&format=png&scale=2`,
    );
    const imageUrl = images.images[nodeId];
    if (!imageUrl) {
      return NextResponse.json({ error: "Figma could not render that frame." }, { status: 502 });
    }

    return NextResponse.json(
      inferScreen({
        fileKey: parsed.fileKey,
        nodeId,
        imageUrl,
        frame,
      }),
    );
  } catch (error) {
    const status = error instanceof FigmaError ? error.status : 502;
    const message = error instanceof FigmaError ? error.message : "Figma could not load that design.";
    return NextResponse.json({ error: message }, { status });
  }
}
