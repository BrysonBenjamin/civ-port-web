import { useMemo, useState } from 'react';
import { useControls } from 'leva';
import type { EngineTileSnapshot } from '@civ/protocol';
import {
  produceNextState,
  runVisibilitySystem,
  slotKey,
  STARTING_CITY_HOUSING,
  UNIT_TEMPLATES,
  type City,
  type GameState,
  type HexId,
  type Player,
  type Tile,
  type Unit,
  type UnitSlots,
} from '@civ/logic';
import {
  TILE_VISIBILITY_FOG_OF_WAR,
  TILE_VISIBILITY_UNEXPLORED,
  TILE_VISIBILITY_VISIBLE,
} from '@civ/math';
import { useLoadSandboxScene } from '../context';
import { forEachScenarioTile } from '../helpers';
import type { EngineSceneData } from '../../../shared/types';

const HOUSING_SCENARIO_WIDTH = 18;
const HOUSING_SCENARIO_HEIGHT = 18;
const HOUSING_CITY_HEX = '4,9' as HexId;
const SANDBOX_PLAYER_ID = 'sandbox-player';
const ZERO_YIELDS = {
  matter: 0,
  energy: 0,
  data: 0,
  credits: 0,
} as const;

const panelStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 320,
  padding: 12,
  borderRadius: 12,
  background: 'rgba(9, 12, 15, 0.88)',
  color: '#f2efe3',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.5,
  border: '1px solid rgba(242, 239, 227, 0.12)',
  boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
} as const;

function createLogicTile(q: number, r: number): Tile {
  const stripe = Math.sin(q * 0.18) + Math.cos(r * 0.13);
  const baseTerrain =
    stripe > 0.45 ? 'grassland' : stripe < -0.6 ? 'desert' : 'plains';
  const feature = baseTerrain === 'desert'
    ? 'none'
    : (q + r) % 5 === 0
      ? 'woods'
      : 'none';
  const hexId = `${q},${r}` as HexId;

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain,
    feature,
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
  };
}

function createHousingScenarioState(
  initialPopulation: number,
  housing: number,
): GameState {
  const map: Record<HexId, Tile> = {};

  forEachScenarioTile(HOUSING_SCENARIO_WIDTH, HOUSING_SCENARIO_HEIGHT, (q, r) => {
    map[`${q},${r}` as HexId] = createLogicTile(q, r);
  });

  const player: Player = {
    player_id: SANDBOX_PLAYER_ID,
    name: 'Sandbox Player',
    color: '#76a7ff',
    isHuman: true,
    treasury: { matter: 999, energy: 200, data: 0, credits: 0 },
    visibility: {},
    techUnlocks: { can_build_farm: true },
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: { frameId: 'CHIEFDOM', slottedCards: [] },
    unlockedEurekas: [],
    scienceProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
    cultureProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
    resourceLedger: {},
  };

  const warriorTemplate = UNIT_TEMPLATES.WARRIOR;
  const unit: Unit = {
    unit_id: 'housing-guardian',
    type_id: 'WARRIOR',
    unit_layer: warriorTemplate.unit_layer,
    owner_id: SANDBOX_PLAYER_ID,
    position: HOUSING_CITY_HEX,
    movement_remaining: warriorTemplate.max_movement,
    max_movement: warriorTemplate.max_movement,
    facing_direction: 0,
    current_health: warriorTemplate.max_health,
    max_health: warriorTemplate.max_health,
    base_strength: warriorTemplate.base_strength,
    experience_points: 0,
    tags: [...warriorTemplate.tags],
  };

  const city: City = {
    city_id: 'housing-cap-city',
    owner_id: SANDBOX_PLAYER_ID,
    name: 'Arcology Prime',
    position: HOUSING_CITY_HEX,
    population: initialPopulation,
    housing,
    production_queue: [],
    territory: [HOUSING_CITY_HEX],
    buildings: [],
    districtIds: [],
  };

  map[HOUSING_CITY_HEX] = {
    ...map[HOUSING_CITY_HEX],
    ownerId: SANDBOX_PLAYER_ID,
    cityId: city.city_id,
    unitIds: [unit.unit_id],
  };

  const unitSlots: Record<HexId, UnitSlots> = {
    [HOUSING_CITY_HEX]: {
      [slotKey(unit.unit_layer)]: unit.unit_id,
    },
  };

  return runVisibilitySystem({
    turn: 1,
    activePlayerIndex: 0,
    phase: 'playing',
    era: 'ANCIENT',
    players: [player],
    map,
    units: [unit],
    cities: [city],
    districts: [],
    unitSlots,
    mapSize: {
      width: HOUSING_SCENARIO_WIDTH,
      height: HOUSING_SCENARIO_HEIGHT,
    },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    religions: {},
    log: ['── Turn 1 ──', "Sandbox Player's turn."],
    randomSeed: 42,
    nextCityId: 0,
  });
}

