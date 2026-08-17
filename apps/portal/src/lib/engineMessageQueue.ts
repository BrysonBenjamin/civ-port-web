import {
  getIpcMessageLane,
  type PortalToEngineMessage,
} from "@civ/protocol";

/**
 * Retain only reconstructive state while the renderer is disconnected.
 *
 * A later bootstrap fully replaces an earlier scene. Input is stale by the
 * time a reconnect completes, and visual deltas are replayed from the current
 * authoritative scene when connected subscribers emit their bootstrap.
 */
export function enqueuePendingEngineMessage(
  pending: readonly PortalToEngineMessage[],
  message: PortalToEngineMessage,
): PortalToEngineMessage[] {
  if (getIpcMessageLane(message) === "bootstrap") {
    return [message];
  }

  return [...pending];
}
