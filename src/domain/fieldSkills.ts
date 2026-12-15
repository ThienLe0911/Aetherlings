import type {
  ElementType,
  FieldObstacleKind,
  MapInteractiveObject
} from './types';

export interface FieldSkillDefinition {
  element: ElementType;
  skillNameKey: string;
  supportedObstacles: readonly FieldObstacleKind[];
  successDialogueKey: string;
}

export const ELEMENT_FIELD_SKILL_MAP: Record<ElementType, FieldSkillDefinition> = {
  fire: {
    element: 'fire',
    skillNameKey: 'field_skill.fire.name',
    supportedObstacles: ['thorn_bush', 'ancient_brazier'],
    successDialogueKey: 'field_skill.fire.cleared'
  },
  water: {
    element: 'water',
    skillNameKey: 'field_skill.water.name',
    supportedObstacles: ['tide_barrier', 'dry_sprout'],
    successDialogueKey: 'field_skill.water.cleared'
  },
  grass: {
    element: 'grass',
    skillNameKey: 'field_skill.grass.name',
    supportedObstacles: ['vine_gap'],
    successDialogueKey: 'field_skill.grass.cleared'
  },
  electric: {
    element: 'electric',
    skillNameKey: 'field_skill.electric.name',
    supportedObstacles: ['volt_relay'],
    successDialogueKey: 'field_skill.electric.cleared'
  },
  earth: {
    element: 'earth',
    skillNameKey: 'field_skill.earth.name',
    supportedObstacles: ['buried_mound'],
    successDialogueKey: 'field_skill.earth.cleared'
  },
  aether: {
    element: 'aether',
    skillNameKey: 'field_skill.aether.name',
    supportedObstacles: ['mist_veil'],
    successDialogueKey: 'field_skill.aether.cleared'
  }
};

export function resolveObstacleRequiredElement(
  obstacle: Pick<MapInteractiveObject, 'requiredElement' | 'obstacleKind'>
): ElementType {
  if (obstacle.requiredElement) {
    return obstacle.requiredElement;
  }
  if (obstacle.obstacleKind) {
    for (const def of Object.values(ELEMENT_FIELD_SKILL_MAP)) {
      if (def.supportedObstacles.includes(obstacle.obstacleKind)) {
        return def.element;
      }
    }
  }
  return 'fire';
}

export function canUseFieldSkillOnObstacle(
  partyElements: ReadonlySet<ElementType>,
  obstacle: Pick<MapInteractiveObject, 'requiredElement' | 'obstacleKind'>
): boolean {
  const req = resolveObstacleRequiredElement(obstacle);
  return partyElements.has(req);
}

export function getMissingElementHintKey(requiredElement: ElementType): string {
  return `field_skill.missing_${requiredElement}`;
}
