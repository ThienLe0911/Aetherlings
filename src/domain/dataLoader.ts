import creaturesData from '../data/creatures.config.json';
import itemsData from '../data/items.config.json';
import mapItemsData from '../data/map-items.config.json';
import movesData from '../data/moves.config.json';
import starterVillageData from '../data/maps/starter_village.map.json';
import {
  CollisionType,
  type CreaturesConfigFile,
  type CritterSpecies,
  type DataValidationReport,
  type DecorPropKind,
  type ElementType,
  type GameDataBundle,
  type ItemsConfigFile,
  type MapConfig,
  type MapItemsConfigFile,
  type MovesConfigFile
} from './types';

export interface CreatureDataBundle {
  creatures: CreaturesConfigFile;
  moves: MovesConfigFile;
}

const VALID_ELEMENTS = new Set<ElementType>([
  'fire',
  'water',
  'grass',
  'electric',
  'earth',
  'aether'
]);

const VALID_DECOR_PROP_KINDS = new Set<DecorPropKind>([
  'campfire',
  'brazier',
  'barrel',
  'crate',
  'stump',
  'boulder'
]);

const VALID_CRITTER_SPECIES = new Set<CritterSpecies>(['meadow_slime', 'bloom_bud']);

export function loadStarterVillageBundle(): GameDataBundle {
  return {
    items: structuredClone(itemsData) as ItemsConfigFile,
    map: structuredClone(starterVillageData) as MapConfig,
    mapItems: structuredClone(mapItemsData) as MapItemsConfigFile
  };
}

