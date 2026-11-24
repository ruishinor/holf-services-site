const LEVELS = new Map([
  ['NONE', 0],
  ['FIRST_QUARTILE', 1],
  ['SECOND_QUARTILE', 2],
  ['THIRD_QUARTILE', 3],
  ['FOURTH_QUARTILE', 4]
]);

// COUNT_SCALE_2026_V1: fixed, interpretable daily-count bands for the compact chart.
// These are independent of GitHub's account-relative contributionLevel quartiles.
export function contributionCountBucket(count) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid contribution count.');
  if (count >= 100) return 5;
  if (count >= 40) return 4;
  if (count >= 15) return 3;
  if (count >= 5) return 2;
  return count > 0 ? 1 : 0;
}

/** Metrics strictly derived from the same calendar that renders the heatmap. */
export function summarizeContributionCounts(activity) {
  if (!activity?.weeks?.length) return null;
  const days = activity.weeks.flatMap((week) => week.days);
  if (!days.length) return null;
  const recentMonth = days.at(-1).date.slice(0, 7);
  const activeDays = days.filter((day) => day.count > 0).length;
  const recentMonthContributions = days
    .filter((day) => day.date.startsWith(recentMonth))
    .reduce((sum, day) => sum + day.count, 0);
  const recentMonthPercentage = activity.totalContributions > 0
    ? (recentMonthContributions / activity.totalContributions) * 100
    : 0;
  return { activeDays, recentMonth, recentMonthContributions, recentMonthPercentage };
}

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** Convert GitHub's contributionCalendar response into a small, validated, static snapshot. */
export function normalizeGitHubActivity(payload, username, updatedAt) {
  const calendar = payload?.data?.user?.contributionsCollection?.contributionCalendar;
  if (payload?.errors?.length) throw new Error('GitHub GraphQL returned errors.');
  if (!calendar || !Number.isSafeInteger(calendar.totalContributions) || calendar.totalContributions < 0) {
    throw new Error('Missing or invalid GitHub contribution calendar.');
  }
  if (!Array.isArray(calendar.weeks) || calendar.weeks.length < 50 || calendar.weeks.length > 54) {
    throw new Error('GitHub contribution calendar must contain 50–54 weeks.');
  }
  if (!isDate(updatedAt) || !/^[a-zA-Z0-9-]{1,39}$/.test(username)) {
    throw new Error('Invalid snapshot identity or update date.');
  }

  const seen = new Set();
  const weeks = calendar.weeks.map((week) => {
    if (!Array.isArray(week.contributionDays) || week.contributionDays.length < 1 || week.contributionDays.length > 7) {
      throw new Error('Invalid contribution week.');
    }
    return {
      days: week.contributionDays.map((day) => {
        const level = LEVELS.get(day.contributionLevel);
        if (!isDate(day.date) || seen.has(day.date) || !Number.isSafeInteger(day.contributionCount) || day.contributionCount < 0 || level === undefined) {
          throw new Error('Invalid or duplicate contribution day.');
        }
        seen.add(day.date);
        return { date: day.date, count: day.contributionCount, level };
      })
    };
  });
  const allDates = weeks.flatMap((week) => week.days.map((day) => day.date));
  if (allDates.some((date, i) => i > 0 && date <= allDates[i - 1])) {
    throw new Error('Contribution dates must be strictly ascending.');
  }
  return { username, updatedAt, totalContributions: calendar.totalContributions, weeks };
}

/** Safe presentation layer: the empty seed must never be interpreted as zero activity. */
export function prepareGitHubActivity(snapshot) {
  if (!Array.isArray(snapshot?.weeks) || snapshot.weeks.length === 0) return null;
  if (!Number.isSafeInteger(snapshot.totalContributions) || snapshot.totalContributions < 0) return null;
  const weeks = snapshot.weeks.map((week) => ({
    days: week.days.map((day) => ({
      ...day,
      weekday: new Date(`${day.date}T12:00:00Z`).getUTCDay()
    }))
  }));
  const months = [];
  let previousMonth = '';
  weeks.forEach((week, index) => {
    for (const day of week.days) {
      const month = day.date.slice(0, 7);
      if (month !== previousMonth) {
        months.push({ index, date: day.date });
        previousMonth = month;
      }
    }
  });
  // Omit a partial opening-month label when it would collide with the next month.
  const readableMonths = months.filter((month, index) =>
    !(index === 0 && months.length > 1 && months[1].index - month.index < 3)
  );
  return { weeks, months: readableMonths, totalContributions: snapshot.totalContributions, updatedAt: snapshot.updatedAt };
}
