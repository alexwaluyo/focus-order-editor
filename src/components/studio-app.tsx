"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Info, X } from "lucide-react";
import { selectionCaption } from "@/lib/a11y/announce";
import { exportCompose, exportJson, exportSwift } from "@/lib/a11y/export";
import {
  applyTalkBackRole,
  applyVoiceOverTrait,
  coerceGrouping,
  combinedSpokenLabel,
  groupingLabel,
  groupingOptions,
  roleOptions,
  showHintField,
  showValueField,
  talkBackRoleLabel,
  traitForRole,
  voiceOverTraitLabel,
} from "@/lib/a11y/fields";
import {
  collectTreeIds,
  findTreeNode,
  isStop,
  layerPath,
  layerReachability,
  moveStop,
  orderedStops,
} from "@/lib/a11y/order";
import type { A11yNode, Bounds, Platform, ScreenModel } from "@/lib/a11y/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

function SoundWave({ speaking }: { speaking: boolean }) {
  return (
    <span className={`soundwave ${speaking ? "is-speaking" : ""}`} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

function VoiceSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={checked ? "Voice: On" : "Voice: Off"}
      onClick={() => onCheckedChange(!checked)}
      className={`relative inline-flex h-7 w-[7.75rem] shrink-0 items-center rounded-full px-1 text-[11px] font-medium transition-colors ${
        checked ? "bg-primary text-primary-foreground" : "bg-input text-foreground"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 size-6 rounded-full bg-background shadow-sm transition-[left] ${
          checked ? "left-[calc(100%-1.625rem)]" : "left-0.5"
        }`}
      />
      <span className={`relative z-10 w-full ${checked ? "pr-7 text-left pl-2" : "pl-7 text-right pr-2"}`}>
        {checked ? "Voice: On" : "Voice: Off"}
      </span>
    </button>
  );
}

function draftKey(model: ScreenModel) {
  return `foe-draft:${model.fileKey}:${model.nodeId}`;
}

function frameUrlError(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Paste a Figma frame URL.";

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Enter a full URL, starting with https://.";
  }

  if (url.hostname !== "figma.com" && url.hostname !== "www.figma.com") {
    return "Use a figma.com link.";
  }

  const parts = url.pathname.split("/").filter(Boolean);
  const kind = parts[0];
  const fileKey = parts[1];
  if (!fileKey || (kind !== "design" && kind !== "file" && kind !== "proto")) {
    return "Use a Figma design, file, or prototype link.";
  }

  if (!url.searchParams.get("node-id")) {
    return "Select the frame in Figma and copy a link that includes node-id.";
  }

  return null;
}

function loadDraft(model: ScreenModel): ScreenModel {
  try {
    const raw = localStorage.getItem(draftKey(model));
    if (!raw) return model;
    const saved = JSON.parse(raw) as ScreenModel;
    if (saved.fileKey !== model.fileKey || saved.nodeId !== model.nodeId) return model;
    const nodes = { ...model.nodes };
    for (const [id, node] of Object.entries(saved.nodes ?? {})) {
      if (nodes[id]) nodes[id] = node;
    }
    return { ...model, nodes, sequence: saved.sequence };
  } catch {
    return model;
  }
}

function overlayStyle(model: ScreenModel, bounds: Bounds) {
  const originX = model.nodes[model.nodeId]?.bounds?.x ?? 0;
  const originY = model.nodes[model.nodeId]?.bounds?.y ?? 0;
  const left = ((bounds.x - originX) / model.width) * 100;
  const top = ((bounds.y - originY) / model.height) * 100;
  const width = (bounds.width / model.width) * 100;
  const height = (bounds.height / model.height) * 100;
  return {
    left: `calc(${left}% - 3px)`,
    top: `calc(${top}% - 3px)`,
    width: `calc(${width}% + 6px)`,
    height: `calc(${height}% + 6px)`,
  };
}

function containsPoint(bounds: Bounds, x: number, y: number) {
  return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
}

