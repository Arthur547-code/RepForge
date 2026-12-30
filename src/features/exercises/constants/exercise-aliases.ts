// src/features/exercises/constants/exercise-aliases.ts

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const EXERCISE_SEARCH_ALIASES: Record<string, string[]> = {
  "pec deck": ["butterfly", "machine chest fly"],
  "pec dec": ["butterfly", "machine chest fly"],
  "pec dek": ["butterfly", "machine chest fly"],
  "peck deck": ["butterfly", "machine chest fly"],
  "peck dec": ["butterfly", "machine chest fly"],
  "peck dek": ["butterfly", "machine chest fly"],
  butterfly: ["butterfly", "chest fly"],
  "cable crossover": ["cable chest fly", "cable crossover"],
  "cable fly": ["cable chest fly", "cable crossover"],
  "chest dip": ["chest focused dips", "chest dip", "dips chest"],
  "chest dips": ["chest focused dips", "chest dip", "dips chest"],
  "chest focused dip": ["chest focused dips"],
  "chest focused dips": ["chest focused dips"],
  "tricep dip": ["triceps dip", "dips triceps"],
  "tricep dips": ["triceps dip", "dips triceps"],
  "single arm pushdown": ["single arm cable triceps pushdown"],
  "one arm pushdown": ["single arm cable triceps pushdown"],
  "tricep pushdown": ["triceps pushdown", "cable triceps pushdown"],
  "triceps pushdown": ["triceps pushdown", "cable triceps pushdown"],
  "skull crusher": ["lying triceps press", "ez bar skullcrusher"],
  "skull crushers": ["lying triceps press", "ez bar skullcrusher"],
  rdl: ["romanian deadlift"],
  sldl: ["stiff legged deadlift"],
  ohp: ["overhead press", "standing military press", "shoulder press"],
  "military press": ["standing military press", "overhead press"],
  "arnold press": ["arnold dumbbell press"],
  "lat pulldown": ["wide grip lat pulldown", "lat pulldown"],
  "landmine row": ["landmine one arm lat row", "landmine row v handle", "t bar row"],
  "landmine v handle": ["landmine row v handle"],
  "v handle landmine": ["landmine row v handle"],
  "v bar landmine": ["landmine row v handle"],
  "landmine lat": ["landmine one arm lat row"],
  "landmine lats": ["landmine one arm lat row"],
  "t bar row": ["t bar row", "lying t bar row"],
  "face pull": ["face pull"],
  "face pulls": ["face pull"],
  "bulgarian split squat": ["single leg split squat", "split squat"],
  "split squat": ["split squat"],
  "hip thrust": ["barbell hip thrust", "glute bridge"],
  "calf raise": ["standing calf raises", "seated calf raise"],
  "preacher curl": ["preacher curl", "ez bar preacher curl"],
  "hammer curl": ["hammer curls", "dumbbell hammer curl"],
  "bicep curl": ["barbell curl", "dumbbell bicep curl"],
  "biceps curl": ["barbell curl", "dumbbell bicep curl"],
  "lateral raise": ["side lateral raise"],
  "side raise": ["side lateral raise"],
  "rear delt fly": ["bent over dumbbell rear delt raise", "reverse fly"],
  "reverse fly": ["reverse machine flyes", "rear delt"],
  pushup: ["pushups", "push up"],
  "push up": ["pushups", "push up"],
  pullup: ["pullups", "pull up"],
  "pull up": ["pullups", "pull up"],
  chinup: ["chin up", "chinups"],
  "chin up": ["chin up", "chinups"],
  "leg press": ["leg press"],
  "leg curl": ["lying leg curls", "seated leg curl"],
  "leg extension": ["leg extensions"],
  "romanian deadlift": ["romanian deadlift"],
};

export function expandSearchQueries(rawSearch: string): string[][] {
  const normalized = normalizeSearchText(rawSearch);
  if (!normalized) return [];

  const tokenGroups: string[][] = [];
  const seenKeys = new Set<string>();

  const addGroup = (phrase: string) => {
    const tokens = normalizeSearchText(phrase)
      .split(" ")
      .filter((token) => token.length > 0);
    if (tokens.length === 0) return;
    const key = tokens.join(" ");
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      tokenGroups.push(tokens);
    }
  };

  addGroup(normalized);

  for (const [aliasKey, targets] of Object.entries(EXERCISE_SEARCH_ALIASES)) {
    if (normalized === aliasKey || normalized.includes(aliasKey)) {
      for (const target of targets) {
        addGroup(target);
      }
    }
  }

  return tokenGroups;
}
