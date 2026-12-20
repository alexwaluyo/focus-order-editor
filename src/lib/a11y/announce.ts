import type { A11yNode, Platform } from "@/lib/a11y/types";

export function announcement(node: A11yNode, platform: Platform): string {
  if (platform === "ios") {
    const parts = [node.ios.label, node.ios.value, node.heading ? "heading" : node.ios.traits[0], node.ios.hint]
      .map((part) => part.trim())
      .filter(Boolean);
    return parts.join(", ");
  }

  const parts = [
    node.android.contentDescription,
    node.android.role,
    node.android.state,
  ]
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.join(", ");
}
