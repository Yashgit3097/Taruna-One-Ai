import { BadRequestError } from '../../../common/errors/AppError.js';

export const ANALYTICS_PERIODS = Object.freeze([
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'this_month',
  'previous_month',
  'this_quarter',
  'this_year',
  'custom',
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getTzDateParts(date = new Date(), timezone = 'Asia/Kolkata') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    return {
      year: Number(parts.find((p) => p.type === 'year')?.value),
      month: Number(parts.find((p) => p.type === 'month')?.value),
      day: Number(parts.find((p) => p.type === 'day')?.value),
    };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }
}

export function dateKeyInTz(date, timezone = 'Asia/Kolkata') {
  if (!date) return null;
  const p = getTzDateParts(new Date(date), timezone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function startOfDayUtc(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

function endOfDayUtc(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
}

export function resolveReportingPeriod({
  period = 'last_30_days',
  startDate = null,
  endDate = null,
  timezone = 'Asia/Kolkata',
  now = new Date(),
}) {
  const tz = timezone || 'Asia/Kolkata';
  const today = getTzDateParts(now, tz);
  let start;
  let end;
  let label = period;

  if (period === 'custom') {
    if (!startDate || !endDate) {
      throw new BadRequestError('Custom period requires startDate and endDate');
    }
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
      throw new BadRequestError('Invalid custom date range');
    }
    start = startOfDayUtc(s.getUTCFullYear(), s.getUTCMonth() + 1, s.getUTCDate());
    end = endOfDayUtc(e.getUTCFullYear(), e.getUTCMonth() + 1, e.getUTCDate());
    label = `${dateKeyInTz(start, 'UTC')} to ${dateKeyInTz(end, 'UTC')}`;
  } else if (period === 'today') {
    start = startOfDayUtc(today.year, today.month, today.day);
    end = endOfDayUtc(today.year, today.month, today.day);
    label = 'Today';
  } else if (period === 'yesterday') {
    const yDate = new Date(startOfDayUtc(today.year, today.month, today.day).getTime() - MS_PER_DAY);
    const yp = getTzDateParts(yDate, 'UTC');
    start = startOfDayUtc(yp.year, yp.month, yp.day);
    end = endOfDayUtc(yp.year, yp.month, yp.day);
    label = 'Yesterday';
  } else if (period === 'last_7_days' || period === 'last_30_days' || period === 'last_90_days') {
    const days = period === 'last_7_days' ? 7 : period === 'last_30_days' ? 30 : 90;
    end = endOfDayUtc(today.year, today.month, today.day);
    start = new Date(startOfDayUtc(today.year, today.month, today.day).getTime() - (days - 1) * MS_PER_DAY);
    label = `Last ${days} days`;
  } else if (period === 'this_month') {
    start = startOfDayUtc(today.year, today.month, 1);
    end = endOfDayUtc(today.year, today.month, today.day);
    label = 'This month';
  } else if (period === 'previous_month') {
    const prevMonthEnd = new Date(startOfDayUtc(today.year, today.month, 1).getTime() - 1);
    const pm = getTzDateParts(prevMonthEnd, 'UTC');
    start = startOfDayUtc(pm.year, pm.month, 1);
    end = endOfDayUtc(pm.year, pm.month, pm.day);
    label = 'Previous month';
  } else if (period === 'this_quarter') {
    const qStartMonth = Math.floor((today.month - 1) / 3) * 3 + 1;
    start = startOfDayUtc(today.year, qStartMonth, 1);
    end = endOfDayUtc(today.year, today.month, today.day);
    label = 'This quarter';
  } else if (period === 'this_year') {
    start = startOfDayUtc(today.year, 1, 1);
    end = endOfDayUtc(today.year, today.month, today.day);
    label = 'This year';
  } else {
    throw new BadRequestError(`Unsupported reporting period: ${period}`);
  }

  const durationMs = Math.max(MS_PER_DAY, end.getTime() - start.getTime() + 1);
  const previousEnd = new Date(start.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - durationMs + 1);

  return {
    period,
    label,
    timezone: tz,
    start,
    end,
    previousStart,
    previousEnd,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    previousStartIso: previousStart.toISOString(),
    previousEndIso: previousEnd.toISOString(),
  };
}

export function computeDelta(current, previous) {
  const cur = Number(current || 0);
  const prev = Number(previous || 0);
  const delta = cur - prev;
  if (prev === 0) {
    return {
      current: cur,
      previous: prev,
      delta,
      percentChange: null,
      comparisonAvailable: false,
      note: cur === 0 ? 'No data in either period' : 'Previous period had 0 records; percentage change unavailable',
    };
  }
  return {
    current: cur,
    previous: prev,
    delta,
    percentChange: Number(((delta / prev) * 100).toFixed(1)),
    comparisonAvailable: true,
    note: null,
  };
}
