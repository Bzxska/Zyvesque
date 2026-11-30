export interface DocBox {
  id: string;
  label?: string;
  left: number;
  right: number;
  centerX: number;
  top: number;
  bottom: number;
  centerY: number;
}

export interface AlignerGuide {
  axis: 'x' | 'y';
  pos: number;
  spanStart: number;
  spanEnd: number;
  kind: 'page-center' | 'origin' | 'element';
  label?: string;
}

export interface DragSnapInput {
  startBox: DocBox;
  dx: number;
  dy: number;
  targets: DocBox[];
  pageCenterX: number;
  homeCenter?: { x: number; y: number };
  origCoords: { x: number; y: number };
  threshold?: number;
}

export interface DragSnapResult {
  snappedDx: number;
  snappedDy: number;
  guides: AlignerGuide[];
}

export function createDocBox(
  id: string,
  rect: { left: number; right: number; top: number; bottom: number; width: number; height: number },
  scrollX = 0,
  scrollY = 0,
  label?: string
): DocBox {
  const left = rect.left + scrollX;
  const right = rect.right + scrollX;
  const top = rect.top + scrollY;
  const bottom = rect.bottom + scrollY;
  return {
    id,
    label,
    left,
    right,
    centerX: left + rect.width / 2,
    top,
    bottom,
    centerY: top + rect.height / 2,
  };
}

interface CandidateMatch {
  pos: number;
  delta: number;
  spanStart: number;
  spanEnd: number;
  kind: AlignerGuide['kind'];
  label?: string;
}