export function validateGameDataBundle(
  bundle: GameDataBundle,
  viDict: Record<string, string>,
  enDict: Record<string, string>
): DataValidationReport {
  const errors: string[] = [];
  const { items, map, mapItems } = bundle;

  const expectedCells = map.width * map.height;
  if (map.width <= 0 || map.height <= 0 || map.tileSize !== 16) {
    errors.push(`Invalid map dimensions or tileSize for map '${map.id}'.`);
  }

  for (const layerName of ['ground', 'decor', 'collision', 'overhead'] as const) {
    const arr = map.layers[layerName];
    if (!Array.isArray(arr) || arr.length !== expectedCells) {
      errors.push(
        `Map '${map.id}' layer '${layerName}' length (${arr?.length ?? 'missing'}) != ${expectedCells}.`
      );
    }
  }

  const checkKey = (key: string | undefined, context: string) => {
    if (!key) {
      errors.push(`Missing i18n key in ${context}.`);
      return;
    }
    if (!viDict[key] || viDict[key].trim().length === 0) {
      errors.push(`Missing VI translation for '${key}' (${context}).`);
    }
    if (!enDict[key] || enDict[key].trim().length === 0) {
      errors.push(`Missing EN translation for '${key}' (${context}).`);
    }
  };

  checkKey(map.nameKey, `map:${map.id}.nameKey`);
  checkKey(map.subtitleKey, `map:${map.id}.subtitleKey`);

  const itemIds = new Set<string>();
  for (const item of items.items) {
    if (itemIds.has(item.id)) {
      errors.push(`Duplicate item id '${item.id}'.`);
    }
    itemIds.add(item.id);
    checkKey(item.nameKey, `item:${item.id}.nameKey`);
    checkKey(item.descKey, `item:${item.id}.descKey`);
  }

  for (const npc of map.npcs) {
    if (npc.x < 0 || npc.x >= map.width || npc.y < 0 || npc.y >= map.height) {
      errors.push(`NPC '${npc.id}' out of bounds (${npc.x}, ${npc.y}).`);
    }
    checkKey(npc.nameKey, `npc:${npc.id}.nameKey`);
    for (const dKey of npc.dialogueKeys) {
      checkKey(dKey, `npc:${npc.id}.dialogue`);
    }
  }

  for (const portal of map.portals) {
    if (portal.blockedDialogueKey) {
      checkKey(portal.blockedDialogueKey, `portal:${portal.id}.blockedDialogueKey`);
    }
  }

  if (map.decorProps) {
    const seenProps = new Set<string>();
    for (const prop of map.decorProps) {
      if (seenProps.has(prop.id)) {
        errors.push(`Duplicate decorProp id '${prop.id}'.`);
      }
      seenProps.add(prop.id);
      if (!VALID_DECOR_PROP_KINDS.has(prop.kind)) {
        errors.push(`DecorProp '${prop.id}' has unknown kind '${String(prop.kind)}'.`);
      }
      if (prop.x < 0 || prop.x >= map.width || prop.y < 0 || prop.y >= map.height) {
        errors.push(`DecorProp '${prop.id}' out of bounds (${prop.x}, ${prop.y}).`);
      }
    }
  }

  if (map.ambientCritters) {
    const seenCritters = new Set<string>();
    for (const critter of map.ambientCritters) {
      if (seenCritters.has(critter.id)) {
        errors.push(`Duplicate ambientCritter id '${critter.id}'.`);
      }
      seenCritters.add(critter.id);
      if (!VALID_CRITTER_SPECIES.has(critter.species)) {
        errors.push(`AmbientCritter '${critter.id}' has unknown species '${String(critter.species)}'.`);
      }
      if (critter.homeX < 0 || critter.homeX >= map.width || critter.homeY < 0 || critter.homeY >= map.height) {
        errors.push(`AmbientCritter '${critter.id}' home out of bounds (${critter.homeX}, ${critter.homeY}).`);
      } else {
        const col = map.layers.collision[critter.homeY * map.width + critter.homeX];
        if (col !== CollisionType.WALKABLE) {
          errors.push(`AmbientCritter '${critter.id}' home (${critter.homeX}, ${critter.homeY}) is not walkable.`);
        }
      }
      if (!(critter.wanderRadius > 0)) {
        errors.push(`AmbientCritter '${critter.id}' wanderRadius must be > 0.`);
      }
    }
  }

  const seenUids = new Set<string>();
  for (const obj of mapItems.mapObjects) {
    if (seenUids.has(obj.uid)) {
      errors.push(`Duplicate mapObject uid '${obj.uid}'.`);
    }
    seenUids.add(obj.uid);

    if (obj.mapId === map.id) {
      if (obj.x < 0 || obj.x >= map.width || obj.y < 0 || obj.y >= map.height) {
        errors.push(`MapObject '${obj.uid}' out of bounds (${obj.x}, ${obj.y}).`);
      }
    }

    if (obj.type === 'mystery_block') {
      if (!obj.reward) {
        errors.push(`Mystery block '${obj.uid}' missing reward.`);
      } else if (!itemIds.has(obj.reward.itemId)) {
        errors.push(
          `Mystery block '${obj.uid}' references unknown reward itemId '${obj.reward.itemId}'.`
        );
      }
    }

    if (obj.dialogueKeys) {
      for (const dKey of obj.dialogueKeys) {
        checkKey(dKey, `mapObject:${obj.uid}.dialogue`);
      }
    }
  }

  const viKeys = Object.keys(viDict);
  const enKeys = Object.keys(enDict);
  for (const k of viKeys) {
    if (!(k in enDict)) {
      errors.push(`Key '${k}' exists in vi.json but missing in en.json.`);
    }
  }
  for (const k of enKeys) {
    if (!(k in viDict)) {
      errors.push(`Key '${k}' exists in en.json but missing in vi.json.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function loadCreatureDataBundle(): CreatureDataBundle {
  return {
    creatures: structuredClone(creaturesData) as CreaturesConfigFile,
    moves: structuredClone(movesData) as MovesConfigFile
  };
}

export function validateCreatureDataBundle(
  bundle: CreatureDataBundle,
  viDict: Record<string, string>,
  enDict: Record<string, string>
): DataValidationReport {
  const errors: string[] = [];
  const { creatures, moves } = bundle;

  const checkKey = (key: string, ctx: string): void => {
    if (!viDict[key] || viDict[key].trim().length === 0) {
      errors.push(`Missing/empty VI translation '${key}' (${ctx}).`);
    }
    if (!enDict[key] || enDict[key].trim().length === 0) {
      errors.push(`Missing/empty EN translation '${key}' (${ctx}).`);
    }
  };

  const moveIds = new Set<string>();
  for (const move of moves.moves) {
    if (moveIds.has(move.id)) {
      errors.push(`Duplicate move id '${move.id}'.`);
    }
    moveIds.add(move.id);

    if (!VALID_ELEMENTS.has(move.element)) {
      errors.push(`Move '${move.id}' has invalid element '${move.element}'.`);
    }
    if (!(move.actionCommand.approachDurationMs > 0) || !(move.actionCommand.goodWindowMs > 0)) {
      errors.push(`Move '${move.id}' has invalid actionCommand timing windows.`);
    }
    checkKey(move.nameKey, `move:${move.id}.name`);
    checkKey(move.descKey, `move:${move.id}.desc`);
  }

  const creatureIds = new Set<string>();
  const dexNumbers = new Set<number>();
  for (const spec of creatures.creatures) {
    if (creatureIds.has(spec.id)) {
      errors.push(`Duplicate creature id '${spec.id}'.`);
    }
    creatureIds.add(spec.id);

    if (dexNumbers.has(spec.dexNumber)) {
      errors.push(`Duplicate dexNumber '${spec.dexNumber}' on creature '${spec.id}'.`);
    }
    dexNumbers.add(spec.dexNumber);

    if (!spec.elements || spec.elements.length === 0) {
      errors.push(`Creature '${spec.id}' has empty elements array.`);
    } else {
      for (const el of spec.elements) {
        if (!VALID_ELEMENTS.has(el)) {
          errors.push(`Creature '${spec.id}' has invalid element '${el}'.`);
        }
      }
    }

    if (
      spec.baseStats.hp <= 0 ||
      spec.baseStats.atk <= 0 ||
      spec.baseStats.def <= 0 ||
      spec.baseStats.spd <= 0
    ) {
      errors.push(`Creature '${spec.id}' has non-positive baseStats.`);
    }

    for (const entry of spec.learnset) {
      if (!moveIds.has(entry.moveId)) {
        errors.push(`Creature '${spec.id}' learnset references unknown moveId '${entry.moveId}'.`);
      }
    }

    checkKey(spec.nameKey, `creature:${spec.id}.name`);
    checkKey(spec.loreKey, `creature:${spec.id}.lore`);
  }

  for (const spec of creatures.creatures) {
    if (spec.evolution && !creatureIds.has(spec.evolution.targetId)) {
      errors.push(`Creature '${spec.id}' evolution references unknown targetId '${spec.evolution.targetId}'.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
