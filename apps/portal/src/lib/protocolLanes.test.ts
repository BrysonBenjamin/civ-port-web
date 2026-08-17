import { describe, expect, it } from "vitest";
import {
  getIpcMessageDirection,
  getIpcMessageLane,
  isHexClickedEvent,
  IPC_MESSAGE_DIRECTION_BY_TYPE,
  IPC_MESSAGE_LANE_BY_TYPE,
  type IpcMessageDirection,
  type IpcMessageLane,
  type IpcMessageType,
} from "@civ/protocol";

const EXPECTED_LANES = {
  INIT_MAP: "bootstrap",
  WORLDGEN_PREVIEW: "bootstrap",
  UPDATE_OVERLAY: "visual-delta",
  UPDATE_UNITS: "visual-delta",
  UPDATE_SELECTION: "visual-delta",
  UPDATE_VISIBILITY: "visual-delta",
  UNIT_MOVE: "visual-delta",
  FOCUS_UNIT: "visual-delta",
  FOCUS_HEX: "visual-delta",
  INPUT_CLICK: "input-relay",
  INPUT_KEY: "input-relay",
  INPUT_WHEEL: "input-relay",
  HEX_CLICKED: "input-relay",
  HEX_HOVERED: "input-relay",
  HEX_UNHOVERED: "input-relay",
  ENGINE_READY: "telemetry",
  ENGINE_PERF_METRIC: "telemetry",
  ENGINE_RENDER_DEBUG: "telemetry",
} as const satisfies Record<IpcMessageType, IpcMessageLane>;

const EXPECTED_DIRECTIONS = {
  INIT_MAP: "portal-to-engine",
  WORLDGEN_PREVIEW: "portal-to-engine",
  UPDATE_OVERLAY: "portal-to-engine",
  UPDATE_UNITS: "portal-to-engine",
  UPDATE_SELECTION: "portal-to-engine",
  UPDATE_VISIBILITY: "portal-to-engine",
  UNIT_MOVE: "portal-to-engine",
  FOCUS_UNIT: "portal-to-engine",
  FOCUS_HEX: "portal-to-engine",
  INPUT_CLICK: "portal-to-engine",
  INPUT_KEY: "portal-to-engine",
  INPUT_WHEEL: "portal-to-engine",
  HEX_CLICKED: "engine-to-portal",
  HEX_HOVERED: "engine-to-portal",
  HEX_UNHOVERED: "engine-to-portal",
  ENGINE_READY: "engine-to-portal",
  ENGINE_PERF_METRIC: "engine-to-portal",
  ENGINE_RENDER_DEBUG: "engine-to-portal",
} as const satisfies Record<IpcMessageType, IpcMessageDirection>;

describe("IPC protocol lanes", () => {
  it("keeps one exhaustive canonical lane assignment per active message type", () => {
    expect(IPC_MESSAGE_LANE_BY_TYPE).toEqual(EXPECTED_LANES);
    expect(IPC_MESSAGE_DIRECTION_BY_TYPE).toEqual(EXPECTED_DIRECTIONS);
  });

  it("resolves lanes from either a message type or a typed message", () => {
    expect(getIpcMessageLane("WORLDGEN_PREVIEW")).toBe("bootstrap");
    expect(getIpcMessageLane({ type: "INPUT_WHEEL", deltaY: 120 })).toBe("input-relay");
    expect(getIpcMessageLane({ type: "ENGINE_RENDER_DEBUG", scope: "assetFetch", payload: {} })).toBe("telemetry");
    expect(getIpcMessageDirection("HEX_CLICKED")).toBe("engine-to-portal");
  });

  it("uses the canonical HEX_CLICKED payload instead of page-local copies", () => {
    expect(isHexClickedEvent({
      type: "HEX_CLICKED",
      coord: { q: 2, r: -1 },
      intersectPoint: { x: 3, y: 0, z: 4 },
    })).toBe(true);
    expect(isHexClickedEvent({
      type: "HEX_CLICKED",
      coord: { q: 2, r: -1 },
    })).toBe(false);
  });
});