function treeDepth(tree: ScreenModel["tree"], id: string, depth = 0): number {
  if (tree.id === id) return depth;
  for (const child of tree.children) {
    const match = treeDepth(child, id, depth + 1);
    if (match >= 0) return match;
  }
  return -1;
}

function layersAtPoint(model: ScreenModel, x: number, y: number): string[] {
  return collectTreeIds(model.tree)
    .map((id) => model.nodes[id])
    .filter((node): node is A11yNode => Boolean(node?.bounds && containsPoint(node.bounds, x, y)))
    .sort((left, right) => {
      const leftArea = (left.bounds?.width ?? 0) * (left.bounds?.height ?? 0);
      const rightArea = (right.bounds?.width ?? 0) * (right.bounds?.height ?? 0);
      if (leftArea !== rightArea) return leftArea - rightArea;
      return treeDepth(model.tree, right.id) - treeDepth(model.tree, left.id);
    })
    .map((node) => node.id);
}

function stopsAtPoint(model: ScreenModel, stopIds: string[], x: number, y: number): string[] {
  return stopIds
    .map((id) => model.nodes[id])
    .filter((node): node is A11yNode => Boolean(node?.bounds && containsPoint(node.bounds, x, y)))
    .sort((left, right) => {
      const leftArea = (left.bounds?.width ?? 0) * (left.bounds?.height ?? 0);
      const rightArea = (right.bounds?.width ?? 0) * (right.bounds?.height ?? 0);
      return leftArea - rightArea;
    })
    .map((node) => node.id);
}

function framePoint(model: ScreenModel, image: HTMLImageElement, clientX: number, clientY: number) {
  const rect = image.getBoundingClientRect();
  const originX = model.nodes[model.nodeId]?.bounds?.x ?? 0;
  const originY = model.nodes[model.nodeId]?.bounds?.y ?? 0;
  return {
    x: ((clientX - rect.left) / rect.width) * model.width + originX,
    y: ((clientY - rect.top) / rect.height) * model.height + originY,
  };
}

