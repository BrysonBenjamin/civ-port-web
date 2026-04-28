# TODO: Custom Modifier Implementation Backlog

This document captures all engine-breaking mechanics from Districts and Buildings that require bespoke TypeScript execution. Grouped by system domain, each item is a checkbox task with source entity and implementation note.

---

## Housing & Amenity System

- [ ] **Amenity from Entertainment Districts:** Arena, Ferris Wheel, Entertainment Complex — `MOD_AMENITY_ENTERTAINMENT` → Grants +1 Amenity from entertainment usage. May require citywide amenity tracking.
- [ ] **Regional Amenity Broadcast (6 tiles):** Zoo → `MOD_REGIONAL_AMENITY_6TILES` → Provides +1 Amenity to all City Centers within 6 tiles (distinct from entertainment amenity).
- [ ] **Regional Amenity Broadcast Enhanced (6 tiles, +2):** Stadium → `MOD_REGIONAL_AMENITY_6TILES_2AMOUNT` → Provides +2 Amenities to City Centers within 6 tiles.
- [ ] **Powered Amenity Bonus:** Stadium → `MOD_POWERED_AMENITY_BONUS` → If Powered: adds +2 more Amenities (conditional on Power system).
- [ ] **Housing from Tile Appeal:** Neighborhood → `MOD_HOUSING_TILE_APPEAL_BASED` → Housing provided = f(Tile Appeal: Breathtaking=6, Charming=5, Average=4, Uninviting=3, Disgusting=2). Requires tile appeal calculation system.
- [ ] **Housing Conditional on Fresh Water:** Aqueduct → `MOD_HOUSING_FRESH_WATER_CHECK` → If city lacks Fresh Water: Housing becomes 6. If city has Fresh Water: Housing increases by +2. (Replaces base housing logic.)
- [ ] **Housing + Amenity Flat Bonus:** Dam → `MOD_HOUSING_AMENITY_BONUS` → Provides +3 Housing and +1 Amenity (flat, no condition).
- [ ] **Housing Bonus Conditional on City Center Adjacency:** Lighthouse → `MOD_HOUSING_BONUS_CITY_CENTER_ADJACENT` → Grants +2 Housing if adjacent to City Center.

---

## Great People Points (Universal Pattern)

These modifiers grant one "Great [Type] Point" per turn. Will need a unified `MOD_GREAT_PERSON_POINT_GRANT` system with a parameter for person type.

- [ ] **Great Prophet Points (District):** Holy Site → `MOD_GREAT_PROPHET_POINTS` → Grants +1 Great Prophet point per turn.
- [ ] **Great Prophet Points (Building):** Temple → `MOD_GREAT_PROPHET_POINT_GRANT` → Grants 1 Great Prophet Point (building-level grant, possibly one-time or per-turn).
- [ ] **Great Engineer Points (District):** Industrial Zone → `MOD_GREAT_ENGINEER_POINTS` → Grants +1 Great Engineer point per turn.
- [ ] **Great Engineer Points (Building):** Workshop, Factory, Power Plant Coal → `MOD_GREAT_ENGINEER_POINT_GRANT` → Grants 1 Great Engineer Point per turn (building-level).
- [ ] **Great General Points (District):** Encampment → `MOD_GREAT_GENERAL_POINTS` → Grants +1 Great General point per turn.
- [ ] **Great General Points (Building):** Barracks → `MOD_GREAT_GENERAL_POINT_GRANT` → Grants +1 Great General point (building-level).
- [ ] **Great Scientist Points (District):** Campus → `MOD_GREAT_SCIENTIST_POINTS` → Grants +1 Great Scientist point per turn.
- [ ] **Great Scientist Points (Building):** Library, University, Research Lab → `MOD_GREAT_SCIENTIST_POINT_GRANT` → Grants 1 Great Scientist Point per turn.
- [ ] **Great Writer Points (District):** Theater Square → `MOD_GREAT_WRITER_POINTS` → Grants +1 Great Writer point per turn.
- [ ] **Great Writer Points (Building):** Amphitheater → `MOD_GREAT_WRITER_POINT_GRANT` → Grants 1 Great Writer Point.
- [ ] **Great Artist Points (District):** Theater Square → `MOD_GREAT_ARTIST_POINTS` → Grants +1 Great Artist point per turn.
- [ ] **Great Artist Points (Building, x2):** Museum Art, Museum Archeology → `MOD_GREAT_ARTIST_POINT_GRANT_2` → Grants 2 Great Artist Points.
- [ ] **Great Musician Points (District):** Theater Square → `MOD_GREAT_MUSICIAN_POINTS` → Grants +1 Great Musician point per turn.
- [ ] **Great Merchant Points (District):** Commercial Hub → `MOD_GREAT_MERCHANT_POINTS` → Grants +1 Great Merchant point per turn.
- [ ] **Great Merchant Points (Building):** Market, Bank, Stock Exchange → `MOD_GREAT_MERCHANT_POINT_GRANT` → Grants 1 Great Merchant Point.
- [ ] **Great Admiral Points (District):** Harbor → `MOD_GREAT_ADMIRAL_POINTS` → Grants +1 Great Admiral point per turn.
- [ ] **Great Admiral Points (Building):** Lighthouse, Shipyard → `MOD_GREAT_ADMIRAL_POINT_GRANT` → Grants 1 Great Admiral Point.

---

## Great Works & Artifact Slots

- [ ] **Great Work Slot (Writing, x1):** Library → `MOD_GREAT_WORK_WRITING_SLOT_1` → Contains 1 Great Work of Writing slot.
- [ ] **Great Work Slot (Writing, x2):** Amphitheater → `MOD_GREAT_WORK_WRITING_SLOT_2` → Contains 2 Great Work of Writing slots.
- [ ] **Great Work Slot (Writing, conditional):** Market → `MOD_GREAT_WORK_WRITING_SLOT_CONDITIONAL` → Contains 1 Great Work of Writing slot (only if built by certain Civs, else 0).
- [ ] **Artifact Slot (x1):** Temple → `MOD_RELIC_SLOT_1` → Contains 1 Relic slot.
- [ ] **Art Slot (x3, no artifacts):** Museum Art → `MOD_ART_SLOT_3` → Contains 3 Art slots (cannot be Artifacts).
- [ ] **Artifact Slot (x3):** Museum Archeology → `MOD_ARTIFACT_SLOT_3` → Contains 3 Artifact slots.

---

## Theming & Great Work Bonuses

- [ ] **Theming Bonus (Art):** Museum Art → `MOD_THEMING_BONUS_ART` → Theming Bonus: +100% yields if slots are filled with same type of art by different artists. (Requires art type tracking and artist attribution.)
- [ ] **Theming Bonus (Artifact):** Museum Archeology → `MOD_THEMING_BONUS_ARTIFACT` → Theming Bonus: +100% yields if slots are filled with same era artifacts from different civilizations. (Requires artifact era and civ tracking.)

---

## Tile-Specific Yield Bonuses

- [ ] **Yield from Specific Tile Types (Marsh & Rainforest):** Zoo → `MOD_TILE_SPECIFIC_YIELD_MARSH_RAINFOREST` → +1 Science for every Marsh and Rainforest tile in this city. (Requires per-city tile inventory.)
- [ ] **Yield from Specific Tile Types (Rainforest):** University → `MOD_TILE_SPECIFIC_YIELD_RAINFOREST` → Grants +1 Science for every Rainforest tile in this city.

---

## Regional/Spatial Yields (6 tiles and Adjacency-based)

- [ ] **Regional Yield (6 tiles):** Factory → `MOD_REGIONAL_YIELD_6TILES` → Yield (Production) reaches all City Centers within 6 tiles. (Distinct from amenity broadcast; affects yield calculation.)
- [ ] **Regional Yield (6 tiles, Zone adjacency):** Zoo → `MOD_REGIONAL_AMENITY_6TILES` → Amenity broadcast mechanism (covered above).
- [ ] **Production from Adjacency Bonus:** Power Plant Coal → `MOD_PRODUCTION_FROM_ADJACENCY` → Provides Production equal to the Industrial Zone's adjacency bonus. (Requires zone adjacency lookup.)
- [ ] **Production from Harbor Adjacency:** Shipyard → `MOD_PRODUCTION_FROM_HARBOR_ADJACENCY` → Grants Production bonus equal to the Gold adjacency bonus of the Harbor district.
- [ ] **Coast Tile Gold Bonus:** Lighthouse → `MOD_COAST_TILE_GOLD_BONUS` → Grants +1 Gold to all Coast tiles in city.
- [ ] **Coast Tile Production Bonus:** Shipyard → `MOD_COAST_TILE_PRODUCTION_BONUS` → Grants +1 Production to all Coast tiles in city.
- [ ] **Major Adjacency for Theater Squares:** Entertainment Complex → `MOD_MAJOR_ADJACENCY_THEATER_SQUARE` → Major Adjacency (+2) for Theater Squares (overrides standard adjacency bonus).
- [ ] **Major Adjacency to All Districts:** Government Plaza → `MOD_MAJOR_ADJACENCY_ALL_DISTRICTS` → Provides a Major Adjacency bonus (+1) to all adjacent districts.

---

## Power & Powered Conditional Bonuses

