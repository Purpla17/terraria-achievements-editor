import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  catalogNumberType,
  countUnlocked,
  listAchievements,
  setConditionCompleted,
  setConditionField,
} from '../src/lib/achievements.ts';
import { decodeBson, encodeBson, pathKey } from '../src/lib/bson.ts';
import { CATALOG } from '../src/lib/catalog.ts';
import { conditionLabel } from '../src/lib/condition-labels.ts';
import { parsePayload, serializePayload } from '../src/lib/payload.ts';
import wikiData from '../src/lib/wiki-data.json' with { type: 'json' };
import { testDocument, testPlaintext } from './fixtures.ts';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

describe('BSON codec', () => {
  it('decodes a hand-built document', () => {
    // {"a": {"b": true}}
    const bytes = new Uint8Array(Buffer.from('1100000003610009000000086200010000', 'hex'));
    expect(decodeBson(bytes).value).toEqual({ a: { b: true } });
    expect(hex(encodeBson({ a: { b: true } }))).toBe(hex(bytes));
  });

  it('keeps int32 and double apart so an unedited save is byte-identical', () => {
    const plain = testPlaintext('bson');
    const payload = parsePayload(plain);
    expect(payload.numberTypes.get(pathKey(['TEST_INT', 'Conditions', 'COUNT', 'Value']))).toBe('int32');
    expect(payload.numberTypes.get(pathKey(['TEST_FLOAT', 'Conditions', 'AMOUNT', 'Value']))).toBe('double');
    expect(hex(serializePayload(payload))).toBe(hex(plain));
  });

  it('keeps a double a double after editing it to a whole number', () => {
    const payload = parsePayload(testPlaintext('bson'));
    const edited = setConditionField(payload.data, 'TEST_FLOAT', 'AMOUNT', 'Value', 42);
    const reparsed = parsePayload(serializePayload(payload, edited));
    expect(reparsed.numberTypes.get(pathKey(['TEST_FLOAT', 'Conditions', 'AMOUNT', 'Value']))).toBe('double');
    expect(reparsed.data).toEqual(edited);
  });

  it('rejects malformed documents', () => {
    const plain = testPlaintext('bson');
    expect(() => decodeBson(plain.slice(0, -1))).toThrow(/Invalid BSON/);
    const badType = plain.slice();
    badType[4] = 0x7f;
    expect(() => decodeBson(badType)).toThrow(/Invalid BSON/);
  });
});

describe('editing', () => {
  const statuses = (data = testDocument()) =>
    Object.fromEntries(listAchievements(data).filter((a) => a.inFile).map((a) => [a.key, a.status]));

  it('derives statuses and counts from the file alone', () => {
    expect(statuses()).toEqual({
      TEST_DONE: 'completed',
      TEST_PARTIAL: 'in-progress',
      TEST_INT: 'in-progress',
      TEST_FLOAT: 'locked',
    });
    expect(countUnlocked(testDocument())).toEqual({ unlocked: 1, total: 4 });
  });

  it('unlocks an achievement only once every condition is checked', () => {
    const key = 'BUCKETS_OF_BOLTS';
    const [first, second, third] = CATALOG.find((a) => a.key === key)!.conditions;
    const statusOf = (data: ReturnType<typeof testDocument>) =>
      listAchievements(data).find((a) => a.key === key)!.status;

    const original = testDocument();
    expect(statusOf(original)).toBe('locked');
    const one = setConditionCompleted(original, key, first, true);
    const two = setConditionCompleted(one, key, second, true);
    expect([statusOf(one), statusOf(two)]).toEqual(['in-progress', 'in-progress']);
    const all = setConditionCompleted(two, key, third, true);
    expect(statusOf(all)).toBe('completed');
    expect(statusOf(setConditionCompleted(all, key, second, false))).toBe('in-progress');
    expect(original).toEqual(testDocument());
  });

  it('edits only the target, adding no other catalog entries to the file', () => {
    const edited = setConditionCompleted(testDocument(), 'TEST_INT', 'COUNT', true);
    expect(Object.keys(edited)).toEqual(Object.keys(testDocument()));
  });

  it('keeps key order, so checking and unchecking gives identical bytes', () => {
    const payload = parsePayload(testPlaintext('bson'));
    const on = setConditionCompleted(payload.data, 'TEST_FLOAT', 'AMOUNT', true);
    const off = setConditionCompleted(on, 'TEST_FLOAT', 'AMOUNT', false);
    expect(hex(serializePayload(payload, off))).toBe(hex(serializePayload(payload)));
  });

  it('preserves fields it does not know about', () => {
    const data = { X: { Extra: 'keep', Conditions: { C: { Completed: false, Note: 'keep' } } }, Version: 2 };
    expect(setConditionCompleted(data, 'X', 'C', true)).toEqual({
      X: { Extra: 'keep', Conditions: { C: { Completed: true, Note: 'keep' } } },
      Version: 2,
    });
  });

  const counted = CATALOG.find((a) => a.counter);

  it.runIf(counted)('clamps a catalogued counter and drives completion from it', () => {
    const { key, conditions, counter } = counted!;
    const condition = conditions[0];
    const data = { [key]: { Conditions: { [condition]: { Value: 0, Completed: false } } } };
    const stored = (doc: typeof data) => doc[key].Conditions[condition];

    const full = setConditionField(data, key, condition, 'Value', counter!.max + 999) as typeof data;
    expect(stored(full)).toEqual({ Value: counter!.max, Completed: true });
    const partial = setConditionField(full, key, condition, 'Value', 1) as typeof data;
    expect(stored(partial)).toEqual({ Value: 1, Completed: false });
    const ticked = setConditionCompleted(data, key, condition, true) as typeof data;
    expect(stored(ticked)).toEqual({ Value: counter!.max, Completed: true });
    expect(stored(setConditionCompleted(ticked, key, condition, false) as typeof data)).toEqual({
      Value: 0,
      Completed: false,
    });
    expect(catalogNumberType([key, 'Conditions', condition, 'Value'])).toBe(counter!.type);
  });
});

