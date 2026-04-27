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
    }
  | {
      readonly type:       "CITY_FLIPPED";
      readonly playerId:   string;     // former owner (player who lost the city)
      readonly toPlayerId: string;     // new owner (FREE_CITIES_PLAYER_ID or conqueror)
      readonly cityId:     string;
    }
  | {
      readonly type:        "MET_NEW_CIV";
      readonly playerId:    string;    // the player who made first contact
      readonly metPlayerId: string;    // the player encountered
    }
  | {
      readonly type:     "CAMP_CLEARED";
      readonly playerId: string;
      readonly hexId:    string;
    }
  | {
      readonly type:       "UNIQUE_UNIT_BUILT";
      readonly playerId:   string;
      readonly unitTypeId: string;
    }
  | {
      readonly type:     "WAR_DECLARED";
      readonly playerId: string;       // aggressor
      readonly targetId: string;       // victim
      readonly warType:  "SURPRISE" | "FORMAL";
    };
