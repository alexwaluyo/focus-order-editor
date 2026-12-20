import type { A11yNode, ScreenModel, TreeNode } from "@/lib/a11y/types";

function geometry(a: A11yNode, b: A11yNode): number {
  const ay = a.bounds?.y ?? 0;
  const by = b.bounds?.y ?? 0;
  if (Math.abs(ay - by) > 8) return ay - by;
  return (a.bounds?.x ?? 0) - (b.bounds?.x ?? 0);
}

function siblingSort(ids: string[], nodes: Record<string, A11yNode>): string[] {
  return [...ids].sort((leftId, rightId) => {
    const left = nodes[leftId];
    const right = nodes[rightId];
    if (!left || !right) return 0;
    if (left.order != null || right.order != null) {
      return (left.order ?? 999) - (right.order ?? 999);
    }
    if (left.android.traversalIndex != null || right.android.traversalIndex != null) {
      return (left.android.traversalIndex ?? 0) - (right.android.traversalIndex ?? 0);
    }
    return geometry(left, right);
  });
}

function walk(tree: TreeNode, nodes: Record<string, A11yNode>, stops: string[]) {
  const node = nodes[tree.id];
  if (!node || node.include === "hidden") return;

  if (node.include === "focusable" || node.children === "combine") {
    stops.push(node.id);
    return;
  }

  const childIds = siblingSort(
    tree.children.map((child) => child.id),
    nodes,
  );
  for (const childId of childIds) {
    const child = tree.children.find((item) => item.id === childId);
    if (child) walk(child, nodes, stops);
  }
}

export function orderedStops(model: ScreenModel): string[] {
  const inferred: string[] = [];
  walk(model.tree, model.nodes, inferred);

  if (!model.sequence) return inferred;

  const remaining = new Set(inferred);
  const sequenced = model.sequence.filter((id) => remaining.delete(id));
  return [...sequenced, ...inferred.filter((id) => remaining.has(id))];
}

export function moveStop(sequence: string[], id: string, direction: -1 | 1): string[] {
  const index = sequence.indexOf(id);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= sequence.length) return sequence;
  const copy = [...sequence];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}
