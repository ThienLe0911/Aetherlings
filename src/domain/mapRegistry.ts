import charactersData from '../data/characters.config.json';
import creaturesData from '../data/creatures.config.json';
import itemsData from '../data/items.config.json';
import { ELEMENT_FIELD_SKILL_MAP, resolveObstacleRequiredElement } from './fieldSkills';
import cliffsideCoastData from '../data/maps/cliffside_coast.map.json';
import emeraldMeadowData from '../data/maps/emerald_meadow.map.json';
import glowshroomWoodsData from '../data/maps/glowshroom_woods.map.json';
import harborTownData from '../data/maps/harbor_town.map.json';
import northernAstralGateData from '../data/maps/northern_astral_gate.map.json';
import sanctuaryGardenData from '../data/maps/sanctuary_garden.map.json';
import skyHotspringHavenData from '../data/maps/sky_hotspring_haven.map.json';
import starterVillageData from '../data/maps/starter_village.map.json';
import stormSummitSanctumData from '../data/maps/storm_summit_sanctum.map.json';
import sylvanShrineData from '../data/maps/sylvan_shrine.map.json';
import tidalGrottoShrineData from '../data/maps/tidal_grotto_shrine.map.json';
import travelerCampfireData from '../data/maps/traveler_campfire.map.json';
import mapItemsData from '../data/map-items.config.json';
import {
  CollisionType,
  type DataValidationReport,
  type MapConfig,
  type MapItemsConfigFile
} from './types';

export interface WorldMapsBundle {
  maps: Record<string, MapConfig>;
  mapItems: MapItemsConfigFile;
}

export function loadAct1WorldBundle(): WorldMapsBundle {
  const list = [
    structuredClone(starterVillageData) as MapConfig,
    structuredClone(emeraldMeadowData) as MapConfig,
    structuredClone(travelerCampfireData) as MapConfig,
    structuredClone(glowshroomWoodsData) as MapConfig,
    structuredClone(sylvanShrineData) as MapConfig
  ];

  const act1Ids = new Set(list.map((m) => m.id));
  const maps: Record<string, MapConfig> = {};
  for (const m of list) {
    m.portals = m.portals.filter((p) => act1Ids.has(p.targetMapId));
    maps[m.id] = m;
  }

  return {
    maps,
    mapItems: structuredClone(mapItemsData) as MapItemsConfigFile
  };
}

export function loadPart1WorldBundle(): WorldMapsBundle {
  const act1 = loadAct1WorldBundle();
  act1.maps['sylvan_shrine'] = structuredClone(sylvanShrineData) as MapConfig;
  const extra = [
    structuredClone(harborTownData) as MapConfig,
    structuredClone(cliffsideCoastData) as MapConfig,
    structuredClone(tidalGrottoShrineData) as MapConfig,
    structuredClone(skyHotspringHavenData) as MapConfig,
    structuredClone(stormSummitSanctumData) as MapConfig,
    structuredClone(northernAstralGateData) as MapConfig
  ];

  for (const m of extra) {
    act1.maps[m.id] = m;
  }

  return act1;
}

export function loadCaretakerWorldBundle(): WorldMapsBundle {
  const part1 = loadPart1WorldBundle();
  part1.maps['sanctuary_garden'] = structuredClone(sanctuaryGardenData) as MapConfig;
  return part1;
}

export function getMapConfig(bundle: WorldMapsBundle, mapId: string): MapConfig {
  const m = bundle.maps[mapId];
  if (!m) {
    throw new Error(`Unknown mapId '${mapId}'.`);
  }
  return structuredClone(m);
}