- [ ] **Powered Production Bonus:** Factory → `MOD_POWERED_PRODUCTION_BONUS` → If Powered: Grants +3 additional Production. (Conditional on Power grid status.)
- [ ] **Powered Science Bonus:** Research Lab → `MOD_POWERED_SCIENCE_BONUS` → If Powered: Grants +3 additional Science.
- [ ] **Powered Science Percentage Boost:** Research Lab → `MOD_POWERED_SCIENCE_PERCENTAGE_BOOST` → If Powered: Grants +10% Science in city.
- [ ] **Powered Gold Bonus:** Stock Exchange → `MOD_POWERED_GOLD_BONUS` → If Powered: Grants +7 additional Gold.
- [ ] **Conditional Power Output:** Dam → `MOD_CONDITIONAL_POWER_OUTPUT` → Provides +4 Power if Hydroelectric Dam is researched (tech-gated).
- [ ] **Resource Conversion to Power:** Power Plant Coal → `MOD_RESOURCE_CONVERSION_COAL_TO_POWER` → Converts Coal into Power (Regional, 6 tiles). (Requires resource tracking and conversion logic.)

---

## Environmental & Resource System

- [ ] **Environmental CO2 Increase:** Power Plant Coal → `MOD_ENVIRONMENTAL_CO2_INCREASE` → Increases CO2 levels. (Requires global environmental tracker.)

---

## Religious & Unit Purchase Mechanics

- [ ] **Missionary Purchase:** Shrine → `MOD_MISSIONARY_PURCHASE` → Allows the purchase of Missionaries with Faith.
- [ ] **Religious Unit Purchase (Multi-unit):** Temple → `MOD_RELIGIOUS_UNIT_PURCHASE` → Allows the purchase of Apostles, Inquisitors, and Gurus with Faith. (Three distinct unit types.)
- [ ] **Religious Unit Purchase (District):** Holy Site → `MOD_RELIGIOUS_UNIT_PURCHASE` → Allows the city to purchase religious units with Faith (generic).
- [ ] **Archeologist Training:** Museum Archeology → `MOD_ARCHEOLOGIST_TRAINING` → Allows the city to train Archeologists (unit type unlock).

---

## Unit Training & Combat Experience

- [ ] **Unit Combat Experience (Melee & Ranged):** Barracks → `MOD_UNIT_COMBAT_EXPERIENCE_MELEE_RANGED` → 25% Combat Experience for all melee and ranged land units trained in city.
- [ ] **Unit Combat Experience (Land, District-level):** Encampment → `MOD_UNIT_COMBAT_EXPERIENCE` → Allows training of land units with +25% combat experience (via buildings). (District flag; actual bonus from Barracks.)
- [ ] **Unit Combat Experience (Naval):** Shipyard → `MOD_UNIT_COMBAT_EXPERIENCE_NAVAL` → Allows training of naval units with +25% combat experience.

---

## Air & Naval Unit Systems

- [ ] **Air Unit Training & Basing:** Aerodrome → `MOD_AIR_UNIT_TRAINING_BASE` → Allows the training and basing of Air units (unit type unlock).
- [ ] **Air Slot Capacity (Base):** Aerodrome → `MOD_AIR_SLOT_CAPACITY_BASE` → Provides +4 Air Slot capacity (increased by buildings). (Base capacity + building modifiers.)
- [ ] **Air Slot Capacity Bonus:** Airport → `MOD_AIR_SLOT_CAPACITY_BONUS` → Provides +2 Air Slot capacity. (Building enhancement to Aerodrome base.)
- [ ] **Unit Teleportation Between Airports:** Airport → `MOD_UNIT_TELEPORTATION_BETWEEN_AIRPORTS` → Allows rapid deployment (teleportation) of land units between Airports. (Requires inter-city unit movement logic.)
- [ ] **Naval Unit Building:** Harbor → `MOD_NAVAL_UNIT_BUILDING` → Allows the city to build naval units (unit type unlock).
- [ ] **Naval Unit Passage:** Canal → `MOD_NAVAL_UNIT_PASSAGE` → Allows naval units to pass through the tile (movement rule override).
- [ ] **Embark Movement Penalty Removal:** Harbor → `MOD_EMBARK_MOVEMENT_PENALTY_REMOVAL` → Removes movement penalty for embarking/disembarking units at this tile.

---

## Trade & Economic Systems

- [ ] **Trade Route Capacity (Conditional, no Harbor):** Commercial Hub → `MOD_TRADE_ROUTE_CAPACITY_NO_HARBOR` → Increases Trade Route capacity by +1 if no Harbor exists in city.
- [ ] **Trade Route Capacity (Conditional, no Commercial Hub):** Harbor → `MOD_TRADE_ROUTE_CAPACITY_NO_HUB` → Increases Trade Route capacity by +1 if no Commercial Hub exists in city.
- [ ] **Trade Route Gold Bonus:** Canal → `MOD_TRADE_ROUTE_GOLD_BONUS` → Trade Routes passing through provide +2 Gold to the city owner (tile-level bonus).

---

## Tier & Exclusive Building Systems

- [ ] **Tier 1 Exclusive:** Ancestral Hall → `MOD_TIER_1_EXCLUSIVE` → Tier 1 exclusive (building only available at specific game tier/era). (Requires tier/unlock system.)
- [ ] **Tier 2 Exclusive:** Intelligence Agency → `MOD_TIER_2_EXCLUSIVE` → Tier 2 exclusive.
- [ ] **Tier 3 Exclusive:** Royal Society → `MOD_TIER_3_EXCLUSIVE` → Tier 3 exclusive.

---

## Settler & Builder Mechanics

- [ ] **Settler Production Bonus:** Ancestral Hall → `MOD_SETTLER_PRODUCTION_BONUS` → +50% Production toward Settlers. (Bonus to unit production calculation.)
- [ ] **New City Free Builder:** Ancestral Hall → `MOD_NEW_CITY_FREE_BUILDER` → New cities receive a free Builder. (City founding trigger → auto-grant unit.)
- [ ] **Builder Space Race Production:** Royal Society → `MOD_BUILDER_SPACE_RACE_PRODUCTION` → Allows Builders to use charges to provide Production toward Space Race projects. (Cross-domain: Builder charges → Space Race production.)

---

## Spy & Espionage Mechanics

- [ ] **Spy Grant & Capacity Bonus:** Intelligence Agency → `MOD_SPY_GRANT_AND_CAPACITY` → +1 Spy and +1 Spy Capacity. (Immediate spy unit grant + capacity increase.)
- [ ] **Spy Success Chance Boost:** Intelligence Agency → `MOD_SPY_SUCCESS_CHANCE_BOOST` → All Spy operations have a higher chance of success. (Percentage modifier on spy action success rate.)
- [ ] **Spy Resistance:** Diplomatic Quarter → `MOD_SPY_RESISTANCE` → Enemy Spies operate at -2 levels in this city and adjacent districts. (Spy effective level reduction.)

---

## Governance & Diplomacy

- [ ] **Governor Title Grant:** Government Plaza → `MOD_GOVERNOR_TITLE_GRANT` → Grants +1 Governor Title upon completion. (One-time grant on district completion.)
- [ ] **Envoy Grant:** Diplomatic Quarter → `MOD_ENVOY_GRANT` → Grants +1 Envoy when built. (One-time grant on district completion.)

---

## Victory & Endgame Mechanics

- [ ] **Science Victory Requirement:** Spaceport → `MOD_SCIENCE_VICTORY_REQUIREMENT` → Required to launch all Science Victory projects. (Prerequisite for end-game project unlocks.)

---

## Placement & Constraint Rules

- [ ] **Placement: Adjacent to City Center:** Aqueduct → `PLACEMENT_ADJACENT_CITY_CENTER` → Must be adjacent to City Center. (Distance/neighbor constraint.)
- [ ] **Placement: Adjacent to Fresh Water or Mountain:** Aqueduct → `PLACEMENT_ADJACENT_FRESH_WATER_OR_MOUNTAIN` → Must be adjacent to Fresh Water or Mountain. (Feature/resource constraint.)
- [ ] **Placement: Not on Hills:** Spaceport → `PLACEMENT_NOT_ON_HILLS` → Cannot be built on Hills. (Terrain constraint.)
- [ ] **Placement: Floodplains Only:** Dam → `PLACEMENT_FLOODPLAINS_ONLY` → Must be built on Floodplains. (Feature-specific placement.)
- [ ] **Placement: Water Connector:** Canal → `PLACEMENT_WATER_CONNECTOR` → Must be on Flat land connecting two bodies of water or a city. (Complex connectivity constraint.)
- [ ] **Placement: Coast or Lake Only:** Water Park → `PLACEMENT_COAST_OR_LAKE_ONLY` → Must be built on Coast or Lake. (Water feature constraint.)
- [ ] **Placement: Not Adjacent to City Center:** Encampment → `PLACEMENT_NOT_ADJACENT_CITY_CENTER` → Cannot be built adjacent to City Center. (Negative neighbor constraint.)

---

## Mutual Exclusivity & One-Per-Civ Rules

