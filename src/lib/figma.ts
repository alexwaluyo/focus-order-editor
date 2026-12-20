export type FigmaBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FigmaNode = {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  opacity?: number;
  characters?: string;
  absoluteBoundingBox?: FigmaBounds | null;
  fills?: Array<{ type?: string; visible?: boolean }>;
  children?: FigmaNode[];
};

export type ParsedFigmaUrl = {
  fileKey: string;
  nodeId: string | null;
};

const FIGMA_HOSTS = new Set(["figma.com", "www.figma.com"]);

export function parseFigmaUrl(raw: string): ParsedFigmaUrl | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }

  if (!FIGMA_HOSTS.has(url.hostname)) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  const kind = parts[0];
  const fileKey = parts[1];
  if (!fileKey || (kind !== "design" && kind !== "file" && kind !== "proto")) {
    return null;
  }

  const nodeParam = url.searchParams.get("node-id");
  const nodeId = nodeParam ? nodeParam.replace(/-/g, ":") : null;
  return { fileKey, nodeId };
}

export async function figmaGet<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`https://api.figma.com${path}`, {
    headers: { "X-Figma-Token": token },
    cache: "no-store",
  });

  if (response.status === 401 || response.status === 403) {
    throw new FigmaError("Figma rejected this token. Check that it is current and can read file content.", 401);
  }
  if (response.status === 404) {
    throw new FigmaError("Figma could not find that file or frame.", 404);
  }
  if (!response.ok) {
    throw new FigmaError("Figma could not complete that request.", response.status);
  }

  return (await response.json()) as T;
}

export class FigmaError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function collectFrames(node: FigmaNode, frames: Array<{ id: string; name: string; page: string }> = [], page = "") {
  const nextPage = node.type === "CANVAS" ? node.name : page;
  if (page && (node.type === "FRAME" || node.type === "COMPONENT" || node.type === "COMPONENT_SET")) {
    frames.push({ id: node.id, name: node.name, page: nextPage });
  }
  for (const child of node.children ?? []) {
    if (node.type === "DOCUMENT" || node.type === "CANVAS") {
      collectFrames(child, frames, nextPage);
    }
  }
  return frames;
}
