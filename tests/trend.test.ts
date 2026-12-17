import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Trend from '../src/lib/components/Trend.svelte';
import { resolveRange } from '../src/lib/range';
import { localDay } from '../src/lib/server/scan';
import type { DayPoint } from '../src/lib/types';

const keys = [{ id: 'one', label: 'One', colour: '#123456' }];
const point = (day: string, total: number, cost = total / 10): DayPoint => ({
  day,
  key: 'one',
  total,
  cost
});

function chart(range: string, now: Date, series: DayPoint[], metric: 'tokens' | 'cost' = 'tokens') {
  const { from, to } = resolveRange(range, now.getTime());
  const bounds = {
    from: range === 'all' ? null : localDay(new Date(from)),
    to: localDay(new Date(to))
  };
  const props = { bounds, series, keys, metric };
  return render(Trend, { props }).body;
}

const count = (body: string, className: string) =>
  [...body.matchAll(new RegExp(`class="${className} `, 'g'))].length;

describe('Day by day chart', () => {
  it('keeps all 30 days, including leading, internal, and trailing quiet days', () => {
    const body = chart('30d', new Date(2026, 11, 17, 12), [
      point('2026-12-01', 100),
      point('2026-12-14', 50)
    ]);
    expect(count(body, 'column')).toBe(30);
    expect(body.match(/background: #123456/g)).toHaveLength(2);
  });

  it('starts All time at the first observed day and spans month boundaries', () => {
    const body = chart(
      'all',
      new Date(2026, 2, 2, 12),
      [point('2026-03-01', 20, 2), point('2026-02-26', 5, 1)],
      'cost'
    );
    expect(count(body, 'column')).toBe(5);
    expect(body.match(/background: #123456/g)).toHaveLength(2);
  });

  it('shows no All time columns if there are no records', () => {
    expect(count(chart('all', new Date(2026, 2, 2, 12), []), 'column')).toBe(0);
  });

  it('uses calendar days across a daylight-saving clock change', () => {
    const body = chart('7d', new Date(2026, 2, 11, 12), [point('2026-03-08', 10)]);
    expect(count(body, 'column')).toBe(7);
    expect(body.match(/background: #123456/g)).toHaveLength(1);
  });
});
