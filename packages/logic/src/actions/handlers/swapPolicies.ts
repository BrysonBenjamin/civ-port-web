/**
 * @file actions/handlers/swapPolicies.ts
 * @description Player Action: Swap the active Policy Card configuration.
 *
 * ADR-012 invariant maintained by perform():
 *   Every ActiveModifier with ID prefix `policy:${playerId}:` corresponds to
 *   exactly one effect of exactly one card in player.activeGovernment.slottedCards.
 *
 * The command carries the COMPLETE new slot configuration (not a diff).
 * perform() atomically removes old policy modifiers and mounts the new ones.
 */

import type {
  GameAction,
  GameState,
  SwapPoliciesCommand,
} from "../../types";
import type { ActiveModifier } from "../../modifiers/types";
import type { PolicyScopeTemplate } from "../../modifiers/types";
import type { ModifierScope } from "../../modifiers/types";
import {
  GOVERNMENT_FRAMES,
  POLICY_CARDS,
  isSlotCompatible,
  frameSlotCapacity,
} from "../../types/government";
import type { SlotType } from "../../types/government";
import { getActivePlayer } from "../../types";

// ─── Scope resolution ─────────────────────────────────────────────────────────

function resolveScope(template: PolicyScopeTemplate, playerId: string): ModifierScope {
  switch (template) {
    case "ALL_PLAYER_CITIES": return { kind: "ALL_CITIES_OF_PLAYER", playerId };
    case "ALL_PLAYER_UNITS":  return { kind: "ALL_UNITS_OF_PLAYER",  playerId };
  }
}

/** Stable modifier ID for a specific effect on a specific policy card. */
function policyModifierId(playerId: string, cardId: string, effectIndex: number): string {
  return `policy:${playerId}:${cardId}:${effectIndex}`;
}

/** Prefix used to identify all policy modifiers belonging to a player. */
function policyPrefix(playerId: string): string {
  return `policy:${playerId}:`;
}

// ─── Action ───────────────────────────────────────────────────────────────────

export const SwapPoliciesAction: GameAction<SwapPoliciesCommand> = {
  id: "SWAP_POLICIES",

  // ── VALIDATE ──────────────────────────────────────────────────────────────
  validate: (state: GameState, params: SwapPoliciesCommand) => {
    const activePlayer = getActivePlayer(state);
    if (params.playerId !== activePlayer.player_id) {
      return { valid: false, reason: `Policies can only be changed for the active player.` };
    }

    const player = state.players.find((p) => p.player_id === params.playerId);
    if (!player) {
      return { valid: false, reason: `Player ${params.playerId} not found.` };
    }

    if (!player.activeGovernment) {
      return { valid: false, reason: `Player ${params.playerId} has no active government.` };
    }

    const frame = GOVERNMENT_FRAMES[player.activeGovernment.frameId];
    if (!frame) {
      return { valid: false, reason: `Unknown government frame: ${player.activeGovernment.frameId}.` };
    }

    // ── Per-card checks ──────────────────────────────────────────────────────
    const seenCardIds = new Set<string>();
    for (const { slot, cardId } of params.slottedCards) {
      // 1. Card exists in blueprints
      const card = POLICY_CARDS[cardId];
      if (!card) {
        return { valid: false, reason: `Unknown policy card: ${cardId}.` };
      }

      // 2. Player has unlocked the card
      if (!player.unlockedCards.includes(cardId)) {
        return { valid: false, reason: `Player has not unlocked card: ${cardId}.` };
      }

      // 3. Slot type is compatible with card type
      if (!isSlotCompatible(slot, card.slot_type)) {
        return {
          valid: false,
          reason: `Cannot place ${card.slot_type} card "${cardId}" in ${slot} slot.`,
        };
      }

      // 4. No duplicate cards
      if (seenCardIds.has(cardId)) {
        return { valid: false, reason: `Duplicate card in configuration: ${cardId}.` };
      }
      seenCardIds.add(cardId);
    }

    // ── Capacity check ───────────────────────────────────────────────────────
    // Count how many cards land in each slot type after wildcard resolution.
    // A card in a WILDCARD slot counts against the WILDCARD capacity.
    const capacity = frameSlotCapacity(frame);
    const slotCounts: Record<SlotType, number> = {
      MILITARY: 0, ECONOMIC: 0, DIPLOMATIC: 0, WILDCARD: 0,
    };
    for (const { slot } of params.slottedCards) {
      slotCounts[slot] = (slotCounts[slot] ?? 0) + 1;
    }
    for (const slotType of Object.keys(slotCounts) as SlotType[]) {
      if (slotCounts[slotType] > capacity[slotType]) {
        return {
          valid: false,
          reason: `Too many ${slotType} cards: frame allows ${capacity[slotType]}, got ${slotCounts[slotType]}.`,
        };
      }
    }

    return { valid: true };
  },

  // ── PERFORM ───────────────────────────────────────────────────────────────
  perform: (state: GameState, params: SwapPoliciesCommand): GameState => {
    const playerIdx = state.players.findIndex((p) => p.player_id === params.playerId);
    const player = state.players[playerIdx];
    const prefix = policyPrefix(params.playerId);

    // 1. Unmount all existing policy modifiers for this player
    const pruned = state.activeModifiers.filter((m) => !m.id.startsWith(prefix));

    // 2. Mount modifiers for each newly slotted card
    const mounted: ActiveModifier[] = [];
    for (const { cardId } of params.slottedCards) {
      const card = POLICY_CARDS[cardId];
      for (let i = 0; i < card.modifiers.length; i++) {
        const pm = card.modifiers[i];
        mounted.push({
          id:     policyModifierId(params.playerId, cardId, i),
          scope:  resolveScope(pm.scope, params.playerId),
          effect: pm.effect,
        });
      }
    }

    // 3. Update player's activeGovernment.slottedCards
    const updatedPlayer = {
      ...player,
      activeGovernment: {
        ...player.activeGovernment!,
        slottedCards: params.slottedCards,
      },
    };

    const updatedPlayers = state.players.map((p, i) =>
      i === playerIdx ? updatedPlayer : p,
    );

    return {
      ...state,
      players:         updatedPlayers,
      activeModifiers: [...pruned, ...mounted],
      log: [
        ...state.log,
        `${player.name} adopted ${params.slottedCards.length} policy card(s).`,
      ],
    };
  },
};
