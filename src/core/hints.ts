import type { ChapterGroup } from '../data/levels';

export const INITIAL_HINTS = 2;
export const CHAPTER_CLEAR_REWARD = 2;

export const HINTS_STORAGE_KEY = 'bitwire-hints-progress-v1';

export interface HintProgressState {
  hintsRemaining: number;
  unlockedHints: string[];
  completedLevels: string[];
  rewardedChapters: number[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createDefaultHintProgress(): HintProgressState {
  return {
    hintsRemaining: INITIAL_HINTS,
    unlockedHints: [],
    completedLevels: [],
    rewardedChapters: [],
  };
}

export function isHintUnlocked(state: HintProgressState, levelId: string): boolean {
  return state.unlockedHints.includes(levelId);
}

/**
 * Spends 1 hint to permanently unlock the hint for `levelId`.
 * Idempotent if already unlocked; no-op if `hintsRemaining <= 0`.
 */
export function unlockHintForLevel(
  state: HintProgressState,
  levelId: string
): { nextState: HintProgressState; unlockedNow: boolean } {
  if (state.unlockedHints.includes(levelId)) {
    return { nextState: state, unlockedNow: false };
  }
  if (state.hintsRemaining <= 0) {
    return { nextState: state, unlockedNow: false };
  }
  return {
    nextState: {
      ...state,
      hintsRemaining: state.hintsRemaining - 1,
      unlockedHints: [...state.unlockedHints, levelId],
    },
    unlockedNow: true,
  };
}

/**
 * Records `levelId` as completed and checks whether its chapter has now been
 * fully completed for the first time. If so, awards CHAPTER_CLEAR_REWARD (+2)
 * hints and marks the chapter in `rewardedChapters`.
 */
export function recordLevelCompletion(
  state: HintProgressState,
  levelId: string,
  chapterGroups: readonly ChapterGroup[]
): { nextState: HintProgressState; newlyClearedChapter: number | null } {
  const alreadyCompleted = state.completedLevels.includes(levelId);
  const completedLevels = alreadyCompleted
    ? state.completedLevels
    : [...state.completedLevels, levelId];

  const completedSet = new Set(completedLevels);
  const chapterGroup = chapterGroups.find((group) =>
    group.levels.some((lvl) => lvl.id === levelId)
  );

  if (
    chapterGroup &&
    chapterGroup.levels.length > 0 &&
    !state.rewardedChapters.includes(chapterGroup.chapter) &&
    chapterGroup.levels.every((lvl) => completedSet.has(lvl.id))
  ) {
    return {
      nextState: {
        ...state,
        completedLevels,
        rewardedChapters: [...state.rewardedChapters, chapterGroup.chapter],
        hintsRemaining: state.hintsRemaining + CHAPTER_CLEAR_REWARD,
      },
      newlyClearedChapter: chapterGroup.chapter,
    };
  }

  if (alreadyCompleted) {
    return { nextState: state, newlyClearedChapter: null };
  }

  return {
    nextState: {
      ...state,
      completedLevels,
    },
    newlyClearedChapter: null,
  };
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function loadHintProgress(storage?: StorageLike | null): HintProgressState {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return createDefaultHintProgress();

  try {
    const raw = store.getItem(HINTS_STORAGE_KEY);
    if (!raw) return createDefaultHintProgress();
    const parsed = JSON.parse(raw) as Partial<HintProgressState>;
    const hintsRemaining =
      typeof parsed.hintsRemaining === 'number' &&
      Number.isFinite(parsed.hintsRemaining) &&
      parsed.hintsRemaining >= 0
        ? Math.floor(parsed.hintsRemaining)
        : INITIAL_HINTS;

    return {
      hintsRemaining,
      unlockedHints: sanitizeStringArray(parsed.unlockedHints),
      completedLevels: sanitizeStringArray(parsed.completedLevels),
      rewardedChapters: sanitizeNumberArray(parsed.rewardedChapters),
    };
  } catch {
    return createDefaultHintProgress();
  }
}

export function saveHintProgress(
  state: HintProgressState,
  storage?: StorageLike | null
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return;

  try {
    store.setItem(HINTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage access errors in sandboxed iframes
  }
}
