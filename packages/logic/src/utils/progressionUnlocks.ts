import type { Player } from "../types";

export function playerHasUnlockedTech(
  player: Player,
  requiredTech?: string,
  legacyAliases: readonly string[] = [],
): boolean {
  if (!requiredTech) return true;

  const inProgression =
    player.scienceProgress?.unlockedNodes.includes(requiredTech) ?? false;
  const inLegacy = player.techUnlocks[requiredTech] === true
    || legacyAliases.some((alias) => player.techUnlocks[alias] === true);

  return inProgression || inLegacy;
}
