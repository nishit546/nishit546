# Profile cards

Edit `profile/config.json` for profile details, public LeetCode endpoint, palette, links and projects. Use Node 22 or newer. Run `npm ci`, then `npm run build`, `npm test` and `npm run preview`. Open http://127.0.0.1:4173/. Use `npm run render` for an offline rebuild from the local cache.

## Data scope

- GitHub commits, PRs and issues are GitHub contribution counts for the trailing year across repositories visible to the token. Restricted contributions are never added to commits. The calendar shows GitHub's returned weeks, including boundary dates, and may include anonymized activity.
- Repositories and stars cover all currently accessible owned non-forks. Languages use the combined byte counts across those repositories, with the four largest shown separately. Followers are the current account total, cached only.
- LeetCode solved counts and global profile rank are current account totals. Difficulty denominators come from the question catalog. Contest history includes attended contests only. Peak is the largest recorded rating. Acceptance is omitted because unique solved counts cannot establish submission acceptance.
- LeetCode activity covers the last 365 UTC dates, including today. Counts include unsuccessful submissions. Both streaks are bounded by their displayed calendars. An empty final day allows yesterday's streak to remain current.
- Each service preserves its last successful response under ignored `profile/data/`. LeetCode updates problems, activity and contests separately. Timestamps in the JSON are UTC. Missing data displays as unavailable.

## Automation

The daily workflow also runs manually and on source changes under `profile/` on main. It restores the last available Actions cache, validates generated files, then commits only changed README and SVG files. Actions must have contents write access. The built-in GitHub token is used automatically. An optional PROFILE_TOKEN overrides it. A broader token can include private repository aggregates in the public cards. Locally, set GITHUB_TOKEN or PROFILE_TOKEN in the environment or an ignored .env file. LeetCode requires no credentials.
