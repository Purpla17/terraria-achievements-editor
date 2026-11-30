/**
 * Read and edit operations on a decrypted save. The document shape is
 * { KEY: { Conditions: { NAME: { Completed: bool, Value?: number } } } }.
 * Every edit returns a new document and leaves unrelated data untouched.
 */
import type { BsonNumberType, JsonObject, JsonValue } from './bson.ts';
import { CATALOG, CATALOG_BY_KEY, type AchievementInfo, type Counter } from './catalog.ts';

export type Status = 'completed' | 'in-progress' | 'locked';

export interface ConditionView {
  name: string;
  fields: JsonObject;
}

export interface AchievementView {
  key: string;
  title: string;
  description: string;
  status: Status;
  conditions: ConditionView[];
  conditionsDone: number;
  counter?: Counter;
  /** False when the catalog entry has no data in this file yet (e.g. an older game version). */
  inFile: boolean;
}

const isObject = (value: JsonValue | undefined): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const own = (object: JsonObject, key: string): JsonValue | undefined =>
  Object.hasOwn(object, key) ? object[key] : undefined;

function conditionsOf(entry: JsonValue | undefined): JsonObject | undefined {
  if (!isObject(entry)) return undefined;
  const conditions = own(entry, 'Conditions');
  return isObject(conditions) ? conditions : undefined;
}

/** True when the document has at least one entry shaped like an achievement. */
export function looksLikeAchievements(data: JsonObject): boolean {
  return Object.values(data).some((entry) => conditionsOf(entry) !== undefined);
}

const prettify = (key: string) =>
  key.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

function conditionNames(info: AchievementInfo | undefined, stored: JsonObject | undefined): string[] {
  const names = new Set(info?.conditions ?? []);
  if (stored) for (const name of Object.keys(stored)) names.add(name);
  return [...names];
}

const blankCondition = (info: AchievementInfo | undefined): JsonObject =>
  info?.counter ? { Value: 0, Completed: false } : { Completed: false };

function viewOf(data: JsonObject, key: string): AchievementView {
  const info = CATALOG_BY_KEY.get(key);
  const stored = conditionsOf(own(data, key));
  const conditions = conditionNames(info, stored).map((name) => {
    const fields = stored ? own(stored, name) : undefined;
    return { name, fields: isObject(fields) ? fields : blankCondition(info) };
  });

  const conditionsDone = conditions.filter((c) => c.fields.Completed === true).length;
  const hasProgress =
    conditionsDone > 0 || conditions.some((c) => typeof c.fields.Value === 'number' && c.fields.Value > 0);
  const status: Status =
    conditions.length > 0 && conditionsDone === conditions.length ? 'completed' : hasProgress ? 'in-progress' : 'locked';

  return {
    key,
    title: info?.title ?? prettify(key),
    description: info?.description ?? '',
    status,
    conditions,
    conditionsDone,
    counter: info?.counter,
    inFile: stored !== undefined,
  };
}

/** Catalog achievements in game order, followed by any unknown ones found in the file. */
export function listAchievements(data: JsonObject): AchievementView[] {
  const unknown = Object.keys(data).filter(
    (key) => !CATALOG_BY_KEY.has(key) && conditionsOf(data[key]) !== undefined,
  );
  return [...CATALOG.map((a) => a.key), ...unknown].map((key) => viewOf(data, key));
}

export function countUnlocked(data: JsonObject): { unlocked: number; total: number } {
  const all = listAchievements(data).filter((a) => a.inFile);
  return { unlocked: all.filter((a) => a.status === 'completed').length, total: all.length };
}

function withProperty(object: JsonObject, key: string, value: JsonValue): JsonObject {
  return Object.fromEntries(
    Object.hasOwn(object, key)
      ? Object.entries(object).map(([k, v]) => [k, k === key ? value : v])
      : [...Object.entries(object), [key, value]],
  );
}

type ConditionUpdate = (fields: JsonObject, counter: Counter | undefined) => JsonObject;

/** Applies `update` to the named conditions (all of them when `only` is omitted). */
function updateAchievement(data: JsonObject, key: string, update: ConditionUpdate, only?: string): JsonObject {
  const view = viewOf(data, key);
  const entry = own(data, key);
  const baseEntry: JsonObject = isObject(entry) ? entry : {};
  let conditions: JsonObject = conditionsOf(entry) ?? {};
  let changed = false;

  for (const { name, fields } of view.conditions) {
    // A new entry needs every condition, not just the edited one.
    const targeted = only === undefined || only === name;
    const next = targeted ? update(fields, view.counter) : fields;
    if (next !== fields || !Object.hasOwn(conditions, name)) {
      conditions = withProperty(conditions, name, next);
      changed = true;
    }
  }
  return changed ? withProperty(data, key, withProperty(baseEntry, 'Conditions', conditions)) : data;
}

const completeCondition: ConditionUpdate = (fields, counter) => {
  const raise = typeof fields.Value === 'number' && counter !== undefined && fields.Value < counter.max;
  if (fields.Completed === true && !raise) return fields;
  const next = withProperty(fields, 'Completed', true);
  return raise ? withProperty(next, 'Value', counter.max) : next;
};

/** An achievement counts as unlocked only once every one of its conditions is completed. */
export function setConditionCompleted(data: JsonObject, key: string, name: string, completed: boolean): JsonObject {
  return updateAchievement(
    data,
    key,
    (fields, counter) => {
      if (completed) return completeCondition(fields, counter);
      const next = withProperty(fields, 'Completed', false);
      // A full counter would immediately count as complete again, so clear it.
      const isFull = typeof next.Value === 'number' && counter !== undefined && next.Value >= counter.max;
      return isFull ? withProperty(next, 'Value', 0) : next;
    },
    name,
  );
}

/** Sets any numeric or boolean condition field. A known counter also drives Completed. */
export function setConditionField(
  data: JsonObject,
  key: string,
  name: string,
  field: string,
  value: number | boolean,
): JsonObject {
  if (field === 'Completed') return setConditionCompleted(data, key, name, value === true);
  return updateAchievement(
    data,
    key,
    (fields, counter) => {
      if (field !== 'Value' || !counter || typeof value !== 'number') return withProperty(fields, field, value);
      let clamped = Math.min(Math.max(value, 0), counter.max);
      if (counter.type === 'int32') clamped = Math.trunc(clamped);
      return withProperty(withProperty(fields, 'Value', clamped), 'Completed', clamped >= counter.max);
    },
    name,
  );
}

/** BSON wire type for numbers that were not present in the original file. */
export function catalogNumberType(path: readonly string[]): BsonNumberType | undefined {
  if (path.length !== 4 || path[1] !== 'Conditions' || path[3] !== 'Value') return undefined;
  return CATALOG_BY_KEY.get(path[0])?.counter?.type;
}