describe('achievement catalog', () => {
  it('has all 137 achievements, matching the imported wiki data one to one', () => {
    const keys = CATALOG.map((a) => a.key);
    expect(keys).toHaveLength(137);
    expect(new Set(keys).size).toBe(137);
    expect(wikiData.map((entry) => entry.key).sort()).toEqual([...keys].sort());
    expect(new Set(CATALOG.map((a) => a.title)).size).toBe(137);
  });

  it('matches the wiki count for each game version', () => {
    const counts: Record<string, number> = {};
    for (const { version } of CATALOG) counts[version] = (counts[version] ?? 0) + 1;
    expect(counts).toEqual({ '1.3.0.1': 88, '1.4.0.1': 1, '1.4.1': 15, '1.4.4': 11, '1.4.5.0': 22 });
  });

  it.each(CATALOG.map((a) => [a.key, a] as const))('%s is complete', (key, achievement) => {
    expect(achievement.title).not.toBe('');
    expect(achievement.description).not.toBe('');
    const icon = readFileSync(new URL(`../public/achievements/${key}.png`, import.meta.url));
    expect(icon.subarray(1, 4).toString()).toBe('PNG');
    for (const condition of achievement.conditions) {
      expect(conditionLabel(key, condition), condition).not.toBe(condition);
    }
    if (achievement.counter) expect(achievement.conditions).toHaveLength(1);
  });

  it('has the eight counters', () => {
    expect(CATALOG.filter((a) => a.counter).map((a) => [a.key, a.counter!.max])).toEqual([
      ['BULLDOZER', 10_000],
      ['FREQUENT_FLYER', 10_000],
      ['MARATHON_MEDALIST', 1_106_688],
      ['GOOD_LITTLE_SLAVE', 10],
      ['TROUT_MONKEY', 25],
      ['FAST_AND_FISHIOUS', 50],
      ['SUPREME_HELPER_MINION', 200],
      ['CONSERVATIONIST', 100],
    ]);
  });

  it('lists the whole catalog first, then unknown achievements from the file', () => {
    const views = listAchievements(testDocument());
    expect(views).toHaveLength(CATALOG.length + 4);
    expect(views.slice(0, CATALOG.length).every((v) => !v.inFile)).toBe(true);
    expect(views.at(-1)).toMatchObject({ key: 'TEST_FLOAT', title: 'Test Float', inFile: true });
  });

  it('falls back to the raw key for unknown conditions', () => {
    for (const name of ['SOMETHING_NEW', 'NPC_KILLED_9999', 'ITEM_PICKUP_9999', 'constructor']) {
      expect(conditionLabel('TIMBER', name)).toBe(name);
    }
  });
});