- [ ] **One Per Civilization:** Government Plaza, Diplomatic Quarter → `PLACEMENT_UNIQUE_ONE_PER_CIV` → Only one allowed per civilization. (Global civ-level uniqueness check.)
- [ ] **Mutually Exclusive with Stable:** Barracks → `PLACEMENT_MUTUALLY_EXCLUSIVE_STABLE` → Mutually exclusive with Stable. (Per-district or per-encampment constraint.)
- [ ] **Mutually Exclusive with Entertainment Complex:** Water Park → `PLACEMENT_MUTUALLY_EXCLUSIVE_ENTERTAINMENT_COMPLEX` → Cannot be built in a city with an Entertainment Complex. (Per-city constraint.)
- [ ] **Mutually Exclusive with Museum Archeology:** Museum Art → `PLACEMENT_MUTUALLY_EXCLUSIVE_MUSEUM_ARCHEOLOGY` → Mutually exclusive with Museum Archeology. (Per-district constraint.)
- [ ] **Mutually Exclusive with Museum Art:** Museum Archeology → `PLACEMENT_MUTUALLY_EXCLUSIVE_MUSEUM_ART` → Mutually exclusive with Museum Art. (Per-district constraint.)

---

## Defensive & Combat Systems

- [ ] **Defensive Fortification:** Encampment → `MOD_DEFENSIVE_FORTIFICATION` → Acts as a defensive fortification; can perform a ranged attack if Walls are present. (Requires Walls tech check + ranged attack capability.)

---

## Environmental & Disaster Prevention

- [ ] **Flood Damage Prevention:** Dam → `MOD_FLOOD_DAMAGE_PREVENTION` → Prevents damage from Floods. (Disaster system integration.)
- [ ] **Drought Prevention:** Aqueduct → `MOD_DROUGHT_PREVENTION` → Prevents Food loss during Droughts. (Disaster system integration.)

---

---

# UNITS: Custom Modifier Backlog (Military, Civilian, Support)

This section captures all engine-breaking mechanics from Units (military, civilian, religious, support) that require bespoke TypeScript execution. Grouped by system domain.

---

## Unit Movement & Terrain Overrides

- [ ] **Paradrop Action:** Spec Ops → `ACTION_PARADROP` → Can paradrop into friendly territory or within 7 tiles. (Requires new action type + range check.)
- [ ] **Terrain Cost Ignore:** Helicopter → `MOVEMENT_IGNORE_TERRAIN_COST` → Ignores terrain costs. (Tile cost override in pathfinding.)
- [ ] **Water Crossing Without Embark:** Helicopter → `MOVEMENT_WATER_NO_EMBARK` → Can cross water without embarking. (Water tile movement rule override.)
- [ ] **Open Terrain Movement Bonus:** Heavy Chariot → `MOVEMENT_BONUS_OPEN_TERRAIN` → +2 Movement if starting on open terrain. (Tile type detection + per-turn movement boost.)

---

## Combat Bonuses & Type Overrides

- [ ] **Anti-Cavalry Combat Bonus:** Spearman, Pikeman, Pike and Shot, AT Crew, Modern AT → `COMBAT_BONUS_VS_CAVALRY` → +10 Combat Strength vs Light and Heavy Cavalry. (Target type-based modifier.)
- [ ] **Siege Unit Land Combat Penalty:** Catapult, Trebuchet, Bombard, Artillery, Rocket Artillery → `COMBAT_PENALTY_VS_LAND_UNITS` → -17 Combat Strength vs land units. (Class-based combat reduction.)
- [ ] **Submarine Detection:** Destroyer → `VISIBILITY_DETECT_SUBMARINES` → Can see Submarines. (Visibility override for specific unit types.)
- [ ] **Theological Combat Bonus:** Inquisitor → `COMBAT_BONUS_THEOLOGICAL_HOME_TERRITORY` → Highly effective in Theological Combat within own borders. (Domain-specific bonus + border check.)

---

## Civilian Actions & Settlement Mechanics

- [ ] **Settler Cost Scaling:** Settler → `COST_SCALING_SETTLER` → Cost scales by +30 Production per existing Settler. (Multiplicative cost calculation.)
- [ ] **Settler Found City Action:** Settler → `ACTION_FOUND_CITY` → Can found a city on valid land tiles. (New action type + tile validation.)
- [ ] **Settler Capture Mechanic:** Settler → `ACTION_SETTLER_CAPTURE` → Captured by enemy military units (converted to enemy Settler). (Unit capture + ownership transfer logic.)
- [ ] **Settler Population Consumption:** Settler → `POPULATION_CONSUMPTION` → Consumes 1 Population from the parent city upon completion. (City population deduction on unit spawn.)
- [ ] **Builder Cost Scaling:** Builder → `COST_SCALING_BUILDER` → Cost scales by +4 Production per existing Builder. (Multiplicative cost calculation.)
- [ ] **Builder Charge System:** Builder → `CHARGE_SYSTEM_3` → Starts with 3 charges (modifiable by policies/wonders). (Unit resource tracking + charge depletion.)
- [ ] **Builder Improvement Construction:** Builder → `ACTION_BUILD_IMPROVEMENTS` → Expends charges to construct improvements or harvest features. (Action type + charge consumption.)
- [ ] **Builder Feature Harvesting:** Builder → `ACTION_HARVEST_FEATURES` → Expends charges to construct improvements or harvest features. (Overlaps with improvements; same charge system.)
- [ ] **Builder Capture Mechanic:** Builder → `ACTION_BUILDER_CAPTURE` → Captured by enemy military units (converted to enemy Builder). (Unit capture + ownership transfer logic.)

---

## Trader & Trade Route System

- [ ] **Trade Route Establishment:** Trader → `ACTION_TRADE_ROUTE_ESTABLISH` → Can establish internal or international Trade Routes. (New action type; requires route destination + yield calculation.)
- [ ] **Automatic Road Construction:** Trader → `ACTION_ROAD_CONSTRUCTION` → Automatically creates Roads on tiles it traverses. (Tile improvement creation on movement.)
- [ ] **Trader Plunder & Destruction:** Trader → `ACTION_TRADER_PLUNDER` → Plundered by enemy units (grants gold/yields to the plunderer and is destroyed). (Plunder action + unit deletion.)

---

## Religious Unit Systems

- [ ] **Shrine Requirement (Purchase):** Missionary → `PURCHASE_REQUIREMENT_SHRINE` → Requires a Shrine in the city to purchase. (Building prereq for unit purchase.)
- [ ] **Temple Requirement (Purchase):** Apostle → `PURCHASE_REQUIREMENT_TEMPLE` → Requires a Temple in the city to purchase. (Building prereq for unit purchase.)
- [ ] **Spread Religion (Missionary):** Missionary → `ACTION_SPREAD_RELIGION` → Used to spread the city's majority religion (2 charges). (Religious pressure system integration.)
- [ ] **Spread Religion (Apostle, 3 charges):** Apostle → `ACTION_SPREAD_RELIGION_APOSTLE` → Can spread religion (3 charges), Evangelize Beliefs, or Launch Inquisition. (Multi-action unit + charge branching.)
- [ ] **Evangelize Beliefs Action:** Apostle → `ACTION_EVANGELIZE_BELIEFS` → Can spread religion (3 charges), Evangelize Beliefs, or Launch Inquisition. (New action type; modifies religious tenets.)
- [ ] **Launch Inquisition Action:** Apostle → `ACTION_LAUNCH_INQUISITION` → Can spread religion (3 charges), Evangelize Beliefs, or Launch Inquisition. (Action trigger; spawns Inquisitor unit.)
- [ ] **Apostle Unique Promotion:** Apostle → `UNIQUE_PROMOTION_GRANT` → Receives a unique promotion upon purchase. (One-time promotion grant on spawn.)
- [ ] **Missionary Cost Scaling:** Missionary → `COST_SCALING_MISSIONARY` → Cost scales based on the number of Missionaries already purchased. (Multiplicative cost.)
- [ ] **Apostle Cost Scaling:** Apostle → `COST_SCALING_APOSTLE` → Cost scales based on the number of Apostles already purchased. (Multiplicative cost.)
- [ ] **Theological Combat (Missionary):** Missionary → `ACTION_THEOLOGICAL_COMBAT` → Can engage in Theological Combat with other religious units. (New combat type.)
- [ ] **Inquisition Unlock Action:** Inquisitor → `ACTION_UNLOCK_INQUISITION` → Unlocked via 'Launch Inquisition' action by an Apostle. (Action-triggered unit spawn.)
- [ ] **Remove Other Religions:** Inquisitor → `ACTION_REMOVE_RELIGION` → Removes other religions from friendly territory (3 charges). (Religious pressure removal + charge system.)
- [ ] **Guru Religious Healing:** Guru → `ACTION_HEAL_RELIGIOUS_UNITS` → Support unit for religious groups; heals adjacent religious units (3 charges). (Aura-based action + charge system.)
- [ ] **Museum Requirement (Archaeology):** Archaeologist → `PURCHASE_REQUIREMENT_ARCHAEOLOGY_MUSEUM` → Requires an Archaeological Museum with an open slot. (Building + inventory prereq.)
- [ ] **Extract Artifacts Action:** Archaeologist → `ACTION_EXTRACT_ARTIFACTS` → Used to extract Artifacts from Antiquity Sites or Shipwrecks (3 charges). (New action type + artifact acquisition.)
- [ ] **Archaeologist Unit Consumption:** Archaeologist → `UNIT_CONSUMPTION_ON_CHARGES_DEPLETED` → Unit is consumed when all charges are used. (Unit deletion on resource depletion.)
- [ ] **National Park Creation:** Naturalist → `ACTION_CREATE_NATIONAL_PARK` → Used to create a National Park on four valid, high-appeal hexes. (Multi-tile action + appeal check.)
- [ ] **Naturalist Unit Consumption:** Naturalist → `UNIT_CONSUMPTION_ON_ACTION` → Unit is consumed upon creating the park. (Unit deletion on action completion.)

