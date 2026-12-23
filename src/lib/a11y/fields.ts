import { findTreeNode } from "@/lib/a11y/order";
import type { A11yNode, ChildMode, Include, Platform, ScreenModel, TreeNode } from "@/lib/a11y/types";

const VALUE_ROLES = new Set(["toggle", "switch", "checkbox", "tab", "slider", "input", "text field"]);
const HINT_ROLES = new Set(["button", "link"]);

export type RoleOption = {
  value: string;
  label: string;
};

const TALKBACK_ROLES: RoleOption[] = [
  { value: "button", label: "Button" },
  { value: "toggle", label: "Switch" },
  { value: "checkbox", label: "Checkbox" },
  { value: "tab", label: "Tab" },
  { value: "image", label: "Image" },
  { value: "text", label: "Text" },
  { value: "link", label: "Link" },
  { value: "input", label: "Text field" },
];

const VOICEOVER_TRAITS: RoleOption[] = [
  { value: "button", label: "Button" },
  { value: "link", label: "Link" },
  { value: "image", label: "Image" },
  { value: "static text", label: "Static text" },
  { value: "text field", label: "Text field" },
  { value: "switch", label: "Switch" },
  { value: "tab", label: "Tab" },
];

const ROLE_TO_TRAIT: Record<string, string> = {
  button: "button",
  toggle: "switch",
  switch: "switch",
  checkbox: "switch",
  tab: "tab",
  image: "image",
  text: "static text",
  "static text": "static text",
  link: "link",
  input: "text field",
  "text field": "text field",
};

const TRAIT_TO_ROLE: Record<string, string> = {
  button: "button",
  link: "link",
  image: "image",
  "static text": "text",
  text: "text",
  "text field": "input",
  input: "input",
  switch: "toggle",
  toggle: "toggle",
  tab: "tab",
  checkbox: "checkbox",
};

const BUTTON_NAME = /\b(button|btn|cta)\b/i;
const LINK_NAME = /\b(link)\b/i;
const INPUT_NAME = /\b(input|field|search|text field)\b/i;
const TOGGLE_NAME = /\b(toggle|switch)\b/i;
const CHECKBOX_NAME = /\b(checkbox)\b/i;
const TAB_NAME = /\b(tab)\b/i;
const IMAGE_NAME = /\b(image|photo|avatar|illustration)\b/i;

export function traitForRole(role: string): string {
  const key = role.trim().toLowerCase();
  return ROLE_TO_TRAIT[key] ?? role.trim();
}

export function roleForTrait(trait: string): string {
  const key = trait.trim().toLowerCase();
  return TRAIT_TO_ROLE[key] ?? trait.trim();
}

export function talkBackRoleLabel(role: string): string {
  const key = role.trim().toLowerCase();
  return TALKBACK_ROLES.find((option) => option.value === key)?.label ?? role;
}

export function voiceOverTraitLabel(trait: string): string {
  const key = trait.trim().toLowerCase();
  return VOICEOVER_TRAITS.find((option) => option.value === key)?.label ?? trait;
}

function likelyRole(node: A11yNode): string | null {
  const name = node.name;
  if (BUTTON_NAME.test(name)) return "button";
  if (LINK_NAME.test(name)) return "link";
  if (INPUT_NAME.test(name)) return "input";
  if (CHECKBOX_NAME.test(name)) return "checkbox";
  if (TOGGLE_NAME.test(name)) return "toggle";
  if (TAB_NAME.test(name)) return "tab";
  if (IMAGE_NAME.test(name) || /image role/i.test(node.reason)) return "image";
  if (/visible text/i.test(node.reason)) return "text";
  return node.android.role.trim().toLowerCase() || null;
}

function withCurrentOption(options: RoleOption[], current: string, labelFor: (value: string) => string): RoleOption[] {
  const value = current.trim();
  if (!value) return options;
  if (options.some((option) => option.value === value.toLowerCase())) return options;
  return [{ value, label: labelFor(value) }, ...options];
}

function orderLikelyFirst(options: RoleOption[], likely: string | null): RoleOption[] {
  if (!likely) return options;
  const match = options.find((option) => option.value === likely);
  if (!match) return options;
  return [match, ...options.filter((option) => option.value !== likely)];
}

export function roleOptions(node: A11yNode, platform: Platform): RoleOption[] {
  if (platform === "ios") {
    const current = node.ios.traits[0] ?? traitForRole(node.android.role);
    const likely = traitForRole(likelyRole(node) ?? "");
    return orderLikelyFirst(withCurrentOption(VOICEOVER_TRAITS, current, voiceOverTraitLabel), likely || null);
  }
  const current = node.android.role;
  return orderLikelyFirst(withCurrentOption(TALKBACK_ROLES, current, talkBackRoleLabel), likelyRole(node));
}

export function applyTalkBackRole(node: A11yNode, role: string): Pick<A11yNode, "ios" | "android"> {
  return {
    ios: { ...node.ios, traits: [traitForRole(role)] },
    android: { ...node.android, role },
  };
}

export function applyVoiceOverTrait(node: A11yNode, trait: string): Pick<A11yNode, "ios" | "android"> {
  return {
    ios: { ...node.ios, traits: [trait] },
    android: { ...node.android, role: roleForTrait(trait) },
  };
}

export function groupingOptions(include: Include): ChildMode[] {
  if (include === "container") return ["contain", "combine"];
  if (include === "focusable") return ["ignore", "combine"];
  return [];
}

export function defaultGrouping(include: Include, hasChildren: boolean): ChildMode {
  if (!hasChildren || include === "hidden") return "ignore";
  if (include === "container") return "contain";
  return "ignore";
}

export function groupingLabel(mode: ChildMode): string {
  if (mode === "contain") return "Keep children as separate stops";
  if (mode === "combine") return "Combine into one stop";
  return "Ignore children";
}

export function showValueField(node: A11yNode, platform: Platform): boolean {
  const role = node.android.role.trim().toLowerCase();
  const value = platform === "ios" ? node.ios.value : node.android.state;
  return VALUE_ROLES.has(role) || Boolean(value.trim());
}

export function showHintField(node: A11yNode, platform: Platform): boolean {
  if (platform !== "ios") return false;
  const role = node.android.role.trim().toLowerCase();
  return HINT_ROLES.has(role) || Boolean(node.ios.hint.trim());
}

export function coerceGrouping(include: Include, current: ChildMode, hasChildren: boolean): ChildMode {
  const options = groupingOptions(include);
  if (options.includes(current)) return current;
  return defaultGrouping(include, hasChildren);
}

function collectLeafLabels(model: ScreenModel, tree: TreeNode, labels: string[]) {
  const node = model.nodes[tree.id];
  if (!node || node.include === "hidden") return;
  if (tree.children.length === 0) {
    const label = node.ios.label.trim();
    if (label) labels.push(label);
    return;
  }
  for (const child of tree.children) collectLeafLabels(model, child, labels);
}

export function combinedSpokenLabel(model: ScreenModel, id: string): string {
  const tree = findTreeNode(model.tree, id);
  if (!tree) return model.nodes[id]?.ios.label ?? "";
  const labels: string[] = [];
  for (const child of tree.children) collectLeafLabels(model, child, labels);
  return labels.join(", ");
}
