import type { FigmaNode } from "@/lib/figma";
import type { A11yNode, ScreenModel, TreeNode } from "@/lib/a11y/types";

const HIDDEN_NAME = /\b(icon|divider|spacer|decoration|decorative|background)\b/i;
const BUTTON_NAME = /\b(button|btn|cta)\b/i;
const LINK_NAME = /\b(link)\b/i;
const INPUT_NAME = /\b(input|field|search|text field)\b/i;
const TOGGLE_NAME = /\b(toggle|switch|checkbox)\b/i;
const TAB_NAME = /\b(tab)\b/i;
const IMAGE_NAME = /\b(image|photo|avatar|illustration)\b/i;
const HEADING_NAME = /\b(title|heading|header)\b/i;

function hasImageFill(node: FigmaNode): boolean {
  return (node.fills ?? []).some((fill) => fill.visible !== false && fill.type === "IMAGE");
}

function textContent(node: FigmaNode): string {
  if (node.type === "TEXT" && node.characters?.trim()) return node.characters.trim();
  for (const child of node.children ?? []) {
    const text = textContent(child);
    if (text) return text;
  }
  return "";
}

function roleFor(node: FigmaNode): { role: string; trait: string; confidence: A11yNode["confidence"]; reason: string } {
  const name = node.name;
  if (BUTTON_NAME.test(name) || (node.type === "FRAME" && BUTTON_NAME.test(name))) {
    return { role: "button", trait: "button", confidence: "medium", reason: "Role guessed from the layer name." };
  }
  if (LINK_NAME.test(name)) return { role: "link", trait: "link", confidence: "medium", reason: "Role guessed from the layer name." };
  if (INPUT_NAME.test(name)) return { role: "input", trait: "text field", confidence: "medium", reason: "Role guessed from the layer name." };
  if (TOGGLE_NAME.test(name)) return { role: "toggle", trait: "switch", confidence: "medium", reason: "Role guessed from the layer name." };
  if (TAB_NAME.test(name)) return { role: "tab", trait: "tab", confidence: "medium", reason: "Role guessed from the layer name." };
  if (node.type === "TEXT") return { role: "text", trait: "static text", confidence: "high", reason: "Visible text is read as a text stop." };
  if (hasImageFill(node) || IMAGE_NAME.test(name)) {
    return { role: "image", trait: "image", confidence: "medium", reason: "Image role guessed from the fill or layer name." };
  }
  return { role: "text", trait: "static text", confidence: "low", reason: "Role guessed from the layer type." };
}

function labelFor(node: FigmaNode): { label: string; confidence: A11yNode["confidence"]; reason: string } {
  const text = textContent(node);
  if (text) return { label: text, confidence: "high", reason: "Label taken from visible text." };
  return { label: node.name, confidence: "low", reason: "Label came from the layer name." };
}

function makeNode(node: FigmaNode, include: A11yNode["include"], children: A11yNode["children"]): A11yNode {
  const label = labelFor(node);
  const role = roleFor(node);
  const heading = node.type === "TEXT" && HEADING_NAME.test(node.name);
  return {
    id: node.id,
    name: node.name,
    include,
    children,
    order: null,
    heading,
    ios: {
      label: label.label,
      value: "",
      hint: role.role === "button" ? "Double tap to activate." : "",
      traits: heading ? ["heading"] : [role.trait],
    },
    android: {
      contentDescription: label.label,
      role: role.role,
      state: "",
      traversalGroup: include === "container",
      traversalIndex: null,
    },
    source: "inferred",
    confidence: label.confidence === "low" || role.confidence === "low" ? "low" : role.confidence,
    reason: label.confidence === "low" ? label.reason : role.reason,
    bounds: node.absoluteBoundingBox ?? null,
  };
}

function classify(node: FigmaNode): A11yNode {
  const hidden = node.visible === false || node.opacity === 0 || HIDDEN_NAME.test(node.name);
  if (hidden) return makeNode(node, "hidden", "ignore");

  const isContainer = ["FRAME", "COMPONENT", "INSTANCE", "GROUP", "COMPONENT_SET"].includes(node.type);
  const looksLikeButton = BUTTON_NAME.test(node.name);
  if (looksLikeButton) return makeNode(node, "focusable", "combine");
  if (node.type === "TEXT" || hasImageFill(node) || IMAGE_NAME.test(node.name)) {
    return makeNode(node, "focusable", "ignore");
  }
  if (isContainer) {
    const childTexts = (node.children ?? []).filter((child) => child.type === "TEXT" || BUTTON_NAME.test(child.name));
    const combine = childTexts.length > 0 && (node.children ?? []).length <= 4 && BUTTON_NAME.test(node.name);
    return makeNode(node, "container", combine ? "combine" : "contain");
  }
  return makeNode(node, "hidden", "ignore");
}

function toTree(node: FigmaNode): TreeNode {
  return {
    id: node.id,
    children: (node.children ?? []).map(toTree),
  };
}

export function inferScreen(input: {
  fileKey: string;
  nodeId: string;
  imageUrl: string;
  frame: FigmaNode;
}): ScreenModel {
  const nodes: Record<string, A11yNode> = {};

  const visit = (node: FigmaNode) => {
    nodes[node.id] = classify(node);
    for (const child of node.children ?? []) visit(child);
  };
  visit(input.frame);

  const root = nodes[input.frame.id];
  if (root) {
    root.include = "container";
    root.children = "contain";
    root.android.traversalGroup = true;
  }

  const bounds = input.frame.absoluteBoundingBox;
  return {
    fileKey: input.fileKey,
    nodeId: input.nodeId,
    name: input.frame.name,
    width: bounds?.width ?? 390,
    height: bounds?.height ?? 844,
    imageUrl: input.imageUrl,
    nodes,
    tree: toTree(input.frame),
    sequence: null,
  };
}