---

## Espionage & Spy Systems

- [ ] **Spy City-Based Traveling:** Spy → `SPY_MOVEMENT_CITY_TRAVEL` → Does not move physically; 'travels' to cities to perform missions. (Non-physical unit movement; destination-only logic.)
- [ ] **Spy Capacity Limit:** Spy → `SPY_CAPACITY_LIMIT` → Limited by global Spy Capacity. (Global resource limit on unit type.)
- [ ] **Spy Operations Menu:** Spy → `ACTION_SPY_OPERATIONS` → Can perform offensive missions (Siphon Funds, Steal Tech) or counter-espionage. (Action branching; multiple operation types.)

---

## Support Unit Auras & Buffs

- [ ] **Healing Aura (Stationary):** Medic → `AURA_HEAL_ADJACENT_UNITS_STATIONARY` → Units in the same or adjacent hex heal +20 HP per turn (only applies if the unit is stationary). (Tile-based aura; stationary condition.)
- [ ] **Healing Aura (Mobile):** Supply Convoy → `AURA_HEAL_ADJACENT_UNITS` → Units in the same or adjacent hex heal +20 HP per turn. (Tile-based aura; active per turn.)
- [ ] **Movement Bonus Aura:** Supply Convoy → `AURA_MOVEMENT_BONUS` → Provides +1 Movement to any unit starting the turn in the same hex. (Per-turn hex-based bonus.)
- [ ] **Siege Range Bonus:** Observation Balloon, Drone → `AURA_SIEGE_RANGE_BONUS` → Increases the Range of adjacent Siege units by +1. (Adjacent unit property modifier.)
- [ ] **Siege Combat Bonus:** Drone → `AURA_SIEGE_COMBAT_BONUS` → Provides +5 Combat Strength to adjacent Siege units. (Adjacent unit stat modifier.)

---

## Anti-Air Defense Systems

- [ ] **Anti-Air Defense (90 Strength):** Anti-Air Gun → `AURA_ANTIAIR_DEFENSE` → Provides Anti-Air defense to units within 1 hex (Combat Strength: 90 vs Air units). (Aura-based defensive stat.)
- [ ] **Anti-Air Defense (100 Strength):** Mobile SAM → `AURA_ANTIAIR_DEFENSE_IMPROVED` → Provides Anti-Air defense to units within 1 hex (Combat Strength: 100 vs Air units). (Improved version of anti-air aura.)
- [ ] **Aircraft Interception Action:** Anti-Air Gun → `ACTION_AIRCRAFT_INTERCEPT` → Automatically attempts to intercept enemy aircraft within range. (Passive or triggered interception action.)

---

## Air Unit Systems

- [ ] **Patrol/Intercept Action (Fighters):** Biplane, Fighter, Jet Fighter → `AIR_ACTION_PATROL_INTERCEPT` → Can patrol or intercept. (Air-specific action mode.)
- [ ] **District & Improvement Targeting (Bombers):** Bomber, Jet Bomber → `AIR_TARGETING_DISTRICTS_IMPROVEMENTS` → Effective against districts and improvements. (Target type restriction for ranged attacks.)

---

## Naval Unit Systems

- [ ] **Invisibility to Most Units:** Privateer, Submarine, Nuclear Submarine → `VISIBILITY_STEALTH` → Invisible to most units. (Visibility override; detection exceptions.)
- [ ] **Coastal Raid Action:** Privateer → `ACTION_COASTAL_RAID` → Can coastal raid. (New action type; likely plunder-adjacent.)
- [ ] **Nuclear Missile Launch:** Nuclear Submarine → `ACTION_NUCLEAR_MISSILE_LAUNCH` → Can launch nuclear missiles. (Nuclear/WMD action type.)
- [ ] **Aircraft Carrier Base Capacity:** Aircraft Carrier → `AIRCRAFT_CAPACITY_BASE_2` → Base capacity of 2 aircraft. (Unit capacity system + aircraft stacking.)

---

## Support Infrastructure Systems

- [ ] **Wall Damage Bonus (Support):** Battering Ram → `AURA_WALL_DAMAGE_BONUS` → When adjacent to a city, Melee and Anti-Cavalry units deal full damage to the city's Ancient Walls. (City siege support; wall damage override.)
- [ ] **Wall Bypass (Support):** Siege Tower → `AURA_WALL_BYPASS` → When adjacent to a city, attacking Melee and Anti-Cavalry units ignore Walls and attack the city Center directly. (City siege support; fortification bypass.)
- [ ] **Direct City Attack (Siege Tower):** Siege Tower → `AURA_DIRECT_CITY_ATTACK` → When adjacent to a city, attacking Melee and Anti-Cavalry units ignore Walls and attack the city Center directly. (Overlaps with wall bypass; same effect.)

---

## Military Engineer Construction

- [ ] **Military Engineer Charges:** Military Engineer → `CHARGE_SYSTEM_2` → Has 2 Build Charges to construct Forts, Airstrips, Missile Silos, and Mountain Tunnels. (Multi-construction charge system.)
- [ ] **Construct Fortifications:** Military Engineer → `ACTION_CONSTRUCT_FORTIFICATIONS` → Has 2 Build Charges to construct Forts, Airstrips, Missile Silos, and Mountain Tunnels. (Improvement type unlock.)
- [ ] **Construct Airstrips:** Military Engineer → `ACTION_CONSTRUCT_AIRSTRIPS` → Has 2 Build Charges to construct Forts, Airstrips, Missile Silos, and Mountain Tunnels. (Improvement type unlock.)
- [ ] **Construct Missile Silos:** Military Engineer → `ACTION_CONSTRUCT_MISSILE_SILOS` → Has 2 Build Charges to construct Forts, Airstrips, Missile Silos, and Mountain Tunnels. (Improvement type unlock; WMD infrastructure.)
- [ ] **Construct Mountain Tunnels:** Military Engineer → `ACTION_CONSTRUCT_MOUNTAIN_TUNNELS` → Has 2 Build Charges to construct Forts, Airstrips, Missile Silos, and Mountain Tunnels. (Mountain terrain improvement.)
- [ ] **Canal Project Completion:** Military Engineer → `ACTION_CANAL_PROJECT_COMPLETION` → Can expend 1 charge to complete 20% of a Canal or Flood Barrier project. (Partial infrastructure completion.)
- [ ] **Railroad Construction (No Charge):** Military Engineer → `ACTION_RAILROAD_CONSTRUCTION` → Can construct Railroads without consuming a charge (but requires 1 Iron and 1 Coal per tile). (Free-charge improvement; resource cost instead.)

---

## Tourism & Culture Generation

- [ ] **Tourism Generation (Rock Band):** Rock Band → `ACTION_GENERATE_TOURISM` → Used to generate Tourism in foreign civilizations via performances. (New yield type + diplomacy integration.)
- [ ] **Retirement Chance (Performance):** Rock Band → `RETIREMENT_CHANCE_PERFORMANCE` → Has a percentage chance to retire (be destroyed) after each performance based on venue difficulty. (Probabilistic unit destruction.)
- [ ] **Promotion-Based Venue Restriction:** Rock Band → `UNIQUE_PROMOTION_VENUE_RESTRICTION` → Receives unique promotions that dictate valid performance venues. (Promotion-based constraint system.)

---

## Tech-Based Obsolescence

- [ ] **Obsolescence (Steel Tech):** Battering Ram, Siege Tower → `TECH_OBSOLESCENCE_STEEL` → Obsolete once the city has researched Urban Defenses (Steel). (Tech-gated unit removal or deprecation.)

---

## Unit Replacements & Tech Progression

- [ ] **Unit Replacement (Medic → Supply Convoy):** Supply Convoy → `UNIT_REPLACEMENT_MEDIC` → Replaces the Medic. (Unit succession system; auto-upgrade mechanic.)
- [ ] **Unit Replacement (Observation Balloon → Drone):** Drone → `UNIT_REPLACEMENT_OBSERVATION_BALLOON` → Replaces the Observation Balloon. (Unit succession system.)
- [ ] **Unit Replacement (Anti-Air Gun → Mobile SAM):** Mobile SAM → `UNIT_REPLACEMENT_ANTIAIR_GUN` → Replaces the Anti-Air Gun. (Unit succession system.)

---

## Unique Unit Modifiers

- [ ] **Modifier Immunity:** Giant Death Robot → `COMBAT_MODIFIER_IMMUNITY` → Immune to most negative modifiers. (Combat debuff negation.)
- [ ] **Unique Technology Upgrades:** Giant Death Robot → `UPGRADE_UNIQUE_TECHNOLOGIES` → Can be upgraded with unique technologies. (Special unit upgrade path.)

