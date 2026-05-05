"use client";

import { useGameStore } from "@/store/useGameStore";
import {
  buildFoundCityName,
  formatUnitName,
  getSelectedUnit,
} from "@/components/playHelpers";

type Command = Parameters<ReturnType<typeof useGameStore.getState>["dispatch"]>[0];
type ImprovementType =
  | "farm"
  | "mine"
  | "quarry"
  | "solar_array"
  | "data_hub"
  | "trading_post";
type MoveUnitCommand = Extract<Command, { type: "MOVE_UNIT" }>;

const IMPROVEMENT_OPTIONS: ImprovementType[] = [
  "farm",
  "mine",
  "quarry",
  "solar_array",
  "data_hub",
  "trading_post",
];

export function UnitActionToolbar() {
  const state = useGameStore((store) => store.state);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const dispatch = useGameStore((store) => store.dispatch);
  const canDispatch = useGameStore((store) => store.canDispatch);

  const activePlayer = state.players[state.activePlayerIndex];
  const selectedUnit = getSelectedUnit(state.units, selectedUnitId);

  if (!selectedUnit || selectedUnit.owner_id !== activePlayer.player_id) {
    return null;
  }

  const targetHexId = selectedHexId ?? selectedUnit.position;
  const unitsAtTargetHex = state.units.filter((unit) => unit.position === targetHexId);
  const enemyTarget = unitsAtTargetHex.find(
    (unit) => unit.owner_id !== activePlayer.player_id,
  );

  const actionableCommands: Array<{
    id: string;
    label: string;
    description: string;
    command: Command;
  }> = [];

  const moveCommand: MoveUnitCommand = {
    type: "MOVE_UNIT",
    unit_id: selectedUnit.unit_id,
    target_hex: targetHexId,
  };
  const moveValidation =
    targetHexId !== selectedUnit.position ? canDispatch(moveCommand) : { valid: false };
  if (moveValidation.valid) {
    actionableCommands.push({
      id: "move",
      label: `Move to ${targetHexId}`,
      description: "Advance the selected unit to the highlighted neighboring hex.",
      command: moveCommand,
    });
  }

  if (enemyTarget) {
    const attackCommand: Command = {
      type: "ATTACK",
      attacker_id: selectedUnit.unit_id,
      target_id: enemyTarget.unit_id,
    };
    if (canDispatch(attackCommand).valid) {
      actionableCommands.push({
        id: "attack",
        label: `Attack ${formatUnitName(enemyTarget.type_id)}`,
        description: "Strike the enemy occupying the currently highlighted hex.",
        command: attackCommand,
      });
    }
  }

  if (selectedUnit.type_id === "SETTLER") {
    const foundCityCommand: Command = {
      type: "FOUND_CITY",
      unit_id: selectedUnit.unit_id,
      city_name: buildFoundCityName(state, activePlayer.player_id),
    };

    if (canDispatch(foundCityCommand).valid) {
      actionableCommands.push({
        id: "found-city",
        label: "Found City",
        description: `Establish ${buildFoundCityName(state, activePlayer.player_id)} on the settler's current tile.`,
        command: foundCityCommand,
      });
    }
  }

  if ((selectedUnit.charges ?? 0) > 0) {
    const improvementCommand = IMPROVEMENT_OPTIONS
      .map((improvementType) => ({
        command: {
          type: "IMPROVE_TILE",
          unit_id: selectedUnit.unit_id,
          hex_id: selectedUnit.position,
          improvement_type: improvementType as ImprovementType,
        } as const,
        validation: canDispatch({
          type: "IMPROVE_TILE",
          unit_id: selectedUnit.unit_id,
          hex_id: selectedUnit.position,
          improvement_type: improvementType as ImprovementType,
        }),
      }))
      .find((candidate) => candidate.validation.valid);

    if (improvementCommand) {
      actionableCommands.push({
        id: "improve-tile",
        label: `Build ${improvementCommand.command.improvement_type.replace("_", " ")}`,
        description: "Spend a builder charge to improve the current tile.",
        command: improvementCommand.command,
      });
    }
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-30 flex justify-center px-4">
      <section className="pointer-events-auto w-full max-w-4xl rounded-[30px] border border-white/10 bg-slate-950/84 p-4 text-slate-50 shadow-2xl shadow-slate-950/70 backdrop-blur-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-sky-200/80">
              Unit Actions
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-white">
              {formatUnitName(selectedUnit.type_id)}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Highlight a destination or target hex, then execute any valid command below.
            </p>
          </div>

          <div className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.22em] text-slate-300">
            Target Hex {targetHexId}
          </div>
        </div>

        {actionableCommands.length > 0 ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {actionableCommands.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => dispatch(action.command)}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4 text-left transition hover:border-sky-300/45 hover:bg-sky-400/12"
              >
                <p className="text-sm font-semibold text-white">{action.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {action.description}
                </p>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-white/12 bg-white/[0.03] px-4 py-4 text-sm text-slate-300">
            No valid actions are available for the current selection yet. Try choosing an
            adjacent hex to move, an enemy unit to attack, or a settler tile to found a
            city.
          </p>
        )}
      </section>
    </div>
  );
}
