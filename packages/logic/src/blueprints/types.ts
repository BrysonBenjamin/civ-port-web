import type { YieldType } from '../types';

export type Era = 'ANCIENT' | 'CLASSICAL' | 'MEDIEVAL' | 'RENAISSANCE' | 'INDUSTRIAL' | 'MODERN' | 'ATOMIC' | 'INFORMATION' | 'FUTURE';

export interface IAdjacencyBonus {
  target: string;
  amount: number;
  yield: string;
}

export interface IDistrictBlueprint {
  era: Era;
  cost_base: number;
  maintenance_gold: number;
  citizen_yields: Partial<Record<YieldType, number>>;
  standard_adjacencies: IAdjacencyBonus[];
  modifiers?: string[];
}

export interface IBuildingBlueprint {
  district: string;
  era: Era;
  cost_base: number;
  maintenance_gold: number;
  base_yields: Partial<Record<YieldType, number>>;
  housing: number;
  modifiers?: string[];
}

export type UnitClass =
  | 'RECON'
  | 'MELEE'
  | 'RANGED'
  | 'ANTI_CAVALRY'
  | 'LIGHT_CAVALRY'
  | 'HEAVY_CAVALRY'
  | 'SIEGE'
  | 'NAVAL_MELEE'
  | 'NAVAL_RANGED'
  | 'NAVAL_RAIDER'
  | 'NAVAL_CARRIER'
  | 'AIR_FIGHTER'
  | 'AIR_BOMBER'
  | 'GIANT_DEATH_ROBOT'
  | 'CIVILIAN'
  | 'RELIGIOUS'
  | 'SUPPORT';

export interface IUnitBlueprint {
  class: UnitClass;
  era: Era;
  cost_base: number;
  movement: number;
  combat_melee?: number;
  combat_ranged?: number;
  range?: number;
  maintenance_gold?: number;
  required_resource?: string | null;
  modifiers?: string[];
}

export interface ITechBlueprint {
  era: Era;
  cost_science: number;
  prerequisites: string[];
  unlocks: string[];
  eurekaId?: string;
  modifiers?: string[];
}

export interface ICivicBlueprint {
  era: Era;
  cost_culture: number;
  prerequisites: string[];
  unlocks: string[];
  inspirationId?: string;
  modifiers?: string[];
}

export type DistrictBlueprintMap = Record<string, IDistrictBlueprint>;
export type BuildingBlueprintMap = Record<string, IBuildingBlueprint>;
export type UnitBlueprintMap = Record<string, IUnitBlueprint>;
export type TechBlueprintMap = Record<string, ITechBlueprint>;
export type CivicBlueprintMap = Record<string, ICivicBlueprint>;