---

## Summary Statistics (Updated)

- **Total Modifiers (Buildings + Districts):** 89 unique modifier IDs
- **Total Modifiers (Units):** 108+ unique modifier IDs
- **Total Modifiers (All):** ~197 modifier IDs
- **Buildings:** 27 entries
- **Districts:** 18 entries
- **Units:** 67 entries (military, civilian, religious, support)
- **Categories:** 31 logical domains
- **Priority:** Implement charge systems first (Builder, Missionary, Apostle, Archaeologist, Military Engineer); then movement overrides; then aura systems; finally complex actions (Religious, Trading, Espionage).

---

## Implementation Notes

---

## Implementation Notes

### Districts & Buildings

1. **Great People Points:** Design a universal `GrantGreatPersonPoints(type: string, amount: number)` system. Each modifier references a person type string (PROPHET, ENGINEER, SCIENTIST, etc.).

2. **Regional Yield Broadcasting:** Distinguish amenity broadcast (ZOO, STADIUM) from production broadcast (FACTORY). Both operate on a 6-tile radius but affect different yield types and citizen happiness.

3. **Placement Constraints:** Build a constraint validator that checks terrain, features, adjacency, and global uniqueness rules before construction is allowed.

4. **Power System:** Requires integration with a power grid tracker (city has power Y/N). Conditional bonuses fire only when powered.

5. **Theming Bonuses:** Need artifact/art type tracking, artist attribution, and era metadata to enable theming calculations.

6. **Tier System:** The three tier-exclusive buildings (Ancestral Hall, Intelligence Agency, Royal Society) suggest a government tier progression mechanic. Clarify unlock conditions in game design.

### Units

7. **Charge System (Universal Pattern):** Builder (3), Missionary (2), Apostle (3), Inquisitor (3), Guru (3), Archaeologist (3), Military Engineer (2) all use a charge-depletion mechanic. Implement a `ChargePool` resource type on units; each action consumes 1+ charge; unit is deleted/disabled when charges = 0. Charges may be modified by policies/wonders (Builder case).

8. **Unit Cost Scaling:** Settler (+30 per existing), Builder (+4 per existing), Missionary (per-type), Apostle (per-type). Track cumulative unit purchases by type; multiply base cost by 1 + (scaling_factor × count).

9. **Movement Overrides (Helicopter, Heavy Chariot, Spy):** Create a movement calculation pipeline that allows units to override terrain costs, water crossing, or replace movement entirely (Spy traveling to cities). Separate "physical movement" from "travel mechanics."

10. **Auras (Medic, Supply Convoy, Support Units):** Design a per-turn aura system that scans adjacent hexes and applies buffs/heals to allies. Stationary vs. mobile auras may have different logic (Medic requires stationary).

11. **Religious Systems (Missionary, Apostle, Inquisitor, Guru):** Integrate with a religious pressure system. Each spread action adds/removes faith points to/from cities. Theological combat is a special combat type distinct from physical combat.

12. **Espionage (Spy):** Separate spy mechanics from normal units. Spies don't move to tiles; they "travel" to cities. Operations are actions with success chances and costs. Spy capacity is a global limit.

13. **Unit Actions & Branching:** Apostle can spread religion, evangelize beliefs, OR launch inquisition. Implement action branching so a single unit type can trigger multiple distinct actions. Rock Band has venue-gated performances (promotion-based restrictions).

14. **Capture Mechanics:** When Settler or Builder is captured by enemy, convert ownership and resource state. Implement as a post-combat action if a military unit defeats a civilian unit.

15. **Trading System:** Trader establishes Trade Routes (likely a standalone entity, not unit-based, but Trader is the actor). Roads auto-created on traversal. Plunder grants gold to enemy and destroys the unit.

16. **Unit Consumption:** Archaeologist and Naturalist are consumed (deleted) when charges = 0 or action completes. Implement unit deletion as a state mutation.

17. **Unit Replacement (Tech Progression):** Supply Convoy replaces Medic, Drone replaces Observation Balloon, Mobile SAM replaces Anti-Air Gun. On tech unlock, auto-upgrade existing units or allow conversion in place. Requires a unit upgrade registry.

18. **Air & Naval Combat:** Air units don't move to tiles; they "patrol/intercept" from a base. Naval units have special visibility (submarines). Bombers target infrastructure (districts/improvements). Implement as special combat rules or action restrictions.

19. **WMD & Late-Game Mechanics:** Nuclear Submarine launches nuclear missiles, Giant Death Robot is immune to debuffs and has unique upgrades. These are lore flavor; implement as modifier exclusions and special action types.

---

# TECHNOLOGIES: Custom Modifier Backlog (Tech Tree Progression)

This section captures all engine-breaking mechanics from the Technology Tree that require bespoke TypeScript execution. Grouped by system domain.

---

## Eureka Triggers (Ancient Era)

These are action-based condition checks that accelerate technology progress. Eurekas require event listeners.

- [ ] **Eureka Condition:** Sailing: "Found a city on the Coast." → `EUREKA_FOUND_CITY_COAST` → Listen for CITY_FOUNDED event + coastal tile check.
- [ ] **Eureka Condition:** Astrology: "Discover a Natural Wonder." → `EUREKA_DISCOVER_NATURAL_WONDER` → Listen for UNIT_MOVEMENT to natural wonder tile.
- [ ] **Eureka Condition:** Irrigation: "Build a Farm on a resource." → `EUREKA_BUILD_FARM_ON_RESOURCE` → Listen for IMPROVEMENT_BUILD event matching FARM on resource.
- [ ] **Eureka Condition:** Writing: "Meet another Civilization." → `EUREKA_MEET_CIVILIZATION` → Listen for DIPLOMACY_CONTACT event.
- [ ] **Eureka Condition:** Archery: "Kill a unit with a Slinger." → `EUREKA_KILL_UNIT_WITH_SLINGER` → Listen for UNIT_KILLED event; check attacker unit class.
- [ ] **Eureka Condition:** Masonry: "Build a Quarry." → `EUREKA_BUILD_QUARRY` → Listen for IMPROVEMENT_BUILD event matching QUARRY.
- [ ] **Eureka Condition:** Bronze Working: "Kill 3 Barbarians." → `EUREKA_KILL_BARBARIANS_3` → Track cumulative barbarian kills; counter-based trigger.
- [ ] **Eureka Condition:** The Wheel: "Mine a resource." → `EUREKA_MINE_RESOURCE` → Listen for IMPROVEMENT_BUILD event matching MINE.

---

## Eureka Triggers (Classical Era)

- [ ] **Eureka Condition:** Celestial Navigation: "Improve 2 Sea Resources." → `EUREKA_IMPROVE_SEA_RESOURCES_2` → Track sea resource improvements; counter-based trigger.
- [ ] **Eureka Condition:** Currency: "Build a Trade Route." → `EUREKA_BUILD_TRADE_ROUTE` → Listen for TRADE_ROUTE_ESTABLISH action.
- [ ] **Eureka Condition:** Horseback Riding: "Build a Pasture." → `EUREKA_BUILD_PASTURE` → Listen for IMPROVEMENT_BUILD event matching PASTURE.
- [ ] **Eureka Condition:** Iron Working: "Build an Encampment." → `EUREKA_BUILD_ENCAMPMENT` → Listen for DISTRICT_BUILD event matching ENCAMPMENT.
- [ ] **Eureka Condition:** Shipbuilding: "Own 2 Galleys." → `EUREKA_OWN_GALLEYS_2` → Track owned unit count by type; counter-based trigger.
- [ ] **Eureka Condition:** Mathematics: "Build 3 different Districts." → `EUREKA_BUILD_DISTRICTS_3` → Track unique district types built; counter-based trigger.
- [ ] **Eureka Condition:** Construction: "Build a Water Mill." → `EUREKA_BUILD_WATER_MILL` → Listen for IMPROVEMENT_BUILD event matching WATER_MILL.
- [ ] **Eureka Condition:** Engineering: "Build Ancient Walls." → `EUREKA_BUILD_ANCIENT_WALLS` → Listen for BUILDING_BUILD event matching ANCIENT_WALLS.

---

## Eureka Triggers (Medieval Era)

- [ ] **Eureka Condition:** Apprenticeship: "Build 3 Mines." → `EUREKA_BUILD_MINES_3` → Track mine improvements count; counter-based trigger.
- [ ] **Eureka Condition:** Stirrups: "Found the Feudalism civic." → `EUREKA_FOUND_CIVIC_FEUDALISM` → Listen for CIVIC_ADOPT event matching FEUDALISM.
- [ ] **Eureka Condition:** Machinery: "Own 3 Archers." → `EUREKA_OWN_ARCHERS_3` → Track owned unit count; counter-based trigger.
- [ ] **Eureka Condition:** Education: "Earn a Great Scientist." → `EUREKA_EARN_GREAT_SCIENTIST` → Listen for GREAT_PERSON_EARNED event.
- [ ] **Eureka Condition:** Military Tactics: "Kill a unit with a Spearman." → `EUREKA_KILL_UNIT_WITH_SPEARMAN` → Listen for UNIT_KILLED event; check attacker unit type.
- [ ] **Eureka Condition:** Buttress: "Build a Classical Era Wonder." → `EUREKA_BUILD_CLASSICAL_WONDER` → Listen for WONDER_BUILD event; check wonder era.

