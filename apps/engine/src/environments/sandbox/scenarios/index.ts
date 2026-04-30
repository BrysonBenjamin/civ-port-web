import type { ComponentType } from 'react';
import {
  AllDesertScenario,
  LargeIslandScenario,
} from './baselines/TerrainBaselineScenarios';
import { FogOfWarScenario } from './fog-of-war/FogOfWarScenario';
import { HousingCapScenario } from './logic-integration/HousingCapScenario';
import { BiomeInspectorScenario } from './terrain/BiomeInspectorScenario';
import { UnitStressScenario } from './unit-instancing/UnitStressScenario';

type SandboxScenarioComponent = ComponentType;

export const SCENARIO_REGISTRY = {
  'Biome Inspector (Single Tile)': BiomeInspectorScenario,
  'Unit Instancing (Stress Test)': UnitStressScenario,
  'Fog of War (TSL Shader)': FogOfWarScenario,
  'Housing Cap (Logic Integration)': HousingCapScenario,
  'Large Island (Baseline)': LargeIslandScenario,
  'All Desert (Palette Baseline)': AllDesertScenario,
} satisfies Record<string, SandboxScenarioComponent>;

export type ScenarioKey = keyof typeof SCENARIO_REGISTRY;

export const DEFAULT_SANDBOX_SCENARIO_KEY: ScenarioKey = 'Unit Instancing (Stress Test)';
