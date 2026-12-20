export type Include = "focusable" | "hidden" | "container";
export type ChildMode = "contain" | "combine" | "ignore";
export type Platform = "ios" | "android";

export type Bounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TreeNode = {
  id: string;
  children: TreeNode[];
};

export type A11yNode = {
  id: string;
  name: string;
  include: Include;
  children: ChildMode;
  order: number | null;
  heading: boolean;
  ios: {
    label: string;
    value: string;
    hint: string;
    traits: string[];
  };
  android: {
    contentDescription: string;
    role: string;
    state: string;
    traversalGroup: boolean;
    traversalIndex: number | null;
  };
  source: "inferred" | "designer";
  confidence: "high" | "medium" | "low";
  reason: string;
  bounds: Bounds | null;
};

export type ScreenModel = {
  fileKey: string;
  nodeId: string;
  name: string;
  width: number;
  height: number;
  imageUrl: string;
  nodes: Record<string, A11yNode>;
  tree: TreeNode;
  sequence: string[] | null;
};