---

## Eureka Triggers (Renaissance Era)

- [ ] **Eureka Condition:** Gunpowder: "Build an Armory." → `EUREKA_BUILD_ARMORY` → Listen for BUILDING_BUILD event matching ARMORY.
- [ ] **Eureka Condition:** Printing: "Build 2 Universities." → `EUREKA_BUILD_UNIVERSITIES_2` → Track building count; counter-based trigger.
- [ ] **Eureka Condition:** Metal Casting: "Own 2 Crossbowmen." → `EUREKA_OWN_CROSSBOWMEN_2` → Track owned unit count; counter-based trigger.
- [ ] **Eureka Condition:** Banking: "Have the Guilds civic." → `EUREKA_HAVE_CIVIC_GUILDS` → Check CIVICS_ADOPTED set.
- [ ] **Eureka Condition:** Astronomy: "Build a University adjacent to a Mountain." → `EUREKA_BUILD_UNIVERSITY_ADJACENT_MOUNTAIN` → Listen for BUILDING_BUILD event; check adjacency to FEATURE_MOUNTAIN.
- [ ] **Eureka Condition:** Square Rigging: "Kill a unit with a Musketman." → `EUREKA_KILL_UNIT_WITH_MUSKETMAN` → Listen for UNIT_KILLED event; check attacker unit type.
- [ ] **Eureka Condition:** Cartography: "Build 2 Harbors." → `EUREKA_BUILD_HARBORS_2` → Track district count; counter-based trigger.

---

## Eureka Triggers (Industrial Era)

- [ ] **Eureka Condition:** Industrialization: "Build 2 Workshops." → `EUREKA_BUILD_WORKSHOPS_2` → Track building count; counter-based trigger.
- [ ] **Eureka Condition:** Steam Power: "Build 2 Shipyards." → `EUREKA_BUILD_SHIPYARDS_2` → Track building count; counter-based trigger.
- [ ] **Eureka Condition:** Sanitation: "Build 2 Neighborhoods." → `EUREKA_BUILD_NEIGHBORHOODS_2` → Track district count; counter-based trigger.
- [ ] **Eureka Condition:** Economics: "Build 2 Banks." → `EUREKA_BUILD_BANKS_2` → Track building count; counter-based trigger.
- [ ] **Eureka Condition:** Ballistics: "Build 2 Forts." → `EUREKA_BUILD_FORTS_2` → Track improvement count; counter-based trigger.
- [ ] **Eureka Condition:** Military Science: "Kill a unit with a Knight." → `EUREKA_KILL_UNIT_WITH_KNIGHT` → Listen for UNIT_KILLED event; check attacker unit type.

---

## Eureka Triggers (Modern Era)

- [ ] **Eureka Condition:** Steel: "Build an Ironclad." → `EUREKA_BUILD_IRONCLAD` → Listen for UNIT_BUILD event matching IRONCLAD unit type.
- [ ] **Eureka Condition:** Electricity: "Build 2 Privateers." → `EUREKA_BUILD_PRIVATEERS_2` → Track unit build count; counter-based trigger.
- [ ] **Eureka Condition:** Radio: "Build a National Park." → `EUREKA_BUILD_NATIONAL_PARK` → Listen for ACTION_CREATE_NATIONAL_PARK.

---

## Eureka Triggers (Atomic Era)

- [ ] **Eureka Condition:** Rocketry: "Build a Research Lab." → `EUREKA_BUILD_RESEARCH_LAB` (shared with others) → Listen for BUILDING_BUILD event matching RESEARCH_LAB.
- [ ] **Eureka Condition:** Satellites: "Launch an Earth Satellite." → `EUREKA_LAUNCH_EARTH_SATELLITE` → Listen for PROJECT_LAUNCH event matching SATELLITE.
- [ ] **Eureka Condition:** Nuclear Fission: "Build a Research Lab." → (reused ID) → Same as Rocketry.
- [ ] **Eureka Condition:** Synthetic Materials: "Build 2 Aerodromes." → `EUREKA_BUILD_AERODROMES_2` → Track district count; counter-based trigger.

---

## Eureka Triggers (Information Era)

- [ ] **Eureka Condition:** Computers: "Have 8 Governments." → `EUREKA_HAVE_GOVERNMENTS_8` → Count active government slots or titles.
- [ ] **Eureka Condition:** Advanced AI: "Build a Research Lab." → (reused ID) → Same as Rocketry.
- [ ] **Eureka Condition:** Nuclear Fusion: "Kill a unit with a Fighter." → `EUREKA_KILL_UNIT_WITH_FIGHTER` → Listen for UNIT_KILLED event; check attacker unit class AIR_FIGHTER.
- [ ] **Eureka Condition:** Robotics: "Build a Military Academy." → `EUREKA_BUILD_MILITARY_ACADEMY` → Listen for BUILDING_BUILD event matching MILITARY_ACADEMY.

---

## Resource Revelation & Map Mechanics

- [ ] **Resource Revelation:** Animal Husbandry, Bronze Working, Gunpowder, Electricity, Industrialization, Nuclear Fission → `MOD_REVEAL_[RESOURCE]` → Scan map on tech unlock; grant vision to all tiles containing resource.
- [ ] **Feature Clearing (Woods):** Mining → `MOD_ALLOW_WOODS_CLEARING` → Allow IMPROVEMENT_HARVEST action on FEATURE_WOODS tiles.
- [ ] **Feature Clearing (Marsh):** Irrigation → `MOD_ALLOW_MARSH_CLEARING` → Allow IMPROVEMENT_HARVEST action on FEATURE_MARSH tiles.
- [ ] **Feature Clearing (Rainforest):** Bronze Working → `MOD_ALLOW_RAINFOREST_CLEARING` → Allow IMPROVEMENT_HARVEST action on FEATURE_RAINFOREST tiles.
- [ ] **Full Map Revelation:** Satellites → `MOD_REVEAL_MAP_ALL` → Grant vision to all tiles on map.
- [ ] **Fog of War Removal:** Satellites → `MOD_FOG_OF_WAR_REMOVE` → Disable fog of war calculation globally.

---

## Unit & Movement Mechanics (Tech-Gated)

- [ ] **Builder Embarkation:** Sailing → `MOD_BUILDER_EMBARK_ENABLE` → Allow UNIT_BUILDER to embark on water tiles.
- [ ] **All Units Embarkation:** Shipbuilding → `MOD_ALL_UNITS_EMBARK_ENABLE` → Remove embark restriction on all land units.
- [ ] **Ocean Tile Access:** Cartography → `MOD_OCEAN_UNITS_ENABLE` → Allow units to move into TERRAIN_OCEAN tiles.
- [ ] **Embarked Movement Bonus:** Steam Power → `MOD_EMBARKED_MOVEMENT_BONUS` → +2 movement for units on water. (Per-turn movement bonus.)

---

## Production & Yield Modifiers (Tech-Gated)

- [ ] **Mine Production Bonus:** Apprenticeship → `MOD_MINE_PRODUCTION_BONUS` → Mines receive +1 Production per tile globally.
- [ ] **Strategic Resource Mine Bonus:** Industrialization → `MOD_STRATEGIC_MINE_PRODUCTION_BONUS` → Mines on strategic resources receive additional +1 Production.
- [ ] **Tourism Global Boost:** Computers → `MOD_TOURISM_GLOBAL_BOOST` → +25% Tourism from all sources globally.

---

## Fortification & Defense Systems

- [ ] **Urban Defenses Grant:** Steel → `MOD_URBAN_DEFENSES_GRANT` → Replace ancient walls with urban defenses (400 Health); grant ranged attack to cities without walls. (Major fortification system overhaul.)

---

## Infrastructure & Project Unlocks

- [ ] **Hydroelectric Dams Enable:** Electricity → `MOD_HYDROELECTRIC_DAMS_ENABLE` → Allow construction of IMPROVEMENT_HYDROELECTRIC_DAM.
- [ ] **Science Victory Sequence Begin:** Rocketry → `MOD_SCIENCE_VICTORY_SEQUENCE_BEGIN` → Unlock science victory project chain (Spaceport, satellites, etc.).
- [ ] **Nuclear Device Project Enable:** Nuclear Fission → `MOD_NUCLEAR_DEVICE_PROJECT_ENABLE` → Unlock PROJECT_NUCLEAR_DEVICE.
- [ ] **Operation Ivy Project Enable:** Nuclear Fusion → `MOD_OPERATION_IVY_ENABLE` → Unlock PROJECT_OPERATION_IVY (thermonuclear advancement).
- [ ] **Thermonuclear Devices Enable:** Nuclear Fusion → `MOD_THERMONUCLEAR_DEVICES_ENABLE` → Unlock thermonuclear bomb variant; WMD escalation.

---

## Diplomacy & Visibility

- [ ] **Diplomatic Visibility Boost:** Printing → `MOD_DIPLOMATIC_VISIBILITY_BOOST` → Increase Diplomatic Visibility with all known Civilizations by 1 level. (Global diplomacy tracker update.)

---

## Advanced AI & Automation

