import type { WorldgenSummary } from "@civ/logic";

export interface ComparisonRow {
  readonly label: string;
  readonly current: string;
  readonly comparison: string;
  readonly delta: string;
}

export interface WorldgenComparisonData {
  readonly summaryRows: ComparisonRow[];
  readonly resourceRows: ComparisonRow[];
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

function buildResourceRows(current: WorldgenSummary, comparison: WorldgenSummary): ComparisonRow[] {
  const resourceTypes = new Set<string>([
    ...Object.keys(current.resourceCounts),
    ...Object.keys(comparison.resourceCounts),
  ]);

  return [...resourceTypes]
    .map((resource) => {
      const currentCount = current.resourceCounts[resource as keyof typeof current.resourceCounts] ?? 0;
      const comparisonCount = comparison.resourceCounts[resource as keyof typeof comparison.resourceCounts] ?? 0;
      return {
        label: resource,
        current: currentCount,
        comparison: comparisonCount,
        delta: comparisonCount - currentCount,
      };
    })
    .sort((a, b) => {
      const deltaDiff = Math.abs(b.delta) - Math.abs(a.delta);
      if (deltaDiff !== 0) return deltaDiff;
      const currentTotalDiff = b.comparison + b.current - (a.comparison + a.current);
      if (currentTotalDiff !== 0) return currentTotalDiff;
      return a.label.localeCompare(b.label);
    })
    .filter((row) => row.current !== 0 || row.comparison !== 0)
    .slice(0, 6)
    .map((row) => ({
      label: row.label,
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
    summaryRows: [
      buildRow("Land ratio", current.landRatio, comparison.landRatio, "ratio"),
      buildRow("Land clusters", current.landClusters, comparison.landClusters, "count"),
      buildRow("Center land", current.centerLandRatio, comparison.centerLandRatio, "ratio"),
      buildRow("Edge water", current.edgeWaterRatio, comparison.edgeWaterRatio, "ratio"),
      buildRow("River edges", current.riverEdges, comparison.riverEdges, "count"),
      buildRow("River sources", current.riverSources, comparison.riverSources, "count"),
      buildRow("Avg river length", current.averageRiverLength, comparison.averageRiverLength, "float"),
      buildRow("Lakes", current.lakeTiles, comparison.lakeTiles, "count"),
      buildRow("Cliffs", current.cliffEdges, comparison.cliffEdges, "count"),
      buildRow("Avg temp", current.averageTemperature, comparison.averageTemperature, "float"),
      buildRow("Avg moisture", current.averageMoisture, comparison.averageMoisture, "float"),
      buildRow("Warm land", current.warmLandTiles, comparison.warmLandTiles, "count"),
      buildRow("Cold land", current.coldLandTiles, comparison.coldLandTiles, "count"),
      buildRow("Dry land", current.dryLandTiles, comparison.dryLandTiles, "count"),
      buildRow("Wet land", current.wetLandTiles, comparison.wetLandTiles, "count"),
      buildRow("Ocean tiles", current.oceanTiles, comparison.oceanTiles, "count"),
      buildRow("Coast tiles", current.coastTiles, comparison.coastTiles, "count"),
    ],
    resourceRows: buildResourceRows(current, comparison),
  };
}
