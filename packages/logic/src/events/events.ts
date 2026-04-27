/**
 * @module events/events
 * @description Strongly-typed, serializable GameEvent discriminated union.
 *
 * Every payload is plain data (no functions, no class instances).
 * `playerId` is present on all events so listeners can scope their checks.
 */

export type GameEvent =
  | {
      readonly type:            "TILE_IMPROVED";
      readonly playerId:        string;
      readonly improvementType: string;
      readonly hexId:           string;
    }
  | {
      readonly type:       "UNIT_KILLED";
      readonly playerId:   string;     // player who made the kill
      readonly unitTypeId: string;
    }
  | {
      readonly type:     "CITY_FOUNDED";
      readonly playerId: string;
      readonly cityId:   string;
    }
  | {
      readonly type:       "COMBAT_WON";
      readonly playerId:   string;
      readonly unitTypeId: string;     // the winning unit's type
    };