export function StudioApp({ sampleOnly }: { sampleOnly: boolean }) {
  const router = useRouter();
  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const lastLayerClick = useRef<{ x: number; y: number; id: string } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState<ScreenModel | null>(null);
  const [platform, setPlatform] = useState<Platform>("ios");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [speech, setSpeech] = useState(false);
  const [exportTab, setExportTab] = useState<"swift" | "compose" | "json">("swift");
  const [frameWidth, setFrameWidth] = useState(0);
  const [overviewFitWidth, setOverviewFitWidth] = useState(0);
  const [narrow, setNarrow] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  const [urlError, setUrlError] = useState("");
  const [copied, setCopied] = useState(false);

  const stops = useMemo(() => (model ? orderedStops(model) : []), [model]);
  const active = model && activeId ? model.nodes[activeId] : null;
  const activeIsStop = Boolean(active && model && isStop(active) && layerReachability(model, active.id) === "reachable");
  const activeHasChildren = Boolean(model && activeId && (findTreeNode(model.tree, activeId)?.children.length ?? 0) > 0);
  const caption = model && active ? selectionCaption(model, active, platform) : "";
  const selected = Boolean(active);
  const displayWidth = overviewFitWidth
    ? selected && !narrow
      ? overviewFitWidth * 1.5
      : overviewFitWidth
    : narrow
      ? 320
      : 280;

  useEffect(() => {
    if (!model) return;
    localStorage.setItem(draftKey(model), JSON.stringify(model));
  }, [model]);

  useEffect(() => {
    if (!speech || !active || !activeIsStop) {
      window.speechSynthesis.cancel();
      return;
    }
    const spokenId = active.id;
    const text = caption;
    let cancelled = false;

    function speakCaption() {
      if (cancelled) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onstart = () => setSpeakingId(spokenId);
      utterance.onend = () => setSpeakingId((current) => (current === spokenId ? null : current));
      utterance.onerror = () => setSpeakingId((current) => (current === spokenId ? null : current));
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.addEventListener("voiceschanged", speakCaption, { once: true });
    }
    speakCaption();

    return () => {
      cancelled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", speakCaption);
      window.speechSynthesis.cancel();
    };
  }, [speech, active, activeIsStop, caption]);

  useEffect(() => {
    if (!activeId || narrow) return;
    document.querySelector(`[data-stop-id="${CSS.escape(activeId)}"]`)?.scrollIntoView({
      block: "nearest",
    });
  }, [activeId, narrow]);

  useEffect(() => {
    function measure() {
      const isNarrow = !window.matchMedia("(min-width: 1024px)").matches;
      setNarrow(isNarrow);
      const workspace = workspaceRef.current;
      const canvas = canvasRef.current;
      const image = imageRef.current;
      if (image) setFrameWidth(image.clientWidth);
      if (!workspace || !model || selected) return;
      const padX = isNarrow ? 16 : 64;
      const padY = isNarrow ? 280 : 260;
      const maxW = Math.max(160, (canvas?.clientWidth ?? workspace.clientWidth) - padX);
      const maxH = Math.max(200, (canvas?.clientHeight ?? workspace.clientHeight) - padY);
      const scale = Math.min(maxW / model.width, maxH / model.height);
      setOverviewFitWidth(model.width * scale);
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (workspaceRef.current) observer.observe(workspaceRef.current);
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      if (longPressTimer.current != null) window.clearTimeout(longPressTimer.current);
    };
  }, [model, selected, narrow]);

  useEffect(() => {
    if (!active?.bounds || !model || !selected || narrow) return;
    const image = imageRef.current;
    const scroller = canvasRef.current;
    if (!image || !scroller) return;
    const originX = model.nodes[model.nodeId]?.bounds?.x ?? 0;
    const originY = model.nodes[model.nodeId]?.bounds?.y ?? 0;
    const imageRect = image.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const centerX =
      imageRect.left + ((active.bounds.x - originX + active.bounds.width / 2) / model.width) * imageRect.width;
    const centerY =
      imageRect.top + ((active.bounds.y - originY + active.bounds.height / 2) / model.height) * imageRect.height;
    const margin = 48;
    const visible =
      centerX >= scrollerRect.left + margin &&
      centerX <= scrollerRect.right - margin &&
      centerY >= scrollerRect.top + margin &&
      centerY <= scrollerRect.bottom - margin;
    if (visible) return;
    scroller.scrollBy({
      left: centerX - (scrollerRect.left + scrollerRect.width / 2),
      top: centerY - (scrollerRect.top + scrollerRect.height / 2),
    });
  }, [active, displayWidth, model, narrow, selected]);

  function clearSelection() {
    setActiveId(null);
    lastLayerClick.current = null;
    canvasRef.current?.scrollTo({ top: 0, left: 0 });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || !activeId || loadOpen || exportOpen) return;
      setActiveId(null);
      lastLayerClick.current = null;
      canvasRef.current?.scrollTo({ top: 0, left: 0 });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, loadOpen, exportOpen]);

  function applyModel(next: ScreenModel) {
    const restored = loadDraft(next);
    setModel(restored);
    setActiveId(null);
    setError("");
    lastLayerClick.current = null;
  }

  async function openSample() {
    setLoading(true);
    setError("");
    setStatus("Loading the sample screen…");
    try {
      const response = await fetch("/api/sample");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "The sample screen could not be opened.");
      applyModel(body as ScreenModel);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sample screen could not be opened.");
    } finally {
      setLoading(false);
    }
  }

  async function loadFigma() {
    const formatError = frameUrlError(url);
    if (formatError) {
      setUrlError(formatError);
      return;
    }

    setLoading(true);
    setError("");
    setUrlError("");
    setStatus("Reading the Figma frame…");
    try {
      const params = new URLSearchParams({ url: url.trim() });
      const response = await fetch(`/api/figma?${params.toString()}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "That Figma URL could not be loaded.");
      if (body.frames) {
        throw new Error("That link opens a file, not a frame. Select the frame in Figma and copy its link.");
      }
      applyModel(body as ScreenModel);
      setLoadOpen(false);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That Figma URL could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  function updateNode(id: string, patch: Partial<A11yNode>) {
    setModel((current) => {
      if (!current) return current;
      const node = current.nodes[id];
      if (!node) return current;
      return {
        ...current,
        nodes: {
          ...current.nodes,
          [id]: { ...node, ...patch, source: "designer", confidence: "high", reason: "Edited in the studio." },
        },
      };
    });
  }

  function selectLayer(id: string) {
    setActiveId(id);
  }

  function step(direction: -1 | 1) {
    if (stops.length === 0) return;
    if (!activeId) {
      selectLayer(direction === 1 ? stops[0] : stops[stops.length - 1]);
      return;
    }
    const index = stops.indexOf(activeId);
    if (index < 0) {
      selectLayer(direction === 1 ? stops[0] : stops[stops.length - 1]);
      return;
    }
    const next = stops[index + direction];
    if (next) selectLayer(next);
  }

  function moveListedStop(id: string, direction: -1 | 1) {
    setModel((current) =>
      current ? { ...current, sequence: moveStop(orderedStops(current), id, direction) } : current,
    );
    selectLayer(id);
  }

  function changeInclude(include: A11yNode["include"]) {
    if (!active || !model) return;
    const children = coerceGrouping(include, active.children, activeHasChildren);
    updateNode(active.id, {
      include,
      children,
      android: {
        ...active.android,
        traversalGroup: include === "container" || children === "contain",
      },
    });
  }

  function changeGrouping(children: A11yNode["children"]) {
    if (!active || !model) return;
    const combined = children === "combine" && active.source === "inferred" ? combinedSpokenLabel(model, active.id) : "";
    updateNode(active.id, {
      children,
      ios: combined ? { ...active.ios, label: combined } : active.ios,
      android: {
        ...active.android,
        contentDescription: combined || active.android.contentDescription,
        traversalGroup: active.include === "container" || children === "contain",
      },
    });
  }

  function selectNestedAt(clientX: number, clientY: number) {
    if (!model) return;
    const image = imageRef.current;
    if (!image) return;
    const { x, y } = framePoint(model, image, clientX, clientY);
    const hits = layersAtPoint(model, x, y);
    if (hits.length === 0) {
      selectLayer(model.tree.id);
      return;
    }

    const previous = lastLayerClick.current;
    const samePoint =
      previous && Math.abs(previous.x - x) < 2 && Math.abs(previous.y - y) < 2 && hits.includes(previous.id);
    const currentIndex = samePoint ? hits.indexOf(previous.id) : -1;
    const nextId = hits[(currentIndex + 1) % hits.length] ?? hits[0];
    lastLayerClick.current = { x, y, id: nextId };
    selectLayer(nextId);
  }

  function onPreviewClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    if (!model) return;
    if (event.metaKey || event.ctrlKey) {
      selectNestedAt(event.clientX, event.clientY);
      return;
    }

    const image = imageRef.current;
    if (!image) return;
    const { x, y } = framePoint(model, image, event.clientX, event.clientY);
    const hitStops = stopsAtPoint(model, stops, x, y);
    if (hitStops[0]) selectLayer(hitStops[0]);
  }

  function clearLongPress() {
    if (longPressTimer.current != null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function onPreviewPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse") return;
    longPressTriggered.current = false;
    clearLongPress();
    const clientX = event.clientX;
    const clientY = event.clientY;
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      selectNestedAt(clientX, clientY);
    }, 450);
  }

  const exportText = model
    ? exportTab === "swift"
      ? exportSwift(model)
      : exportTab === "compose"
        ? exportCompose(model)
        : exportJson(model)
    : "";

  const groupingChoices = active ? groupingOptions(active.include) : [];
  const showGrouping = Boolean(active && active.include !== "hidden" && activeHasChildren && groupingChoices.length > 0);
  const showSpoken = Boolean(active && activeIsStop);
  const stopIndex = active ? stops.indexOf(active.id) : -1;
  const selectedPath = model && active ? layerPath(model, active.id) : [];
  const selectedReachability = model && active ? layerReachability(model, active.id) : null;

  const stopTiles = model ? (
    <div className="flex flex-col gap-3">
      {active && !activeIsStop ? (
        <div className="rounded-xl border-2 border-primary bg-card px-3 py-3">
          <p className="text-sm text-muted-foreground">Selected layer</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="font-medium">{active.name}</p>
            {selectedReachability === "hidden" ? <Badge variant="secondary">Hidden</Badge> : null}
            {selectedReachability === "hidden-by-parent" ? (
              <Badge variant="secondary">Hidden by parent</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            This layer is not a swipe stop. Use the editor to change Include or Grouping.
          </p>
        </div>
      ) : null}

      <ol className="grid gap-2 pr-1">
        {stops.map((id, index) => {
          const node = model.nodes[id];
          if (!node) return null;
          const isSelected = id === activeId;
          return (
            <li key={id}>
              <div
                data-stop-id={id}
                className={`flex w-full flex-col gap-2 rounded-xl border-2 px-3 py-3 text-left ${
                  isSelected ? "border-primary" : "border-border"
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectLayer(id)}
                  aria-pressed={isSelected}
                  className="flex w-full items-start justify-between gap-2 text-left"
                >
                  <span className="font-medium">
                    {index + 1}. {platform === "ios" ? node.ios.label : node.android.contentDescription}
                  </span>
                  {node.confidence !== "high" ? <Badge variant="secondary">Guessed</Badge> : null}
                </button>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => moveListedStop(id, -1)}
                  >
                    <ArrowUp />
                    Move earlier
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={index === stops.length - 1}
                    onClick={() => moveListedStop(id, 1)}
                  >
                    <ArrowDown />
                    Move later
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  ) : null;

  const editorPanel =
    model && active ? (
      <aside id="element-editor" className="grid gap-3 rounded-2xl border-2 border-primary bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground">Element editor</p>
            <h2 className="font-medium">{active.name}</h2>
            {selectedPath.length > 1 ? (
              <nav aria-label="Layer path" className="mt-1 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                {selectedPath.map((item, index) => (
                  <span key={item.id} className="flex items-center gap-1">
                    {index > 0 ? <span aria-hidden="true">/</span> : null}
                    <button
                      type="button"
                      className={`underline-offset-2 hover:underline ${
                        item.id === active.id ? "font-medium text-foreground" : ""
                      }`}
                      onClick={() => selectLayer(item.id)}
                    >
                      {item.name}
                    </button>
                  </span>
                ))}
              </nav>
            ) : null}
            {stopIndex >= 0 ? <p className="text-sm text-muted-foreground">Stop {stopIndex + 1}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {active.include === "hidden" ? <Badge variant="secondary">Hidden</Badge> : null}
              {layerReachability(model, active.id) === "hidden-by-parent" ? (
                <Badge variant="secondary">Hidden by parent</Badge>
              ) : null}
              {active.confidence !== "high" ? <Badge variant="secondary">Guessed</Badge> : null}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={clearSelection} aria-label="Clear selection">
            <X />
          </Button>
        </div>

        <Label htmlFor="include">Include</Label>
        <select
          id="include"
          className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
          value={active.include}
          onChange={(event) => changeInclude(event.target.value as A11yNode["include"])}
        >
          <option value="focusable">Focusable</option>
          <option value="hidden">Hidden</option>
          <option value="container">Container</option>
        </select>

        {showGrouping ? (
          <>
            <Label htmlFor="children">Grouping</Label>
            <select
              id="children"
              className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
              value={groupingChoices.includes(active.children) ? active.children : groupingChoices[0]}
              onChange={(event) => changeGrouping(event.target.value as A11yNode["children"])}
            >
              {groupingChoices.map((mode) => (
                <option key={mode} value={mode}>
                  {groupingLabel(mode)}
                </option>
              ))}
            </select>
          </>
        ) : null}

        {showSpoken ? (
          <>
            <Label htmlFor="label">Spoken label</Label>
            <Input
              id="label"
              value={platform === "ios" ? active.ios.label : active.android.contentDescription}
              onChange={(event) => {
                const value = event.target.value;
                updateNode(active.id, {
                  ios: { ...active.ios, label: value },
                  android: { ...active.android, contentDescription: value },
                });
              }}
            />

            {showValueField(active, platform) ? (
              <>
                <Label htmlFor="value">Value or state</Label>
                <Input
                  id="value"
                  value={platform === "ios" ? active.ios.value : active.android.state}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateNode(active.id, {
                      ios: { ...active.ios, value },
                      android: { ...active.android, state: value },
                    });
                  }}
                />
              </>
            ) : null}

            {showHintField(active, platform) ? (
              <>
                <Label htmlFor="hint">VoiceOver hint</Label>
                <Input
                  id="hint"
                  value={active.ios.hint}
                  onChange={(event) => updateNode(active.id, { ios: { ...active.ios, hint: event.target.value } })}
                />
              </>
            ) : null}

            <Label htmlFor="role">{platform === "ios" ? "Trait" : "Role"}</Label>
            <Select
              value={
                platform === "ios" ? (active.ios.traits[0] ?? traitForRole(active.android.role)) : active.android.role
              }
              onValueChange={(value) => {
                if (!value) return;
                updateNode(active.id, platform === "ios" ? applyVoiceOverTrait(active, value) : applyTalkBackRole(active, value));
              }}
            >
              <SelectTrigger id="role" className="w-full" aria-label={platform === "ios" ? "Trait" : "Role"}>
                <SelectValue>
                  {(value) =>
                    platform === "ios" ? voiceOverTraitLabel(String(value ?? "")) : talkBackRoleLabel(String(value ?? ""))
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {roleOptions(active, platform).map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={active.heading}
                onCheckedChange={(checked) => updateNode(active.id, { heading: Boolean(checked) })}
              />
              Heading
            </label>
          </>
        ) : null}
      </aside>
    ) : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[96rem] items-center justify-between gap-3 px-4 py-3">
          <h1 className="font-heading text-2xl">Studio</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setExportOpen(true)} disabled={!model}>
              Export
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await fetch("/api/session", { method: "DELETE" });
                router.push("/");
                router.refresh();
              }}
            >
              Use a different token
            </Button>
          </div>
        </div>
      </header>

      {!model ? (
        <div className="flex flex-1 items-center justify-center px-4 py-6">
          <section
            aria-labelledby="studio-empty-heading"
            className="flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border-2 border-dotted border-neutral-300 bg-neutral-100 px-6 py-16 text-center sm:px-10"
          >
            <h2 id="studio-empty-heading" className="sr-only">
              Start the studio
            </h2>
            <Button
              size="lg"
              disabled={loading}
              onClick={() => {
                setError("");
                setUrlError("");
                setLoadOpen(true);
              }}
            >
              Load Figma design
            </Button>
            <Button variant="link" onClick={openSample} disabled={loading}>
              Open sample screen
            </Button>
            {sampleOnly ? (
              <p className="text-sm text-muted-foreground">
                sample-preview can open the sample screen. Enter a real Figma token to load a design.
              </p>
            ) : null}
            {loading && !loadOpen ? <p className="text-sm">Loading…</p> : null}
            {error && !loadOpen ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </section>
        </div>
      ) : (
        <div ref={workspaceRef} id="studio-workspace" className="relative flex min-h-0 flex-1">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={canvasRef}
            className={`relative min-h-0 flex-1 overflow-auto ${
              selected && narrow ? "pb-[min(58vh,32rem)]" : "pb-56"
            }`}
            onClick={(event) => {
              if (event.target === event.currentTarget) clearSelection();
            }}
          >
            <div
              className={`flex min-h-full py-6 ${
                selected && !narrow ? "items-start justify-start px-4" : "items-center justify-center px-2 sm:px-4"
              }`}
              onClick={(event) => {
                if (event.target === event.currentTarget) clearSelection();
              }}
            >
              <div className="group relative overflow-visible rounded-xl border border-border bg-muted p-4 pt-12 pl-8">
                <Button
                  variant="ghost"
                  size="sm"
                  data-load-design
                  className="absolute top-2 right-2 z-10 border border-[#1f3a34] bg-white/95 text-[#1f3a34] opacity-0 pointer-events-none hover:bg-white group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                  onClick={() => {
                    setError("");
                    setUrlError("");
                    setLoadOpen(true);
                  }}
                >
                  Load design
                </Button>
                <div className="relative" style={{ width: displayWidth }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={imageRef}
                    src={model.imageUrl}
                    alt={`${model.name} frame`}
                    data-frame-preview
                    className="block h-auto w-full rounded-xl"
                    onLoad={(event) => setFrameWidth(event.currentTarget.clientWidth)}
                  />
                  {stops.map((id, index) => {
                    const node = model.nodes[id];
                    if (!node?.bounds) return null;
                    const badge = Math.max(20, Math.min(26, (frameWidth || 390) * 0.064));
                    const isSelected = id === activeId;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectLayer(id)}
                        className={`pointer-events-none absolute rounded-md border-2 border-white ${
                          isSelected
                            ? "shadow-[0_0_0_3px_rgba(31,58,52,0.95)]"
                            : "shadow-[0_0_0_1px_rgba(31,58,52,0.7)]"
                        }`}
                        style={overlayStyle(model, node.bounds)}
                        aria-label={`Focus stop ${index + 1}: ${node.ios.label}`}
                        aria-pressed={isSelected}
                      >
                        <span
                          className={`absolute left-0 top-0 flex -translate-x-[115%] -translate-y-1/2 items-center justify-center rounded-full font-medium ${
                            isSelected ? "bg-primary text-primary-foreground" : "bg-background text-foreground ring-1 ring-[#1f3a34]"
                          }`}
                          style={{ width: badge, height: badge, fontSize: badge * 0.48 }}
                        >
                          {index + 1}
                        </span>
                      </button>
                    );
                  })}
                  {active?.bounds && !activeIsStop ? (
                    <div
                      className="pointer-events-none absolute rounded-md border-2 border-dashed border-white shadow-[0_0_0_2px_#1f3a34,0_0_0_4px_rgba(255,255,255,0.95)]"
                      style={overlayStyle(model, active.bounds)}
                      aria-hidden="true"
                    />
                  ) : null}
                  <button
                    type="button"
                    className="absolute inset-0 z-[1] cursor-pointer rounded-xl"
                    aria-label="Select a focus stop, or Command-click to select a nested layer"
                    onClick={onPreviewClick}
                    onPointerDown={onPreviewPointerDown}
                    onPointerUp={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onPointerLeave={clearLongPress}
                  />
                </div>
              </div>
            </div>
            <p className="sr-only">
              Click a stop to select it. Command-click, Control-click, or press and hold to select a nested layer.
            </p>
            {loading && !loadOpen ? <p className="px-4 text-center text-sm">Loading…</p> : null}
            {error && !loadOpen ? (
              <p role="alert" className="px-4 text-center text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>

          {selected && narrow ? (
            <div
              className="absolute inset-x-0 bottom-48 z-30 flex max-h-[min(46vh,25rem)] flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-lg"
              role="dialog"
              aria-label="Selected layer"
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-2">
                <p className="text-sm font-medium">Stops and editor</p>
                <Button variant="ghost" size="icon" onClick={clearSelection} aria-label="Close selected layer">
                  <X />
                </Button>
              </div>
              <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-4 pb-6">
                {stopTiles}
                {editorPanel}
              </div>
            </div>
          ) : null}

          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-40 flex justify-center px-3">
            <div className="pointer-events-auto flex w-full max-w-4xl flex-col gap-2 rounded-2xl border border-border bg-background/95 p-2 shadow-lg backdrop-blur sm:gap-3 sm:p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`flex h-4 items-center ${speech && speakingId === active?.id ? "text-primary" : "text-muted-foreground"}`}>
                    <SoundWave speaking={Boolean(speech && speakingId === active?.id)} />
                  </span>
                  <p className="whitespace-nowrap text-[14px] leading-none text-muted-foreground">
                    {platform === "ios" ? "VoiceOver" : "TalkBack"} caption
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Select
                    value={platform}
                    onValueChange={(value) => {
                      if (value === "ios" || value === "android") setPlatform(value);
                    }}
                  >
                    <SelectTrigger aria-label="Screen reader platform" size="sm">
                      <SelectValue>
                        {(value) => (value === "android" ? "TalkBack" : "VoiceOver")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end" alignItemWithTrigger={false}>
                      <SelectItem value="ios">VoiceOver</SelectItem>
                      <SelectItem value="android">TalkBack</SelectItem>
                    </SelectContent>
                  </Select>
                  <VoiceSwitch
                    checked={speech}
                    onCheckedChange={(checked) => {
                      setSpeech(checked);
                      if (!checked) {
                        window.speechSynthesis.cancel();
                        setSpeakingId(null);
                      }
                    }}
                  />
                  <Popover>
                    <PopoverTrigger
                      aria-label="About speak approximation"
                      className="inline-flex size-8 items-center justify-center text-foreground"
                    >
                      <Info className="size-4" />
                    </PopoverTrigger>
                    <PopoverContent side="top" align="end" className="w-72 p-3 text-sm leading-6">
                      Browser speech is an approximation. It does not match device VoiceOver or TalkBack.
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <p className="line-clamp-2 text-[15px] italic sm:text-[16px]">
                {caption || "Select a numbered stop to preview the announcement."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => step(-1)}>
                  Previous
                </Button>
                <Button variant="outline" onClick={() => step(1)}>
                  Next
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setModel((current) => (current ? { ...current, sequence: null } : current))}
                >
                  Reset order
                </Button>
              </div>
            </div>
          </div>
          </div>

          {selected && !narrow ? (
            <aside className="flex w-[min(28rem,42vw)] shrink-0 flex-col gap-3 overflow-y-auto border-l border-border bg-background p-4">
              {stopTiles}
              {editorPanel}
            </aside>
          ) : null}
        </div>
      )}

      <Dialog
        open={loadOpen}
        onOpenChange={(open) => {
          setLoadOpen(open);
          if (!open) {
            requestAnimationFrame(() => {
              document.querySelector<HTMLButtonElement>("[data-load-design]")?.blur();
            });
          }
        }}
      >
        <DialogContent className="sm:max-w-lg" showCloseButton>
          <DialogHeader>
            <DialogTitle>Load design</DialogTitle>
            <DialogDescription>
              In Figma, select the frame you want to review. Copy the link from the address bar, or right-click the frame and choose Copy link. The link should include node-id.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="figma-frame-url">Figma frame URL</Label>
            <Input
              id="figma-frame-url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (urlError) setUrlError("");
              }}
              onBlur={() => {
                if (url.trim()) setUrlError(frameUrlError(url) ?? "");
              }}
              placeholder="https://www.figma.com/design/…?node-id=…"
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? "figma-frame-url-error" : undefined}
            />
            {urlError ? (
              <p id="figma-frame-url-error" role="alert" className="text-sm text-destructive">
                {urlError}
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {loading ? <p className="text-sm text-muted-foreground">{status || "Loading…"}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLoadOpen(false)} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={() => loadFigma()} disabled={loading}>
              Load design
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={exportOpen}
        onOpenChange={(open) => {
          setExportOpen(open);
          if (!open) setCopied(false);
        }}
      >
        <DialogContent className="flex h-[min(40rem,calc(100vh-2rem))] flex-col overflow-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Code</DialogTitle>
            <DialogDescription>
              Copy the SwiftUI, Compose, or JSON handoff for this frame.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            <Button variant={exportTab === "swift" ? "default" : "outline"} onClick={() => setExportTab("swift")}>
              SwiftUI
            </Button>
            <Button variant={exportTab === "compose" ? "default" : "outline"} onClick={() => setExportTab("compose")}>
              Compose
            </Button>
            <Button variant={exportTab === "json" ? "default" : "outline"} onClick={() => setExportTab("json")}>
              JSON
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(exportText);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <Textarea
            readOnly
            value={exportText}
            className="h-full min-h-0 flex-1 resize-none overflow-y-auto font-mono text-xs [field-sizing:fixed]"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
