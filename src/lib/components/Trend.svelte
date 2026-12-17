<script lang="ts">
  import { tooltip } from '#lib/tooltip.js';
  import { compact, dayLabel, money, moneyCompact } from '#lib/format.js';
  import type { DayPoint, Usage } from '#lib/types.js';

  let {
    series,
    keys,
    metric,
    bounds
  }: {
    series: DayPoint[];
    keys: { id: string; label: string; colour: string }[];
    metric: 'tokens' | 'cost';
    bounds: Usage['trendDays'];
  } = $props();

  const amount = (point: DayPoint) => (metric === 'cost' ? (point.cost ?? 0) : point.total);
  const format = (value: number) => (metric === 'cost' ? money(value) : compact(value));

  type Column = { day: string; total: number; parts: Map<string, number> };

  const columns = $derived.by(() => {
    const days = new Map<string, Column>();
    for (const point of series) {
      const entry = days.get(point.day) ?? { day: point.day, total: 0, parts: new Map() };
      entry.total += amount(point);
      entry.parts.set(point.key, (entry.parts.get(point.key) ?? 0) + amount(point));
      days.set(point.day, entry);
    }
    const first = [...days.keys()].sort()[0];
    const from = bounds.from ?? first;
    if (!from) return [];

    // The server supplies local day keys. Iterate those keys in UTC to avoid DST skips.
    const start = Date.parse(from);
    const end = Date.parse(bounds.to);
    const result: Column[] = [];
    for (let at = start; at <= end; at += 86_400_000) {
      const day = new Date(at).toISOString().slice(0, 10);
      result.push(days.get(day) ?? { day, total: 0, parts: new Map() });
    }
    return result;
  });

  const peak = $derived(columns.reduce((max, column) => Math.max(max, column.total), 1));
  const showYear = $derived(
    columns[0]?.day.slice(0, 4) !== columns[columns.length - 1]?.day.slice(0, 4)
  );
  const dateLabel = (day: string) => dayLabel(day) + (showYear ? ` ${day.slice(0, 4)}` : '');

  const caption = (column: Column) => {
    const parts = keys
      .filter((key) => column.parts.get(key.id))
      .map((key) => `${key.label} ${format(column.parts.get(key.id) ?? 0)}`)
      .join(', ');
    return `${dateLabel(column.day)} - ${format(column.total)}${parts ? ` (${parts})` : ''}`;
  };

  const tickLabel = (value: number) => (metric === 'cost' ? moneyCompact(value) : compact(value));

  const ticks = $derived([1, 0.5, 0].map((at) => ({ at, label: tickLabel(peak * at) })));
</script>

<div class="trend">
  <div class="plot">
    {#each ticks as tick (tick.at)}
      <div class="tick" style="bottom: {tick.at * 100}%"><span>{tick.label}</span></div>
    {/each}
    <div class="bars">
      {#each columns as column (column.day)}
        <div class="column" use:tooltip={caption(column)}>
          <div class="stack" style="height: {(column.total / peak) * 100}%">
            {#each keys as key (key.id)}
              {@const part = column.parts.get(key.id) ?? 0}
              {#if part > 0}
                <span style="flex: {part}; background: {key.colour}" aria-hidden="true"></span>
              {/if}
            {/each}
          </div>
        </div>
      {/each}
    </div>
  </div>
  <div class="axis">
    <span>{columns.length ? dateLabel(columns[0].day) : ''}</span>
    <span>{columns.length ? dateLabel(columns[columns.length - 1].day) : ''}</span>
  </div>
</div>

<style>
  .trend {
    --gutter: 48px;

    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .plot {
    position: relative;
    height: 200px;
    padding-left: var(--gutter);
  }

  .tick {
    position: absolute;
    left: var(--gutter);
    right: 0;
    border-top: 1px dashed var(--border);

    span {
      position: absolute;
      right: calc(100% + 8px);
      width: calc(var(--gutter) - 8px);
      text-align: right;
      transform: translateY(-50%);
      font-size: 0.6875rem;
      color: var(--text-faint);
      font-variant-numeric: tabular-nums;
    }
  }

  /* Positioned so the bars paint over the grid lines rather than under them. */
  .bars {
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 100%;
  }

  .column {
    flex: 1;
    min-width: 0;
    justify-content: center;
    height: 100%;
    display: flex;
    align-items: flex-end;
    border-radius: 3px;
    transition: background var(--quick);

    &:hover {
      background: var(--surface-2);
    }
  }

  .stack {
    display: flex;
    flex-direction: column-reverse;
    width: 90%;
    overflow: hidden;
    border-radius: 3px;

    span {
      display: block;
      min-height: 1px;
    }
  }

  .axis {
    display: flex;
    justify-content: space-between;
    padding-left: var(--gutter);
    font-size: 0.6875rem;
    color: var(--text-faint);
  }
</style>
