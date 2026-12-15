import questsData from '../data/quests.config.json';
import type { QuestConfig, QuestsConfigFile, QuestStepConfig } from './types';

export interface ActiveQuestSnapshot {
  quest: QuestConfig;
  step: QuestStepConfig;
}

export function loadQuestsCatalog(): QuestsConfigFile {
  return structuredClone(questsData) as QuestsConfigFile;
}

export class QuestTracker {
  readonly catalog: QuestsConfigFile;

  constructor(catalog: QuestsConfigFile = loadQuestsCatalog()) {
    this.catalog = catalog;
  }

  getActiveObjective(flags: ReadonlySet<string>): ActiveQuestSnapshot | null {
    for (const quest of this.catalog.quests) {
      if (quest.type !== 'main') continue;
      for (const step of quest.steps) {
        if (!flags.has(step.doneWhenFlag)) {
          return { quest, step };
        }
      }
    }
    return null;
  }

  getActiveAndCompletedIds(flags: ReadonlySet<string>): {
    activeQuestIds: string[];
    completedQuestIds: string[];
  } {
    const activeQuestIds: string[] = [];
    const completedQuestIds: string[] = [];

    let activeMainPicked = false;
    for (const quest of this.catalog.quests) {
      const done = quest.steps.every((s) => flags.has(s.doneWhenFlag));
      if (done) {
        completedQuestIds.push(quest.id);
      } else if (quest.type === 'main' && !activeMainPicked) {
        activeQuestIds.push(quest.id);
        activeMainPicked = true;
      }
    }

    return { activeQuestIds, completedQuestIds };
  }
}
