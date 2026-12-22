import { isStop, layerReachability } from "@/lib/a11y/order";
import type { A11yNode, Platform, ScreenModel } from "@/lib/a11y/types";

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

export function selectionCaption(model: ScreenModel, node: A11yNode, platform: Platform): string {
  const reachability = layerReachability(model, node.id);
  if (isStop(node) && reachability === "reachable") return announcement(node, platform);
  if (node.include === "hidden" || reachability === "hidden") {
    return "This layer is hidden from the screen reader.";
  }
  if (reachability === "hidden-by-parent") {
    return "This layer is not in the current swipe order because a parent hides, combines, or ignores its children.";
  }
  if (node.include === "container") {
    return "This container keeps its children as separate stops. It is not a swipe stop.";
  }
  return "This layer is not in the current swipe order.";
}