export function computeDragSnap(input: DragSnapInput): DragSnapResult {
  const threshold = input.threshold ?? 6;
  const { startBox, dx, dy, targets, pageCenterX, homeCenter } = input;

  const rawLeft = startBox.left + dx;
  const rawCenterX = startBox.centerX + dx;
  const rawRight = startBox.right + dx;

  const rawTop = startBox.top + dy;
  const rawCenterY = startBox.centerY + dy;
  const rawBottom = startBox.bottom + dy;

  const xMatches: CandidateMatch[] = [];
  const yMatches: CandidateMatch[] = [];

  // 1. Page horizontal center match (with dragged centerX)
  const pageCenterDelta = pageCenterX - rawCenterX;
  if (Math.abs(pageCenterDelta) <= threshold) {
    xMatches.push({
      pos: pageCenterX,
      delta: pageCenterDelta,
      spanStart: Math.min(rawTop, startBox.top) - 40,
      spanEnd: Math.max(rawBottom, startBox.bottom) + 40,
      kind: 'page-center',
      label: 'Төв',
    });
  }

  // 2. Home / baseline origin (X=0, Y=0) if provided
  if (homeCenter) {
    const homeDx = homeCenter.x - rawCenterX;
    if (Math.abs(homeDx) <= threshold) {
      xMatches.push({
        pos: homeCenter.x,
        delta: homeDx,
        spanStart: Math.min(rawTop, homeCenter.y) - 24,
        spanEnd: Math.max(rawBottom, homeCenter.y) + 24,
        kind: 'origin',
        label: 'X=0',
      });
    }
    const homeDy = homeCenter.y - rawCenterY;
    if (Math.abs(homeDy) <= threshold) {
      yMatches.push({
        pos: homeCenter.y,
        delta: homeDy,
        spanStart: Math.min(rawLeft, homeCenter.x) - 24,
        spanEnd: Math.max(rawRight, homeCenter.x) + 24,
        kind: 'origin',
        label: 'Y=0',
      });
    }
  }

  // 3. Edge & center alignment against all other visible text boxes
  for (const t of targets) {
    const xPairs: Array<{ dragCoord: number; targetCoord: number }> = [
      { dragCoord: rawLeft, targetCoord: t.left },
      { dragCoord: rawLeft, targetCoord: t.right },
      { dragCoord: rawCenterX, targetCoord: t.centerX },
      { dragCoord: rawRight, targetCoord: t.right },
      { dragCoord: rawRight, targetCoord: t.left },
    ];

    for (const pair of xPairs) {
      const delta = pair.targetCoord - pair.dragCoord;
      if (Math.abs(delta) <= threshold) {
        xMatches.push({
          pos: pair.targetCoord,
          delta,
          spanStart: Math.min(rawTop, t.top),
          spanEnd: Math.max(rawBottom, t.bottom),
          kind: 'element',
        });
      }
    }

    const yPairs: Array<{ dragCoord: number; targetCoord: number }> = [
      { dragCoord: rawTop, targetCoord: t.top },
      { dragCoord: rawTop, targetCoord: t.bottom },
      { dragCoord: rawCenterY, targetCoord: t.centerY },
      { dragCoord: rawBottom, targetCoord: t.bottom },
      { dragCoord: rawBottom, targetCoord: t.top },
    ];

    for (const pair of yPairs) {
      const delta = pair.targetCoord - pair.dragCoord;
      if (Math.abs(delta) <= threshold) {
        yMatches.push({
          pos: pair.targetCoord,
          delta,
          spanStart: Math.min(rawLeft, t.left),
          spanEnd: Math.max(rawRight, t.right),
          kind: 'element',
        });
      }
    }
  }

  // Choose smallest |delta| on each axis (preferring page-center / origin on ties)
  const kindRank: Record<AlignerGuide['kind'], number> = {
    'page-center': 0,
    origin: 1,
    element: 2,
  };

  let bestDeltaX = 0;
  if (xMatches.length > 0) {
    xMatches.sort((a, b) => {
      const diff = Math.abs(a.delta) - Math.abs(b.delta);
      if (Math.abs(diff) > 0.25) return diff;
      return kindRank[a.kind] - kindRank[b.kind];
    });
    bestDeltaX = xMatches[0].delta;
  }

  let bestDeltaY = 0;
  if (yMatches.length > 0) {
    yMatches.sort((a, b) => {
      const diff = Math.abs(a.delta) - Math.abs(b.delta);
      if (Math.abs(diff) > 0.25) return diff;
      return kindRank[a.kind] - kindRank[b.kind];
    });
    bestDeltaY = yMatches[0].delta;
  }

  const snappedDx = Math.round(dx + bestDeltaX);
  const snappedDy = Math.round(dy + bestDeltaY);

  // Collect all guides matching the final snapped position
  const activeGuides: AlignerGuide[] = [];

  const collectAxisGuides = (
    axis: 'x' | 'y',
    matches: CandidateMatch[],
    appliedDelta: number,
    otherShift: number
  ) => {
    const matched = matches.filter((m) => Math.abs(m.delta - appliedDelta) <= 0.75);
    const merged: CandidateMatch[] = [];
    for (const m of matched) {
      const existing = merged.find((g) => Math.abs(g.pos - m.pos) <= 1);
      const adjStart =
        m.kind === 'element'
          ? Math.min(m.spanStart, (axis === 'x' ? startBox.top : startBox.left) + otherShift)
          : m.spanStart;
      const adjEnd =
        m.kind === 'element'
          ? Math.max(m.spanEnd, (axis === 'x' ? startBox.bottom : startBox.right) + otherShift)
          : m.spanEnd;

      if (existing) {
        existing.spanStart = Math.min(existing.spanStart, adjStart);
        existing.spanEnd = Math.max(existing.spanEnd, adjEnd);
        if (kindRank[m.kind] < kindRank[existing.kind]) {
          existing.kind = m.kind;
          existing.label = m.label;
        }
      } else {
        merged.push({
          ...m,
          spanStart: adjStart,
          spanEnd: adjEnd,
        });
      }
    }

    for (const g of merged.slice(0, 4)) {
      activeGuides.push({
        axis,
        pos: g.pos,
        spanStart: g.spanStart,
        spanEnd: g.spanEnd,
        kind: g.kind,
        label: g.label,
      });
    }
  };

  if (xMatches.length > 0) {
    collectAxisGuides('x', xMatches, snappedDx - dx, snappedDy);
  }
  if (yMatches.length > 0) {
    collectAxisGuides('y', yMatches, snappedDy - dy, snappedDx);
  }

  return {
    snappedDx,
    snappedDy,
    guides: activeGuides,
  };
}
