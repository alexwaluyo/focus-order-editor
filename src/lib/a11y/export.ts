import { collectTreeIds, orderedStops } from "@/lib/a11y/order";
import type { A11yNode, ScreenModel } from "@/lib/a11y/types";

function ident(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9]+/g, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "element";
  return parts
    .map((part, index) => (index === 0 ? part.toLowerCase() : part[0].toUpperCase() + part.slice(1).toLowerCase()))
    .join("");
}

function swiftTraits(node: A11yNode): string {
  if (node.heading) return ".isHeader";
  const trait = node.ios.traits[0];
  if (trait === "button") return ".isButton";
  if (trait === "link") return ".isLink";
  if (trait === "image") return ".isImage";
  if (trait === "static text" || trait === "text") return ".isStaticText";
  return "";
}

function groupingNodes(model: ScreenModel): A11yNode[] {
  return collectTreeIds(model.tree)
    .map((id) => model.nodes[id])
    .filter((node): node is A11yNode => Boolean(node) && node.include !== "hidden");
}

export function exportSwift(model: ScreenModel): string {
  const stops = orderedStops(model);
  const lines = [
    `// Accessibility handoff for ${model.name}.`,
    "// Paste these modifiers onto the matching views. This does not generate the visual UI.",
    "",
  ];

  for (const node of groupingNodes(model)) {
    if (node.children === "contain") {
      lines.push(`// ${node.name}`);
      lines.push(`${ident(node.name)}`);
      lines.push("  .accessibilityElement(children: .contain)");
      lines.push("");
    }
  }

  stops.forEach((id, index) => {
    const node = model.nodes[id];
    if (!node) return;
    const priority = stops.length - index;
    lines.push(`// ${node.name}`);
    lines.push(`${ident(node.name)}`);
    lines.push(`  .accessibilityLabel("${escapeSwift(node.ios.label)}")`);
    if (node.ios.value) lines.push(`  .accessibilityValue("${escapeSwift(node.ios.value)}")`);
    if (node.ios.hint) lines.push(`  .accessibilityHint("${escapeSwift(node.ios.hint)}")`);
    const trait = swiftTraits(node);
    if (trait) lines.push(`  .accessibilityAddTraits(${trait})`);
    if (node.children === "combine") lines.push("  .accessibilityElement(children: .combine)");
    lines.push(`  .accessibilitySortPriority(${priority})`);
    lines.push("");
  });

  const hidden = Object.values(model.nodes).filter((node) => node.include === "hidden");
  for (const node of hidden) {
    lines.push(`// ${node.name}`);
    lines.push(`${ident(node.name)}.accessibilityHidden(true)`);
    lines.push("");
  }

  return lines.join("\n");
}

export function exportCompose(model: ScreenModel): string {
  const stops = orderedStops(model);
  const lines = [
    `// Accessibility handoff for ${model.name}.`,
    "// Paste these semantics onto the matching composables. This does not generate the visual UI.",
    "",
    "Modifier.semantics { isTraversalGroup = true }",
    "",
  ];

  for (const node of groupingNodes(model)) {
    if (node.children === "contain") {
      lines.push(`// ${node.name}`);
      lines.push(`${ident(node.name)}(`);
      lines.push("  modifier = Modifier.semantics { isTraversalGroup = true }");
      lines.push(")");
      lines.push("");
    }
    if (node.children === "combine") {
      lines.push(`// ${node.name}`);
      lines.push(`${ident(node.name)}(`);
      lines.push("  modifier = Modifier.semantics(mergeDescendants = true) {}");
      lines.push(")");
      lines.push("");
    }
  }

  stops.forEach((id, index) => {
    const node = model.nodes[id];
    if (!node) return;
    lines.push(`// ${node.name}`);
    lines.push(`${ident(node.name)}(`);
    lines.push(`  modifier = Modifier.semantics {`);
    lines.push(`    contentDescription = "${escapeKotlin(node.android.contentDescription)}"`);
    const role = composeRole(node.android.role);
    if (role) lines.push(`    role = Role.${role}`);
    if (node.android.state) lines.push(`    stateDescription = "${escapeKotlin(node.android.state)}"`);
    if (node.heading) lines.push("    heading()");
    lines.push(`    traversalIndex = ${index}f`);
    lines.push("  }");
    lines.push(")");
    lines.push("");
  });

  const hidden = Object.values(model.nodes).filter((node) => node.include === "hidden");
  for (const node of hidden) {
    lines.push(`// ${node.name}`);
    lines.push(`${ident(node.name)}(modifier = Modifier.clearAndSetSemantics { })`);
    lines.push("");
  }

  return lines.join("\n");
}

export function exportJson(model: ScreenModel): string {
  const spec = {
    fileKey: model.fileKey,
    nodeId: model.nodeId,
    name: model.name,
    width: model.width,
    height: model.height,
    nodes: model.nodes,
    tree: model.tree,
    sequence: model.sequence,
  };
  return JSON.stringify(spec, null, 2);
}

function composeRole(role: string): string | null {
  const value = role.trim().toLowerCase();
  if (value === "button") return "Button";
  if (value === "toggle" || value === "switch") return "Switch";
  if (value === "tab") return "Tab";
  if (value === "image") return "Image";
  if (value === "checkbox") return "Checkbox";
  return null;
}

function escapeSwift(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function escapeKotlin(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
