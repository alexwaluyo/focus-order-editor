import { isStop } from "@/lib/a11y/order";
import type { A11yNode, ChildMode, Include, Platform } from "@/lib/a11y/types";

const VALUE_ROLES = new Set(["toggle", "switch", "checkbox", "tab", "slider", "input", "text field"]);
const HINT_ROLES = new Set(["button", "link"]);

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

export function layerIsStop(node: A11yNode): boolean {
  return isStop(node);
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