- [ ] **Agent-Based Unit Automation:** Advanced AI → `MOD_AGENT_AUTOMATION_ENABLE` → Enables recursive logic for autonomous unit decision-making. (Complex behavioral system; likely requires AI/ML-style subsystem.)

---

## Victory Path Mechanics

- [ ] **Science Victory Final Milestone:** Offworld Mission → `MOD_SCIENCE_VICTORY_FINAL_MILESTONE` → Marks the completion condition for Science Victory path.
- [ ] **Repeatable Technology:** Predictive Systems → `MOD_TECH_REPEATABLE` → Tech can be researched multiple times (infinite progression option).
- [ ] **Giant Death Robot Upgrade Buffs:** Predictive Systems → `MOD_GIANT_DEATH_ROBOT_UPGRADE_BUFFS` → Provides global buffs to GDR unit; stacking or persistence mechanics.

---

## Summary Statistics (Updated)

- **Total Modifiers (Buildings + Districts):** 89 unique modifier IDs
- **Total Modifiers (Units):** 108+ unique modifier IDs
- **Total Modifiers (Technologies):** 50+ unique modifier IDs + 30+ eureka trigger IDs
- **Total Modifiers (All):** ~277+ modifier/event IDs
- **Buildings:** 27 entries
- **Districts:** 18 entries
- **Units:** 67 entries
- **Technologies:** 51 entries
- **Categories:** 40+ logical domains
- **Priority:** Implement resource revelation system first (affects gameplay immediately); then eureka trigger listeners; then embarkation/movement systems; then victory sequences and WMD systems last.

---

## Implementation Notes (Updated)

### Districts & Buildings

1. **Great People Points:** Design a universal `GrantGreatPersonPoints(type: string, amount: number)` system. Each modifier references a person type string (PROPHET, ENGINEER, SCIENTIST, etc.).

2. **Regional Yield Broadcasting:** Distinguish amenity broadcast (ZOO, STADIUM) from production broadcast (FACTORY). Both operate on a 6-tile radius but affect different yield types and citizen happiness.

3. **Placement Constraints:** Build a constraint validator that checks terrain, features, adjacency, and global uniqueness rules before construction is allowed.

4. **Power System:** Requires integration with a power grid tracker (city has power Y/N). Conditional bonuses fire only when powered.

5. **Theming Bonuses:** Need artifact/art type tracking, artist attribution, and era metadata to enable theming calculations.

6. **Tier System:** The three tier-exclusive buildings (Ancestral Hall, Intelligence Agency, Royal Society) suggest a government tier progression mechanic. Clarify unlock conditions in game design.

### Units

7. **Charge System (Universal Pattern):** Builder (3), Missionary (2), Apostle (3), Inquisitor (3), Guru (3), Archaeologist (3), Military Engineer (2) all use a charge-depletion mechanic. Implement a `ChargePool` resource type on units; each action consumes 1+ charge; unit is deleted/disabled when charges = 0. Charges may be modified by policies/wonders (Builder case).

8. **Unit Cost Scaling:** Settler (+30 per existing), Builder (+4 per existing), Missionary (per-type), Apostle (per-type). Track cumulative unit purchases by type; multiply base cost by 1 + (scaling_factor × count).

9. **Movement Overrides (Helicopter, Heavy Chariot, Spy):** Create a movement calculation pipeline that allows units to override terrain costs, water crossing, or replace movement entirely (Spy traveling to cities). Separate "physical movement" from "travel mechanics."

10. **Auras (Medic, Supply Convoy, Support Units):** Design a per-turn aura system that scans adjacent hexes and applies buffs/heals to allies. Stationary vs. mobile auras may have different logic (Medic requires stationary).

11. **Religious Systems (Missionary, Apostle, Inquisitor, Guru):** Integrate with a religious pressure system. Each spread action adds/removes faith points to/from cities. Theological combat is a special combat type distinct from physical combat.

12. **Espionage (Spy):** Separate spy mechanics from normal units. Spies don't move to tiles; they "travel" to cities. Operations are actions with success chances and costs. Spy capacity is a global limit.

13. **Unit Actions & Branching:** Apostle can spread religion, evangelize beliefs, OR launch inquisition. Implement action branching so a single unit type can trigger multiple distinct actions. Rock Band has venue-gated performances (promotion-based restrictions).

14. **Capture Mechanics:** When Settler or Builder is captured by enemy, convert ownership and resource state. Implement as a post-combat action if a military unit defeats a civilian unit.

15. **Trading System:** Trader establishes Trade Routes (likely a standalone entity, not unit-based, but Trader is the actor). Roads auto-created on traversal. Plunder grants gold to enemy and destroys the unit.

16. **Unit Consumption:** Archaeologist and Naturalist are consumed (deleted) when charges = 0 or action completes. Implement unit deletion as a state mutation.

17. **Unit Replacement (Tech Progression):** Supply Convoy replaces Medic, Drone replaces Observation Balloon, Mobile SAM replaces Anti-Air Gun. On tech unlock, auto-upgrade existing units or allow conversion in place. Requires a unit upgrade registry.

18. **Air & Naval Combat:** Air units don't move to tiles; they "patrol/intercept" from a base. Naval units have special visibility (submarines). Bombers target infrastructure (districts/improvements). Implement as special combat rules or action restrictions.

19. **WMD & Late-Game Mechanics:** Nuclear Submarine launches nuclear missiles, Giant Death Robot is immune to debuffs and has unique upgrades. These are lore flavor; implement as modifier exclusions and special action types.

### Technologies

20. **Eureka Trigger System:** Build an event-listener architecture that detects in-game actions and checks against eureka conditions. Eurekas are probabilistic (player has X% chance to trigger) or deterministic (instant unlock). Counter-based eurekas (build N items) require cumulative tracking on a per-technology basis.

21. **Resource Revelation on Tech Unlock:** When a tech with MOD_REVEAL_[RESOURCE] is researched, scan the map for all tiles containing that resource and grant visibility. This may involve FOW updates or a global resource tracker.

22. **Map Revelation (Satellites):** Full map reveal (MOD_REVEAL_MAP_ALL) requires disabling FOW computation for the current player. Implement as a global boolean flag per civilization.

23. **Feature Clearing Tech-Gating:** Tiles have "improveability" which depends on known techs. Implement as a tech-gated improvement registry that checks TECH_UNLOCKS before allowing IMPROVEMENT_HARVEST.

24. **Embarkation & Water Movement:** Embarkation is a multi-stage tech unlock (Sailing → Shipbuilding → Ocean tiles). Implement as a movement rule set that checks (unit class, tech tier, terrain type) before allowing water movement.

25. **Victory Path Sequences:** Science Victory has a linear progression (Rocketry → Satellites → Offworld Mission). Implement as a project-prerequisite graph; projects are "locked" until their tech and prior projects are complete.

26. **WMD & Thermonuclear Escalation:** Nuclear Fission → Nuclear Device project; Nuclear Fusion → Operation Ivy + Thermonuclear escalation. WMD effects are likely outside scope (just unlock the option); implement as victory conditions or special projects.

27. **Repeatable Tech (Predictive Systems):** Standard techs are researched once and remain unlocked. Repeatable techs can be researched infinitely, each level providing marginal buffs. Implement as a separate tech tier or repeat flag in the tech blueprint.

---

# CIVICS: Custom Modifier Backlog (Civic Tree Progression)

This section captures all engine-breaking mechanics from the Civic Tree that require bespoke TypeScript execution. Grouped by system domain.

---

## Civic Inspiration Triggers (Ancient Era)

These are action-based condition checks that accelerate civic progress. Inspirations parallel Eurekas in the tech system.

- [ ] **Inspiration Condition:** Craftsmanship: "Improve 3 tiles." → `INSPIRATION_IMPROVE_TILES_3` → Track tile improvement count; counter-based trigger.
- [ ] **Inspiration Condition:** Foreign Trade: "Discover a second continent." → `INSPIRATION_DISCOVER_CONTINENT_2` → Listen for UNIT_MOVEMENT event; track continental map discovery.
- [ ] **Inspiration Condition:** Military Tradition: "Clear a Barbarian Outpost." → `INSPIRATION_CLEAR_BARBARIAN_OUTPOST` → Listen for BARBARIAN_OUTPOST_CLEARED event.
- [ ] **Inspiration Condition:** Early Empire: "Reach a total population of 6 in your empire." → `INSPIRATION_EMPIRE_POPULATION_6` → Track cumulative population across all cities; counter-based trigger.
- [ ] **Inspiration Condition:** State Workforce: "Build any specialized District." → `INSPIRATION_BUILD_SPECIALIZED_DISTRICT` → Listen for DISTRICT_BUILD event; check district type (non-city-center).
- [ ] **Inspiration Condition:** Mysticism: "Found a Religion." → `INSPIRATION_FOUND_RELIGION` → Listen for RELIGION_FOUNDED event.

---

## Civic Inspiration Triggers (Classical Era)

