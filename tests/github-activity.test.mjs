import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGitHubActivity, prepareGitHubActivity, contributionCountBucket, summarizeContributionCounts } from '../src/lib/github-activity.mjs';

const days = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(Date.UTC(2025, 10, 24 + i)).toISOString().slice(0, 10);
  return { date, contributionCount: i % 5, contributionLevel: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'][i % 5] };
});
const weeks = Array.from({ length: 53 }, (_, i) => ({ contributionDays: days.slice(i * 7, (i + 1) * 7) })).filter((week) => week.contributionDays.length);
const payload = { data: { user: { contributionsCollection: { contributionCalendar: { totalContributions: 730, weeks } } } } };

test('snapshot normalization maps real GitHub levels and preserves dates', () => {
  const output = normalizeGitHubActivity(payload, 'ruishinor', '2026-11-23');
  assert.equal(output.weeks.length, 53);
  assert.equal(output.weeks[0].days[0].level, 0);
  assert.equal(output.weeks[0].days[4].level, 4);
  assert.equal(output.weeks.at(-1).days.at(-1).date, '2026-11-23');
  assert.equal(prepareGitHubActivity(output).weeks[0].days[0].weekday, 1);
  assert.ok(prepareGitHubActivity(output).months.length >= 12);
});

test('an empty seed represents unavailable data, not zero contributions', () => {
  assert.equal(prepareGitHubActivity({ totalContributions: null, weeks: [] }), null);
});

test('invalid count or duplicate day aborts instead of overwriting good data', () => {
  const withBadCount = structuredClone(payload);
  withBadCount.data.user.contributionsCollection.contributionCalendar.weeks[0].contributionDays[0].contributionCount = -1;
  assert.throws(() => normalizeGitHubActivity(withBadCount, 'ruishinor', '2026-11-23'), /Invalid/);
  const withDuplicate = structuredClone(payload);
  withDuplicate.data.user.contributionsCollection.contributionCalendar.weeks[0].contributionDays[1].date = days[0].date;
  assert.throws(() => normalizeGitHubActivity(withDuplicate, 'ruishinor', '2026-11-23'), /duplicate/);
});

test('GraphQL API errors fail without writing an empty snapshot', () => {
  assert.throws(() => normalizeGitHubActivity({ errors: [{ message: 'Forbidden' }] }, 'ruishinor', '2026-11-23'), /GraphQL/);
});

// COUNT_SCALE_2026_V1: boundaries must use actual counts, not GitHub quartile labels.
test('compact heatmap bands preserve real daily count differences', () => {
  const counts = [0, 1, 4, 5, 14, 15, 39, 40, 85, 99, 100, 131, 375];
  assert.deepEqual(counts.map(contributionCountBucket), [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5]);
  for (const invalid of [-1, 1.5, Number.NaN, Infinity, '20']) {
    assert.throws(() => contributionCountBucket(invalid), /Invalid contribution count/);
  }
});

test('derived active days and latest-month share update with the snapshot', () => {
  const activity = prepareGitHubActivity(normalizeGitHubActivity(payload, 'ruishinor', '2026-11-23'));
  const allDays = activity.weeks.flatMap((week) => week.days);
  const metrics = summarizeContributionCounts(activity);
  assert.equal(metrics.activeDays, allDays.filter((day) => day.count > 0).length);
  assert.equal(metrics.recentMonth, '2026-11');
  assert.equal(metrics.recentMonthContributions,
    allDays.filter((day) => day.date.startsWith('2026-11')).reduce((sum, day) => sum + day.count, 0));
  assert.equal(metrics.recentMonthPercentage,
    metrics.recentMonthContributions / activity.totalContributions * 100);
  assert.equal(summarizeContributionCounts(null), null);
  assert.equal(summarizeContributionCounts({ weeks: [] }), null);
});
