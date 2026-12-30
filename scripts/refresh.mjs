// Saves a snapshot of public GitHub activity to data/github.json.
// Needs GITHUB_TOKEN. In Actions, the built-in token is enough.
import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const { user } = JSON.parse(await readFile(new URL("data/profile.json", root), "utf8"));

// With no date range, contributionsCollection covers the last 12 months,
// so the card does not reset to zero every 1 January.
const query = `query ($user: String!, $after: String) {
  user(login: $user) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      pageInfo { hasNextPage endCursor }
      nodes { name stargazerCount primaryLanguage { name } }
    }
  }
}`;

async function request(after) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { user, after } }),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const { data, errors } = await response.json();
  if (errors) throw new Error(errors.map((e) => e.message).join("; "));
  return data.user;
}

let page = await request(null);
const days = page.contributionsCollection.contributionCalendar.weeks
  .flatMap((week) => week.contributionDays)
  .map((day) => [day.date, day.contributionCount]);
const repos = [...page.repositories.nodes];
while (page.repositories.pageInfo.hasNextPage) {
  page = await request(page.repositories.pageInfo.endCursor);
  repos.push(...page.repositories.nodes);
}

const languages = {};
const stars = {};
for (const repo of repos) {
  stars[repo.name] = repo.stargazerCount;
  const language = repo.primaryLanguage?.name;
  if (language) languages[language] = (languages[language] ?? 0) + 1;
}
await writeFile(
  new URL("data/github.json", root),
  JSON.stringify({ days, languages, stars }) + "\n",
);