export function validateWorldMapsBundle(
  bundle: WorldMapsBundle,
  viDict: Record<string, string>,
  enDict: Record<string, string>
): DataValidationReport {
  const errors: string[] = [];
  const itemIds = new Set(itemsData.items.map((i) => i.id));
  const validSprites = new Set(Object.keys(charactersData.characters));
  const checkKey = (k: string, ctx: string) => {
    if (!viDict[k] || !enDict[k]) {
      errors.push(`Missing VI/EN translation '${k}' (${ctx}).`);
    }
  };

  for (const [id, map] of Object.entries(bundle.maps)) {
    const expectedLen = map.width * map.height;
    if (
      map.layers.ground.length !== expectedLen ||
      map.layers.collision.length !== expectedLen
    ) {
      errors.push(`Map '${id}' layer dimensions mismatch.`);
    }

    const sIdx = map.spawn.y * map.width + map.spawn.x;
    if (map.layers.collision[sIdx] !== CollisionType.WALKABLE) {
      errors.push(`Map '${id}' spawn (${map.spawn.x},${map.spawn.y}) is not walkable.`);
    }

    checkKey(map.nameKey, `map:${id}.name`);
    checkKey(map.subtitleKey, `map:${id}.subtitle`);

    for (const portal of map.portals) {
      for (let py = portal.y; py < portal.y + portal.height; py++) {
        for (let px = portal.x; px < portal.x + portal.width; px++) {
          const pIdx = py * map.width + px;
          if (map.layers.collision[pIdx] !== CollisionType.WALKABLE) {
            errors.push(`Portal '${portal.id}' source tile (${px},${py}) on '${id}' is not walkable.`);
          }
        }
      }
      const target = bundle.maps[portal.targetMapId];
      if (!target) {
        errors.push(`Portal '${portal.id}' targets unknown map '${portal.targetMapId}'.`);
        continue;
      }
      const tIdx = portal.targetY * target.width + portal.targetX;
      if (target.layers.collision[tIdx] !== CollisionType.WALKABLE) {
        errors.push(
          `Portal '${portal.id}' target (${portal.targetX},${portal.targetY}) on '${portal.targetMapId}' is not walkable.`
        );
      }
      if (portal.blockedDialogueKey) {
        checkKey(portal.blockedDialogueKey, `portal:${portal.id}.blocked`);
      }
    }

    for (const npc of map.npcs) {
      checkKey(npc.nameKey, `npc:${npc.id}.name`);
      if (!validSprites.has(npc.spriteId)) {
        errors.push(`NPC '${npc.id}' references unknown spriteId '${npc.spriteId}'.`);
      }
      for (const dk of npc.dialogueKeys) {
        checkKey(dk, `npc:${npc.id}.dialogue`);
      }
      if (npc.defeatedDialogueKeys) {
        for (const dk of npc.defeatedDialogueKeys) {
          checkKey(dk, `npc:${npc.id}.defeatedDialogue`);
        }
      }
      if (npc.blockedChallengeDialogueKeys) {
        for (const dk of npc.blockedChallengeDialogueKeys) {
          checkKey(dk, `npc:${npc.id}.blockedChallenge`);
        }
      }
      if (npc.givesItemIdOnWin && !itemIds.has(npc.givesItemIdOnWin)) {
        errors.push(`NPC '${npc.id}' gives unknown item '${npc.givesItemIdOnWin}'.`);
      }
      if (npc.trainerTeam) {
        for (const t of npc.trainerTeam) {
          if (!creaturesData.creatures.some((c) => c.id === t.speciesId)) {
            errors.push(`NPC '${npc.id}' trainerTeam references unknown species '${t.speciesId}'.`);
          }
        }
      }
      if (npc.sideQuestConfig) {
        const sq = npc.sideQuestConfig;
        if (sq.requiresItemId && !itemIds.has(sq.requiresItemId)) {
          errors.push(`NPC '${npc.id}' sideQuestConfig references unknown requiresItemId '${sq.requiresItemId}'.`);
        }
        if (sq.rewardsItemId && !itemIds.has(sq.rewardsItemId)) {
          errors.push(`NPC '${npc.id}' sideQuestConfig references unknown rewardsItemId '${sq.rewardsItemId}'.`);
        }
        for (const dk of sq.notReadyDialogueKeys) {
          checkKey(dk, `npc:${npc.id}.sideQuest.notReady`);
        }
        for (const dk of sq.completedDialogueKeys) {
          checkKey(dk, `npc:${npc.id}.sideQuest.completed`);
        }
      }
    }

    if (map.ambientCritters) {
      for (const cr of map.ambientCritters) {
        const cIdx = cr.homeY * map.width + cr.homeX;
        if (map.layers.collision[cIdx] !== CollisionType.WALKABLE) {
          errors.push(`Critter '${cr.id}' on '${id}' placed on non-walkable tile (${cr.homeX},${cr.homeY}).`);
        }
      }
    }

    if (map.encounterTable) {
      for (const enc of map.encounterTable) {
        if (!creaturesData.creatures.some((c) => c.id === enc.speciesId)) {
          errors.push(`Map '${id}' encounterTable references unknown species '${enc.speciesId}'.`);
        }
      }
    }
  }

  for (const obj of bundle.mapItems.mapObjects) {
    const map = bundle.maps[obj.mapId];
    if (!map) continue;
    if (obj.reward && !itemIds.has(obj.reward.itemId)) {
      errors.push(`MapObject '${obj.uid}' references unknown reward item '${obj.reward.itemId}'.`);
    }
    if (obj.dialogueKeys) {
      for (const dk of obj.dialogueKeys) checkKey(dk, `mapObject:${obj.uid}`);
    }
    if (obj.unlockTiles) {
      for (const ut of obj.unlockTiles) {
        if (ut.x < 0 || ut.y < 0 || ut.x >= map.width || ut.y >= map.height) {
          errors.push(`MapObject '${obj.uid}' unlockTile (${ut.x},${ut.y}) out of bounds.`);
        }
      }
    }
    if (obj.summonWild && !creaturesData.creatures.some((c) => c.id === obj.summonWild!.speciesId)) {
      errors.push(`MapObject '${obj.uid}' summonWild references unknown species '${obj.summonWild.speciesId}'.`);
    }
    if (obj.type === 'field_obstacle') {
      const reqEl = resolveObstacleRequiredElement(obj);
      const def = ELEMENT_FIELD_SKILL_MAP[reqEl];
      if (!def) {
        errors.push(`MapObject '${obj.uid}' field_obstacle has invalid requiredElement '${reqEl}'.`);
      } else if (obj.obstacleKind && !def.supportedObstacles.includes(obj.obstacleKind)) {
        errors.push(
          `MapObject '${obj.uid}' obstacleKind '${obj.obstacleKind}' does not match requiredElement '${reqEl}'.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
