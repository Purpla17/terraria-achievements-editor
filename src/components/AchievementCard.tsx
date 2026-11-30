import { memo, useEffect, useState } from 'react';
import type { AchievementView, ConditionView, Status } from '../lib/achievements.ts';
import { pathKey, type BsonNumberType } from '../lib/bson.ts';
import type { Counter } from '../lib/catalog.ts';
import { conditionLabel } from '../lib/condition-labels.ts';

export const STATUS_LABELS: Record<Status, string> = {
  completed: 'Unlocked',
  'in-progress': 'In Progress',
  locked: 'Locked',
};

const BADGE_STYLES: Record<Status, string> = {
  completed: 'border-grass/60 bg-grass/15 text-grass',
  'in-progress': 'border-gold/60 bg-gold/15 text-gold',
  locked: 'border-edge bg-night text-muted',
};

export interface CardActions {
  setField: (key: string, condition: string, field: string, value: number | boolean) => void;
}

function NumberField({
  label,
  value,
  integer,
  onCommit,
}: {
  label: string;
  value: number;
  integer: boolean;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  function commit() {
    let next = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(next)) {
      setDraft(String(value));
      return;
    }
    if (integer) next = Math.min(Math.max(Math.trunc(next), -0x80000000), 0x7fffffff);
    setDraft(String(next));
    if (next !== value) onCommit(next);
  }

  return (
    <input
      type="number"
      aria-label={label}
      value={draft}
      min={0}
      step={integer ? 1 : 'any'}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      className="w-32 rounded border-2 border-edge bg-night px-2 py-1 text-right font-mono text-sm"
    />
  );
}

function ConditionRow({
  achievementKey,
  condition,
  counter,
  numberTypes,
  actions,
}: {
  achievementKey: string;
  condition: ConditionView;
  counter?: Counter;
  numberTypes: Map<string, BsonNumberType>;
  actions: CardActions;
}) {
  const { name, fields } = condition;
  const label = conditionLabel(achievementKey, name);
  const extras = Object.entries(fields).filter(([field]) => field !== 'Completed');

  return (
    <li className="space-y-1">
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={fields.Completed === true}
          onChange={(e) => actions.setField(achievementKey, name, 'Completed', e.target.checked)}
          className="mt-1 accent-grass"
        />
        <span className="min-w-0">
          <span className="break-words">{label}</span>
          {label !== name && <span className="block font-mono text-xs break-all text-muted">{name}</span>}
        </span>
      </label>
      {extras.map(([field, value]) => {
        const fieldLabel = `${achievementKey} ${name} ${field}`;
        const wireType =
          numberTypes.get(pathKey([achievementKey, 'Conditions', name, field])) ??
          (field === 'Value' ? counter?.type : undefined);
        const isCounter = field === 'Value' && counter !== undefined;
        return (
          <div key={field} className="ml-6 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="font-mono">{field}</span>
            {typeof value === 'number' ? (
              <NumberField
                label={fieldLabel}
                value={value}
                integer={wireType !== undefined && wireType !== 'double'}
                onCommit={(next) => actions.setField(achievementKey, name, field, next)}
              />
            ) : typeof value === 'boolean' ? (
              <input
                type="checkbox"
                aria-label={fieldLabel}
                checked={value}
                onChange={(e) => actions.setField(achievementKey, name, field, e.target.checked)}
                className="accent-grass"
              />
            ) : (
              <code className="font-mono break-all">{JSON.stringify(value)}</code>
            )}
            {isCounter && (
              <span>
                / {counter.max.toLocaleString()} {counter.unit}
              </span>
            )}
          </div>
        );
      })}
    </li>
  );
}

const imageUrl = (name: string) => `${import.meta.env.BASE_URL}achievements/${name}`;
const PLACEHOLDER_IMAGE = imageUrl('placeholder.svg');

/** public/achievements/<KEY>.png, or the placeholder when there is no such file. */
function AchievementImage({ achievementKey }: { achievementKey: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <img
      src={missing ? PLACEHOLDER_IMAGE : imageUrl(`${encodeURIComponent(achievementKey)}.png`)}
      onError={() => setMissing(true)}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      className="h-16 w-16 shrink-0 [image-rendering:pixelated]"
    />
  );
}

export const AchievementCard = memo(function AchievementCard({
  achievement,
  numberTypes,
  actions,
}: {
  achievement: AchievementView;
  numberTypes: Map<string, BsonNumberType>;
  actions: CardActions;
}) {
  const { key, title, description, status, conditions, conditionsDone, counter, inFile } = achievement;
  const completed = status === 'completed';

  return (
    <li
      data-achievement={key}
      className={`flex flex-col gap-3 rounded-lg border-2 bg-panel p-3 ${completed ? 'border-grass/50' : 'border-edge'}`}
    >
      <div className="flex items-start gap-3">
        <AchievementImage achievementKey={key} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-bold break-words">{title}</h3>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${BADGE_STYLES[status]}`}>
              {STATUS_LABELS[status]}
            </span>
          </div>
          <p className="font-mono text-xs break-all text-sky">{key}</p>
        </div>
      </div>
      {description && <p className="text-sm text-muted">{description}</p>}
      {!inFile && <p className="text-xs text-gold">Not in this file yet — it is added only if you edit it.</p>}

      <div className="border-t border-edge pt-2">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h4 className="text-sm font-bold">Conditions:</h4>
          {conditions.length > 1 && (
            <span className="font-mono text-xs text-muted">
              {conditionsDone} / {conditions.length} checked
            </span>
          )}
        </div>
        {/* Long lists (Gelatin World Tour has 24) scroll inside the card. */}
        <ul className="max-h-72 space-y-2 overflow-y-auto p-1">
          {conditions.map((condition) => (
            <ConditionRow
              key={condition.name}
              achievementKey={key}
              condition={condition}
              counter={counter}
              numberTypes={numberTypes}
              actions={actions}
            />
          ))}
        </ul>
      </div>
    </li>
  );
});
