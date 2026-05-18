import type { WorldgenSummary } from "@civ/logic";

export interface ComparisonRow {
  readonly label: string;
  readonly current: string;
  readonly comparison: string;
  readonly delta: string;
}

export interface WorldgenComparisonData {
  readonly overviewRows: ComparisonRow[];
  readonly climateRows: ComparisonRow[];
  readonly reliefRows: ComparisonRow[];
  readonly featureRows: ComparisonRow[];
  readonly resourceRows: ComparisonRow[];
}

interface CountRowDraft {
  readonly label: string;
  readonly current: number;
  readonly comparison: number;
  readonly delta: number;
}

function formatRatio(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatFloat(value: number): string {
  return value.toFixed(2);
}

function formatCount(value: number): string {
  return value.toLocaleString();
}

function formatSignedNumber(value: number, kind: "ratio" | "float" | "count"): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  const absolute = Math.abs(value);

  if (kind === "ratio") {
    return `${sign}${Math.round(absolute * 100)}%`;
  }

  if (kind === "float") {
    return `${sign}${absolute.toFixed(2)}`;
  }

  return `${sign}${absolute.toLocaleString()}`;
}

function buildRow(
  label: string,
  current: number,
  comparison: number,
  kind: "ratio" | "float" | "count",
): ComparisonRow {
  const formatter = kind === "ratio"
    ? formatRatio
    : kind === "float"
      ? formatFloat
      : formatCount;

  return {
    label,
    current: formatter(current),
    comparison: formatter(comparison),
    delta: formatSignedNumber(comparison - current, kind),
  };
}

function formatBucketLabel(value: string): string {
  return value
    .split("_")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function buildCountRows(
  currentCounts: Record<string, number | undefined>,
  comparisonCounts: Record<string, number | undefined>,
  options: {
    readonly exclude?: readonly string[];
    readonly limit?: number;
    readonly orderedKeys?: readonly string[];
  } = {},
): ComparisonRow[] {
  const excluded = new Set(options.exclude ?? []);
  const orderedKeys = options.orderedKeys ?? [];
  const orderIndex = new Map(orderedKeys.map((key, index) => [key, index]));
  const labels = new Set<string>([
    ...Object.keys(currentCounts),
    ...Object.keys(comparisonCounts),
  ]);

  const rows = [...labels]
    .filter((label) => !excluded.has(label))
    .map((label): CountRowDraft => {
      const current = currentCounts[label] ?? 0;
      const comparison = comparisonCounts[label] ?? 0;
      return {
        label,
        current,
        comparison,
        delta: comparison - current,
      };
    })
    .filter((row) => row.current !== 0 || row.comparison !== 0);

  rows.sort((left, right) => {
    const leftOrder = orderIndex.get(left.label);
    const rightOrder = orderIndex.get(right.label);
    if (leftOrder !== undefined || rightOrder !== undefined) {
      if (leftOrder === undefined) return 1;
      if (rightOrder === undefined) return -1;
      return leftOrder - rightOrder;
    }

    const deltaDiff = Math.abs(right.delta) - Math.abs(left.delta);
    if (deltaDiff !== 0) return deltaDiff;

    const totalDiff = (right.current + right.comparison) - (left.current + left.comparison);
    if (totalDiff !== 0) return totalDiff;

    return left.label.localeCompare(right.label);
  });

  return rows
    .slice(0, options.limit ?? rows.length)
    .map((row) => ({
      label: formatBucketLabel(row.label),
      current: formatCount(row.current),
      comparison: formatCount(row.comparison),
      delta: formatSignedNumber(row.delta, "count"),
    }));
}

export function buildWorldgenComparisonData(
  current: WorldgenSummary,
  comparison: WorldgenSummary,
): WorldgenComparisonData {
  return {
    overviewRows: [
      buildRow("Land ratio", current.landRatio, comparison.landRatio, "ratio"),
      buildRow("Land clusters", current.landClusters, comparison.landClusters, "count"),
      buildRow("Center land", current.centerLandRatio, comparison.centerLandRatio, "ratio"),
      buildRow("Edge water", current.edgeWaterRatio, comparison.edgeWaterRatio, "ratio"),
      buildRow("Ocean tiles", current.oceanTiles, comparison.oceanTiles, "count"),
      buildRow("Coast tiles", current.coastTiles, comparison.coastTiles, "count"),
      buildRow("River edges", current.riverEdges, comparison.riverEdges, "count"),
      buildRow("River sources", current.riverSources, comparison.riverSources, "count"),
      buildRow("Avg river length", current.averageRiverLength, comparison.averageRiverLength, "float"),
      buildRow("Lakes", current.lakeTiles, comparison.lakeTiles, "count"),
      buildRow("Cliffs", current.cliffEdges, comparison.cliffEdges, "count"),
    ],
    climateRows: [
      buildRow("Avg temp", current.averageTemperature, comparison.averageTemperature, "float"),
      buildRow("Avg moisture", current.averageMoisture, comparison.averageMoisture, "float"),
      buildRow("Warm land", current.warmLandTiles, comparison.warmLandTiles, "count"),
      buildRow("Cold land", current.coldLandTiles, comparison.coldLandTiles, "count"),
      buildRow("Dry land", current.dryLandTiles, comparison.dryLandTiles, "count"),
      buildRow("Wet land", current.wetLandTiles, comparison.wetLandTiles, "count"),
      buildRow("Tropical land", current.tropicalLandTiles, comparison.tropicalLandTiles, "count"),
      buildRow("Tropical rainforest", current.tropicalRainforestTiles, comparison.tropicalRainforestTiles, "count"),
      buildRow("Hill woods", current.hillWoodsTiles, comparison.hillWoodsTiles, "count"),
      buildRow("Hill rainforest", current.hillRainforestTiles, comparison.hillRainforestTiles, "count"),
    ],
    reliefRows: buildCountRows(
      current.reliefCounts as Record<string, number | undefined>,
      comparison.reliefCounts as Record<string, number | undefined>,
      { orderedKeys: ["flat", "hills", "mountains"] },
    ),
    featureRows: buildCountRows(
      current.featureCounts as Record<string, number | undefined>,
      comparison.featureCounts as Record<string, number | undefined>,
      { exclude: ["none"], limit: 6 },
    ),
    resourceRows: buildCountRows(
      current.resourceCounts as Record<string, number | undefined>,
      comparison.resourceCounts as Record<string, number | undefined>,
      { limit: 6 },
    ),
  };
}
