export interface PlayCanvasPickSinks {
  readonly pickGameplayHex: (hexId: string) => void;
  readonly inspectPreviewHex: (hexId: string) => void;
}

/**
 * Keeps explicit worldgen-stage inspection from changing the live gameplay
 * selection while routing normal production picks into the Zustand bridge.
 */
export function routePlayCanvasHexPick(
  stageInspectionEnabled: boolean,
  hexId: string,
  sinks: PlayCanvasPickSinks,
): void {
  if (stageInspectionEnabled) {
    sinks.inspectPreviewHex(hexId);
    return;
  }

  sinks.pickGameplayHex(hexId);
}
