"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { layerReachability } from "@/lib/a11y/order";
import type { ScreenModel, TreeNode } from "@/lib/a11y/types";
import { Badge } from "@/components/ui/badge";

function LayerRow({
  model,
  tree,
  depth,
  activeId,
  onSelect,
}: {
  model: ScreenModel;
  tree: TreeNode;
  depth: number;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const node = model.nodes[tree.id];
  const [expanded, setExpanded] = useState(true);
  if (!node) return null;

  const hasChildren = tree.children.length > 0;
  const selected = tree.id === activeId;
  const reachability = layerReachability(model, tree.id);

  return (
    <li>
      <div
        data-layer-id={tree.id}
        className={`flex items-center gap-1 rounded-lg px-1 py-1 ${
          selected ? "bg-primary text-primary-foreground" : "hover:bg-muted"
        }`}
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-md"
            aria-expanded={expanded}
            aria-label={expanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ) : (
          <span className="inline-flex size-6 shrink-0" aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={() => onSelect(tree.id)}
          aria-pressed={selected}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm"
        >
          <span className="truncate font-medium">{node.name}</span>
          {reachability === "hidden" ? (
            <Badge
              variant="secondary"
              className={selected ? "border-primary-foreground/40 bg-primary-foreground text-primary" : undefined}
            >
              Hidden
            </Badge>
          ) : null}
          {reachability === "hidden-by-parent" ? (
            <Badge
              variant="secondary"
              className={selected ? "border-primary-foreground/40 bg-primary-foreground text-primary" : undefined}
            >
              Hidden by parent
            </Badge>
          ) : null}
        </button>
      </div>
      {hasChildren && expanded ? (
        <ul>
          {tree.children.map((child) => (
            <LayerRow
              key={child.id}
              model={model}
              tree={child}
              depth={depth + 1}
              activeId={activeId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function LayerTree({
  model,
  activeId,
  onSelect,
}: {
  model: ScreenModel;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="grid gap-0.5 overflow-y-auto pr-1 lg:min-h-0 lg:flex-1" aria-label="Figma layers">
      <LayerRow model={model} tree={model.tree} depth={0} activeId={activeId} onSelect={onSelect} />
    </ul>
  );
}
