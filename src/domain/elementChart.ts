import type { ElementType } from './types';

/**
 * 6-Element effectiveness matrix matching GDD §3.
 * Multipliers: 1.5 (super effective), 0.67 (resisted), 1.25 (Aether vs Aether), 1.0 (neutral).
 */
const EFFECTIVENESS: Record<ElementType, Partial<Record<ElementType, number>>> = {
  fire: {
    grass: 1.5,
    water: 0.67,
    earth: 0.67
  },
  water: {
    fire: 1.5,
    earth: 1.5,
    grass: 0.67,
    electric: 0.67
  },
  grass: {
    water: 1.5,
    earth: 1.5,
    fire: 0.67
  },
  electric: {
    water: 1.5,
    earth: 0.67
  },
  earth: {
    fire: 1.5,
    electric: 1.5,
    water: 0.67,
    grass: 0.67
  },
  aether: {
    aether: 1.25
  }
};

export function getTypeMultiplier(
  attackElement: ElementType,
  defenderElements: readonly ElementType[]
): number {
  const chart = EFFECTIVENESS[attackElement];
  let mult = 1.0;
  for (const defEl of defenderElements) {
    mult *= chart?.[defEl] ?? 1.0;
  }
  return mult;
}