- [ ] **Inspiration Condition:** Games and Recreation: "Research the Construction technology." → `INSPIRATION_RESEARCH_TECH_CONSTRUCTION` → Listen for TECH_RESEARCHED event matching TECH_CONSTRUCTION.
- [ ] **Inspiration Condition:** Political Philosophy: "Meet 3 City-States." → `INSPIRATION_MEET_CITY_STATES_3` → Track city-state contacts; counter-based trigger.
- [ ] **Inspiration Condition:** Drama and Poetry: "Build a Wonder." → `INSPIRATION_BUILD_WONDER` → Listen for WONDER_BUILD event.
- [ ] **Inspiration Condition:** Military Training: "Build an Encampment." → `INSPIRATION_BUILD_ENCAMPMENT` → Listen for DISTRICT_BUILD event matching ENCAMPMENT.
- [ ] **Inspiration Condition:** Defensive Tactics: "Be the target of a Declaration of War." → `INSPIRATION_DECLARED_WAR_TARGET` → Listen for DIPLOMACY_WAR_DECLARED event; check if player is target.
- [ ] **Inspiration Condition:** Recorded History: "Build 2 Campus districts." → `INSPIRATION_BUILD_CAMPUS_2` → Track district build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Theology: "Found a Religion." → (reused ID) → Same as Mysticism.
- [ ] **Inspiration Condition:** Naval Tradition: "Kill a unit with a Quadrireme." → `INSPIRATION_KILL_UNIT_WITH_QUADRIREME` → Listen for UNIT_KILLED event; check attacker unit type.

---

## Civic Inspiration Triggers (Medieval Era)

- [ ] **Inspiration Condition:** Feudalism: "Build 6 Farms." → `INSPIRATION_BUILD_FARMS_6` → Track improvement build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Divine Right: "Build 2 Temples." → `INSPIRATION_BUILD_TEMPLES_2` → Track building build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Mercenaries: "Own 8 military units." → `INSPIRATION_OWN_MILITARY_UNITS_8` → Track owned unit count by class; counter-based trigger.

---

## Civic Inspiration Triggers (Renaissance Era)

- [ ] **Inspiration Condition:** Humanism: "Earn a Great Artist." → `INSPIRATION_EARN_GREAT_ARTIST` → Listen for GREAT_PERSON_EARNED event.
- [ ] **Inspiration Condition:** Mercantilism: "Earn a Great Merchant." → `INSPIRATION_EARN_GREAT_MERCHANT` → Listen for GREAT_PERSON_EARNED event.
- [ ] **Inspiration Condition:** Exploration: "Build 2 Caravels." → `INSPIRATION_BUILD_CARAVELS_2` → Track unit build count by type; counter-based trigger.

---

## Civic Inspiration Triggers (Industrial Era)

- [ ] **Inspiration Condition:** Nationalism: "Declare war using a Casus Belli." → `INSPIRATION_DECLARE_WAR_CASUS_BELLI` → Listen for DIPLOMACY_WAR_DECLARED event; check casus belli flag.
- [ ] **Inspiration Condition:** Urbanization: "Build a city with 15 Population." → `INSPIRATION_CITY_POPULATION_15` → Track population per city; trigger when any city reaches 15.

---

## Civic Inspiration Triggers (Modern Era)

- [ ] **Inspiration Condition:** Suffrage: "Build 4 Sewers." → `INSPIRATION_BUILD_SEWERS_4` → Track building build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Totalitarianism: "Build 3 Military Academies." → `INSPIRATION_BUILD_MILITARY_ACADEMIES_3` → Track building build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Class Struggle: "Build 3 Factories." → `INSPIRATION_BUILD_FACTORIES_3` → Track building build count by type; counter-based trigger.

---

## Civic Inspiration Triggers (Atomic & Information Era)

- [ ] **Inspiration Condition:** Cultural Heritage: "Build an Artifact Museum." → `INSPIRATION_BUILD_ARTIFACT_MUSEUM` → Listen for BUILDING_BUILD event matching ARTIFACT_MUSEUM.
- [ ] **Inspiration Condition:** Globalization: "Build 3 Airports." → `INSPIRATION_BUILD_AIRPORTS_3` → Track district build count by type; counter-based trigger.
- [ ] **Inspiration Condition:** Social Media: "Build 2 Broadcast Centers." → `INSPIRATION_BUILD_BROADCAST_CENTERS_2` → Track building build count by type; counter-based trigger.

---

## Social Policy & Government Mechanics

- [ ] **Initial Social Policy Unlock:** Code of Laws → `MOD_SOCIAL_POLICY_SLOT_UNLOCK` → Grant player 1 initial Social Policy slot on civic adoption. (Policy system integration.)
- [ ] **Tier 3 Government:** Suffrage, Totalitarianism, Class Struggle → `MOD_TIER_3_GOVERNMENT` → Marks government as tier 3 (late-game unlock). (Government tier system.)

---

## Improvement & Adjacency Bonuses (Civic-Gated)

- [ ] **Farm Adjacency Bonus:** Feudalism → `MOD_FARM_ADJACENCY_FOOD_BONUS` → Farms receive +1 Food for every 2 adjacent Farms. (Tile-to-tile synergy bonus; requires adjacency calculation.)
- [ ] **Lumber Mill & Mine Production:** Mercantilism → `MOD_LUMBER_MILL_MINE_PRODUCTION_BONUS` → Lumber Mills and Mine improvements receive +1 Production globally.

---

## Unit Mechanics (Civic-Gated)

- [ ] **Unit Corps Formation:** Nationalism → `MOD_UNIT_CORPS_FORMATION` → Allows combining two identical land units into a Corps (+10 Combat Strength). (New unit composition/metagroup system.)
- [ ] **Unit Upgrade Cost Reduction:** Mercenaries → `MOD_UNIT_UPGRADE_COST_REDUCTION` → Units can be upgraded for 50% less Gold. (Cost modifier on unit upgrade action.)

---

## Suzerain City-State Yield Bonuses

- [ ] **Science from City-State Suzerainty:** Globalization → `MOD_SCIENCE_SUZERAIN_CITY_STATE` → +5% Science per City-State you are Suzerain of. (Multiplicative city-state bonus; requires suzerainty tracking.)
- [ ] **Culture from City-State Suzerainty:** Social Media → `MOD_CULTURE_SUZERAIN_CITY_STATE` → +5% Culture per City-State you are Suzerain of. (Multiplicative city-state bonus.)

---

## Repeatable Civics & Late-Game Mechanics

- [ ] **Repeatable Civic:** Cultural Hegemony → `MOD_CIVIC_REPEATABLE` → Civic can be adopted multiple times (infinite progression option).
- [ ] **Tourism Pressure Increase:** Cultural Hegemony → `MOD_TOURISM_PRESSURE_INCREASE` → Increases Tourism pressure against other civilizations. (Global diplomacy/victory pressure mechanic.)

---

## Summary Statistics (Final Update)

- **Total Modifiers (Buildings + Districts):** 89 unique modifier IDs
- **Total Modifiers (Units):** 108+ unique modifier IDs
- **Total Modifiers (Technologies):** 80+ modifier IDs + 46 eureka trigger IDs
- **Total Modifiers (Civics):** 20+ modifier IDs + 20+ inspiration trigger IDs
- **Total Modifiers (All Systems):** ~363+ modifier/trigger/action IDs
- **Buildings:** 27 entries
- **Districts:** 18 entries
- **Units:** 67 entries
- **Technologies:** 51 entries
- **Civics:** 30 entries
- **Categories:** 45+ logical domains
- **Priority:** Implement inspiration trigger system first (mirrors tech eurekas); then social policy/government tier systems; then improvement adjacency bonuses; then city-state suzerainty yields.

---

## Implementation Notes (Civics)

28. **Inspiration Trigger System:** Build an event-listener architecture parallel to the tech eureka system. Inspirations detect in-game actions (build improvements, earn great people, reach population thresholds) and may be probabilistic or deterministic. Share event infrastructure with eureka triggers; likely can reuse most listeners.

29. **Social Policy System:** Code of Laws grants initial policy slot. Policies are abstract effects that modify gameplay (combat, production, yields, etc.). Likely requires a policy-slot inventory per civilization and a policy-application system.

30. **Government Tier System:** Civics unlock governments of increasing tiers (Tier 1: Chiefdom; Tier 2: Monarchy, Democracy, etc.; Tier 3: Fascism, Communism, Democracy variants). Implement as a government blueprint with tier field; gating checks tier prerequisite.

31. **Improvement Adjacency Synergy (Feudalism):** Farms gain +1 Food per 2 adjacent farms. Requires hexagon neighbor enumeration and a per-improvement bonus registry indexed by "adjacent improvement type." On farm placement, scan neighbors; apply bonus to all adjacent farms.

32. **Unit Corps Formation (Nationalism):** Two identical units can merge into a Corps (metagroup). Implement as a new unit-composition type or UnitGroup entity. Corps units have base_stats + bonus. Reverse operation may be needed (split corps back to units).

33. **City-State Suzerainty Yields (Globalization, Social Media):** +5% Science/Culture per city-state where player is suzerain. Requires per-civilization suzerainty tracking and a multiplicative yield formula. Triggers on each yield calculation or on suzerainty change.

34. **Tourism Pressure & Repeatable Civics (Cultural Hegemony):** Tourism pressure is a diplomatic victory mechanic. Repeatable civics can be adopted infinitely (like repeatable techs). Implement as a separate civic tier or flag; track adoption count for yield scaling.

