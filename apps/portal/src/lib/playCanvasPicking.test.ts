import { describe, expect, it, vi } from "vitest";
import { routePlayCanvasHexPick } from "./playCanvasPicking";

describe("play canvas pick routing", () => {
  it("routes live clicks to gameplay selection", () => {
    const pickGameplayHex = vi.fn();
    const inspectPreviewHex = vi.fn();

    routePlayCanvasHexPick(false, "2,-1", {
      pickGameplayHex,
      inspectPreviewHex,
    });

    expect(pickGameplayHex).toHaveBeenCalledWith("2,-1");
    expect(inspectPreviewHex).not.toHaveBeenCalled();
  });

  it("isolates stage-preview clicks from gameplay selection", () => {
    const pickGameplayHex = vi.fn();
    const inspectPreviewHex = vi.fn();

    routePlayCanvasHexPick(true, "2,-1", {
      pickGameplayHex,
      inspectPreviewHex,
    });

    expect(inspectPreviewHex).toHaveBeenCalledWith("2,-1");
    expect(pickGameplayHex).not.toHaveBeenCalled();
  });
});
