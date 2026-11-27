import { useQueries } from '@tanstack/react-query';
import { addDays, type PaymentMethodKey, type TodayTotals } from '@jansetu/api';
import { formatDateWith, formatPaise, formatPaiseWhole } from '@jansetu/i18n';
import { chartColor, ChartSkeleton, ColumnChart, SegmentedBar, Swatch } from '@jansetu/ui';
import { t } from '../../i18n/home/index.ts';
import type { FrontDesk } from './desk.tsx';
import { Failed, todayKey } from './home.tsx';

/**
 * WQ61: the front desks' charts (SIMPLE_DESIGN_PLAN "colourful, charts"): the day's money split by how it was paid, and
 * the last seven days on Today. Every figure stays as text beside or under its chart.
 */

/**
 * Each payment method's fixed chart slot (colour follows the method, never its rank): cash, UPI, card, bank, wallet,
 * online in this order pass the dataviz checks as neighbours (the validator, light surface); "other" is the neutral slate.
 */
export const METHOD_SLOT: Readonly<Record<PaymentMethodKey, number>> = { cash: 1, upi: 2, card: 3, bank: 7, wallet: 5, online: 6, other: 8 };
export const methodColor = (k: PaymentMethodKey) => chartColor(METHOD_SLOT[k]);

/** The day's money by method as a thin segmented bar (two methods or more: one method is its figure alone). */
export function MoneySplit({ parts }: { parts: readonly { key: PaymentMethodKey; minor: number }[] }) {
  if (parts.length < 2) return null;
  return (
    <SegmentedBar label={t('money.split')}
      parts={parts.map((p) => ({ id: p.key, label: t(`method.${p.key}`), value: p.minor, color: methodColor(p.key), shown: formatPaise(p.minor) }))} />
  );
}

const DAYS = 7;
const TICK: Intl.DateTimeFormatOptions = { weekday: 'short', timeZone: 'UTC' };
const NAME: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
const at = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * The seven days ending `date`: each day's own register read (the server has no range read), only its totals (one row a
 * page), cached for a minute (the day shown is always read again). A desk's money collected; a doctor's earnings.
 */
export function WeekChart({ desk, date }: { desk: FrontDesk; date: string }) {
  const days = Array.from({ length: DAYS }, (_, i) => addDays(date, i - (DAYS - 1)));
  const qs = useQueries({
    queries: days.map((d) => ({
      queryKey: [...todayKey(desk, d), 'week'], queryFn: () => desk.today.today({ date: d, limit: 1 }),
      staleTime: d === date ? 0 : 60_000,
    })),
  });
  const failed = qs.find((q) => q.isError);
  if (failed) return <Failed error={failed.error} onRetry={() => qs.forEach((q) => { if (q.isError) void q.refetch(); })} />;
  if (qs.some((q) => !q.data)) return <ChartSkeleton label={t('week.loading')} />;
  const earned = desk.kind === 'doctor';
  const amount = (x: TodayTotals) => (earned ? x.earnedMinor ?? 0 : x.collectedMinor);
  return (
    <ColumnChart title={earned ? t('week.earnedTitle') : t('week.title')} current={date} tableLabel={t('week.table')}
      headers={{ name: t('week.day'), value: earned ? t('week.earned') : t('week.collected'), detail: t('week.entries') }}
      columns={days.map((d, i) => {
        const x = qs[i]!.data!.totals;
        return { id: d, tick: formatDateWith(at(d), TICK), name: formatDateWith(at(d), NAME), value: Math.max(0, amount(x)), shown: formatPaise(amount(x)),
          cap: formatPaiseWhole(amount(x)), detail: t('week.count', { count: x.count }) };
      })} />
  );
}

/** The swatch beside a method's figure (the legend of the bar above). */
export const MethodKey = ({ k }: { k: PaymentMethodKey }) => <Swatch color={methodColor(k)} />;