function encodeVisibility(visibility: Player['visibility'][string] | undefined): number {
  switch (visibility) {
    case 'visible':
      return TILE_VISIBILITY_VISIBLE;
    case 'fog_of_war':
      return TILE_VISIBILITY_FOG_OF_WAR;
    case 'unexplored':
    default:
      return TILE_VISIBILITY_UNEXPLORED;
  }
}

function projectLogicStateToScene(state: GameState): EngineSceneData {
  const activePlayer = state.players[state.activePlayerIndex];
  const mapData: Record<string, EngineTileSnapshot> = Object.fromEntries(
    Object.entries(state.map).map(([hexId, tile]) => [
      hexId,
      {
        hex_id: tile.hex_id,
        coord: tile.coord,
        baseTerrain: tile.baseTerrain,
        feature: tile.feature,
        yields: tile.yields,
        ownerId: tile.ownerId,
        improvement: typeof tile.improvement === 'string'
          ? tile.improvement
          : tile.improvement?.type ?? null,
        unitIds: [...tile.unitIds],
        cityId: tile.cityId,
        visibility: encodeVisibility(activePlayer.visibility[hexId]),
      },
    ]),
  );

  return {
    width: state.mapSize.width,
    height: state.mapSize.height,
    mapData,
    units: state.units,
  };
}

function advanceTurns(state: GameState, totalTurns: number): GameState {
  let nextState = state;

  for (let index = 0; index < totalTurns; index += 1) {
    nextState = produceNextState(nextState, { type: 'END_TURN' });
  }

  return nextState;
}

export function HousingCapScenario() {
  const controls = useControls('Scenario Controls', {
    initialPopulation: {
      value: 3,
      min: 1,
      max: 6,
      step: 1,
      label: 'start pop',
    },
    housing: {
      value: STARTING_CITY_HOUSING,
      min: 2,
      max: 8,
      step: 1,
      label: 'housing',
    },
    turnsPerAdvance: {
      value: 3,
      min: 1,
      max: 6,
      step: 1,
      label: 'burst',
    },
  });

  const initialState = useMemo(
    () => createHousingScenarioState(controls.initialPopulation, controls.housing),
    [controls.housing, controls.initialPopulation],
  );
  const [logicState, setLogicState] = useState<GameState>(initialState);

  // Reset the simulated logic state whenever the control inputs produce a new
  // initial state. Render-phase reset (React's "adjust state while rendering")
  // instead of a synchronous setState inside an effect.
  const [prevInitialState, setPrevInitialState] = useState(initialState);
  if (prevInitialState !== initialState) {
    setPrevInitialState(initialState);
    setLogicState(initialState);
  }

  const sceneData = useMemo(
    () => projectLogicStateToScene(logicState),
    [logicState],
  );

  useLoadSandboxScene(sceneData);

  const city = logicState.cities[0];
  const lastLogEntry = logicState.log[logicState.log.length - 1] ?? 'Scenario ready.';
  const growthBlocked = city.population >= city.housing;

  return (
    <div style={panelStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Housing Cap Integration</div>
      <div>Turn: {logicState.turn}</div>
      <div>Population: {city.population}</div>
      <div>Housing: {city.housing}</div>
      <div>Matter: {logicState.players[0]?.treasury.matter ?? 0}</div>
      <div style={{ marginTop: 6, color: growthBlocked ? '#fff4c2' : 'rgba(242, 239, 227, 0.72)' }}>
        {growthBlocked
          ? 'Growth is now stalled at the housing cap.'
          : 'Advance turns until population reaches housing.'}
      </div>
      <div style={{ marginTop: 8, color: 'rgba(242, 239, 227, 0.72)' }}>
        {lastLogEntry}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button
          type="button"
          onClick={() => setLogicState((current) => advanceTurns(current, 1))}
          style={{
            flex: 1,
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid rgba(242, 239, 227, 0.14)',
            background: 'rgba(255, 255, 255, 0.06)',
            color: '#f2efe3',
            cursor: 'pointer',
          }}
        >
          Advance 1 Turn
        </button>
        <button
          type="button"
          onClick={() => setLogicState((current) => advanceTurns(current, controls.turnsPerAdvance))}
          style={{
            flex: 1,
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid rgba(255, 236, 171, 0.24)',
            background: 'rgba(255, 236, 171, 0.12)',
            color: '#fff4c2',
            cursor: 'pointer',
          }}
        >
          Advance {controls.turnsPerAdvance} Turns
        </button>
      </div>
      <button
        type="button"
        onClick={() => setLogicState(initialState)}
        style={{
          width: '100%',
          marginTop: 8,
          padding: '8px 10px',
          borderRadius: 8,
          border: '1px solid rgba(242, 239, 227, 0.14)',
          background: 'rgba(255, 255, 255, 0.04)',
          color: '#f2efe3',
          cursor: 'pointer',
        }}
      >
        Reset Scenario
      </button>
    </div>
  );
}
