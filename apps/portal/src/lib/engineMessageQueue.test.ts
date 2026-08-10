import { describe, expect, it } from "vitest";
import type { PortalToEngineMessage } from "@civ/protocol";
import { enqueuePendingEngineMessage } from "./engineMessageQueue";

function bootstrap(seed: number): PortalToEngineMessage {
  return {
    type: "INIT_MAP",
    width: seed,
    height: 1,
    mapData: {},
    units: [],
  };
}

describe("engine reconnect queue", () => {
  it("keeps only the latest reconstructive bootstrap", () => {
    const first = bootstrap(1);
    const second = bootstrap(2);

    expect(enqueuePendingEngineMessage([first], second)).toEqual([second]);
  });

  it("drops stale input and visual deltas while disconnected", () => {
    const scene = bootstrap(3);
    const pending = [scene];

    const afterInput = enqueuePendingEngineMessage(pending, {
      type: "INPUT_WHEEL",
      deltaY: 120,
    });
    const afterDelta = enqueuePendingEngineMessage(afterInput, {
      type: "FOCUS_HEX",
      coord: { q: 4, r: 2 },
    });

    expect(afterDelta).toEqual([scene]);
  });
});
