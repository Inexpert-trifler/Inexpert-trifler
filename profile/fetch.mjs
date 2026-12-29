import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_URL = 'https://api.github.com/graphql';

async function graphql(query, variables, token) {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher/1.0',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body.slice(0, 400)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let totalContributions = 0;

  let longest = { count: 0, start: null, end: null };
  let runCount = 0;
  let runStart = null;
  let runEnd = null;

  for (const day of sorted) {
    totalContributions += day.count;
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      runEnd = day.date;
      if (runCount >= longest.count) {
        longest = { count: runCount, start: runStart, end: runEnd };
      }
    } else {
      runCount = 0;
      runStart = null;
      runEnd = null;
    }
  }

  // Current streak: walk backward from the latest day (allow today to be 0 if yesterday > 0)
  let current = { count: 0, start: null, end: null };
  if (sorted.length > 0) {
    let idx = sorted.length - 1;
    if (sorted[idx].count === 0 && idx > 0 && sorted[idx - 1].count > 0) {
      idx -= 1;
    }
    if (sorted[idx].count > 0) {
      const end = sorted[idx].date;
      let start = end;
      let count = 0;
      while (idx >= 0 && sorted[idx].count > 0) {
        start = sorted[idx].date;
        count += 1;
        idx -= 1;
      }
      current = { count, start, end };
    }
  }

  const rangeStart = sorted[0]?.date ?? null;
  const rangeEnd = sorted[sorted.length - 1]?.date ?? null;

  return {
    totalContributions,
    rangeStart,
    rangeEnd,
    current,
    longest,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN set — skipping GitHub fetch. Exiting cleanly without error.');
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('Missing "username" in profile/config.json');
  }

  const profileQuery = `
    query($login: String!) {
      user(login: $login) {
        login
        name
        createdAt
        followers {
          totalCount
        }
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC) {
          totalCount
        }
        pullRequests(states: [OPEN, MERGED, CLOSED]) {
          totalCount
        }
        issues(states: [OPEN, CLOSED]) {
          totalCount
        }
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalIssueContributions
          totalRepositoryContributions
          contributionCalendar {
            totalContributions
            weeks {
              firstDay
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const reposQuery = `
    query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(
          first: 100
          after: $cursor
          ownerAffiliations: OWNER
          privacy: PUBLIC
          isFork: false
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            name
            stargazerCount
            forkCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  const profileData = await graphql(profileQuery, { login }, token);
  const user = profileData?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  let cursor = null;
  let hasNextPage = true;
  let totalStars = 0;
  let ownedNonForkRepos = 0;
  const languageBytes = new Map();

  while (hasNextPage) {
    const page = await graphql(reposQuery, { login, cursor }, token);
    const connection = page?.user?.repositories;
    if (!connection) break;

    for (const repo of connection.nodes || []) {
      ownedNonForkRepos += 1;
      totalStars += repo.stargazerCount || 0;
      for (const edge of repo.languages?.edges || []) {
        const langName = edge?.node?.name;
        const size = edge?.size || 0;
        if (!langName || size <= 0) continue;
        languageBytes.set(langName, (languageBytes.get(langName) || 0) + size);
      }
    }

    hasNextPage = Boolean(connection.pageInfo?.hasNextPage);
    cursor = connection.pageInfo?.endCursor || null;
  }

  const totalBytes = [...languageBytes.values()].reduce((sum, n) => sum + n, 0);
  const languages = [...languageBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalBytes > 0 ? Number(((bytes / totalBytes) * 100).toFixed(2)) : 0,
    }));

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const weeks = (user.contributionsCollection.contributionCalendar.weeks || []).map((week) =>
    (week.contributionDays || []).map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: levelMap[day.contributionLevel] ?? 0,
    }))
  );

  const flatDays = weeks.flat();
  const streaks = computeStreaks(flatDays);
  const cc = user.contributionsCollection;

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    name: user.name,
    createdAt: user.createdAt,
    stats: {
      commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
      prs: Math.max(user.pullRequests?.totalCount || 0, cc.totalPullRequestContributions || 0),
      issues: Math.max(user.issues?.totalCount || 0, cc.totalIssueContributions || 0),
      stars: totalStars,
      repos: ownedNonForkRepos || user.repositories?.totalCount || 0,
      publicReposTotal: user.repositories?.totalCount || ownedNonForkRepos,
      followers: user.followers?.totalCount || 0,
    },
    languages,
    totalLanguageBytes: totalBytes,
    calendar: {
      totalContributions: cc.contributionCalendar.totalContributions,
      weeks,
    },
    streaks,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for @${user.login} to ${path.relative(ROOT, OUT_PATH)}`);
}

main().catch((err) => {
  console.error('Failed to fetch GitHub data:', err.message);
  process.exit(1);
});
