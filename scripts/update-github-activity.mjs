import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { normalizeGitHubActivity } from '../src/lib/github-activity.mjs';

const username = 'ruishinor';
const token = process.env.GH_ACTIVITY_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  throw new Error('A GitHub API token is required for the scheduled activity update.');
}

const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'holf-services-github-activity'
  },
  body: JSON.stringify({ query, variables: { login: username } }),
  signal: AbortSignal.timeout(20_000)
});
if (!response.ok) throw new Error(`GitHub API returned HTTP ${response.status}.`);

const payload = await response.json();
const today = new Date().toISOString().slice(0, 10);
const normalized = normalizeGitHubActivity(payload, username, today);
const target = fileURLToPath(new URL('../src/content/github-activity.json', import.meta.url));
await writeFile(target, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
console.log(`Updated ${normalized.weeks.length} GitHub activity weeks through ${today}.`);
