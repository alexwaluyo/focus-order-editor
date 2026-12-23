import type { FigmaNode } from "@/lib/figma";

export const SAMPLE_FILE_KEY = "sample";
export const SAMPLE_NODE_ID = "sample:home";

export const sampleFrame: FigmaNode = {
  id: SAMPLE_NODE_ID,
  name: "Saved places",
  type: "FRAME",
  absoluteBoundingBox: { x: 0, y: 0, width: 390, height: 844 },
  children: [
    {
      id: "sample:header",
      name: "Header",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 390, height: 72 },
      children: [
        {
          id: "sample:brand",
          name: "Harbor",
          type: "TEXT",
          characters: "Harbor",
          absoluteBoundingBox: { x: 24, y: 24, width: 80, height: 28 },
        },
        {
          id: "sample:icon",
          name: "icon decorative",
          type: "ELLIPSE",
          absoluteBoundingBox: { x: 334, y: 24, width: 24, height: 24 },
        },
      ],
    },
    {
      id: "sample:title",
      name: "Saved places",
      type: "TEXT",
      characters: "Saved places",
      absoluteBoundingBox: { x: 24, y: 96, width: 220, height: 36 },
    },
    {
      id: "sample:card",
      name: "Place card",
      type: "FRAME",
      absoluteBoundingBox: { x: 24, y: 156, width: 342, height: 248 },
      children: [
        {
          id: "sample:card-body",
          name: "Card body",
          type: "FRAME",
          absoluteBoundingBox: { x: 40, y: 172, width: 310, height: 216 },
          children: [
            {
              id: "sample:media",
              name: "Media",
              type: "FRAME",
              absoluteBoundingBox: { x: 40, y: 172, width: 310, height: 132 },
              children: [
                {
                  id: "sample:photo",
                  name: "Photo",
                  type: "RECTANGLE",
                  fills: [{ type: "IMAGE" }],
                  absoluteBoundingBox: { x: 40, y: 172, width: 310, height: 132 },
                },
              ],
            },
            {
              id: "sample:copy",
              name: "Copy",
              type: "FRAME",
              absoluteBoundingBox: { x: 40, y: 312, width: 260, height: 54 },
              children: [
                {
                  id: "sample:title-row",
                  name: "Title row",
                  type: "FRAME",
                  absoluteBoundingBox: { x: 40, y: 312, width: 160, height: 28 },
                  children: [
                    {
                      id: "sample:place",
                      name: "North pier",
                      type: "TEXT",
                      characters: "North pier",
                      absoluteBoundingBox: { x: 40, y: 312, width: 160, height: 28 },
                    },
                  ],
                },
                {
                  id: "sample:detail",
                  name: "Detail",
                  type: "TEXT",
                  characters: "Quiet water, open until dusk.",
                  absoluteBoundingBox: { x: 40, y: 344, width: 260, height: 22 },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "sample:button",
      name: "Button / Get directions",
      type: "FRAME",
      absoluteBoundingBox: { x: 24, y: 432, width: 342, height: 52 },
      children: [
        {
          id: "sample:button-label",
          name: "Get directions",
          type: "TEXT",
          characters: "Get directions",
          absoluteBoundingBox: { x: 130, y: 446, width: 130, height: 24 },
        },
      ],
    },
  ],
};
