#!/usr/bin/env node
/**
 * Works out the version for a push to main. CI tags the commit `v<version>` after publishing.
 *
 * - The first release (no `v*` tag yet) uses package.json's version.
 * - After that, each push bumps the patch: v3.0.1, v3.0.2, ...
 * - `#minor` or `#major` in any commit message since the last tag bumps that part instead.
 * - Raising package.json's version above the last tag in a PR uses it as-is, e.g. for 4.0.0.
 * - A commit that is already tagged keeps its version, so re-running the job publishes it again.
 *
 * Prints the version and, in GitHub Actions, writes `version=<x.y.z>` to $GITHUB_OUTPUT.
 */
const { execFileSync } = require('node:child_process');
const { appendFileSync, readFileSync } = require('node:fs');
const path = require('node:path');

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function parse(version) {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`Not a x.y.z version: ${version}`);
  return match.slice(1).map(Number);
}

function compare(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** 'major' | 'minor' | 'patch', from markers in the commit messages. */
function bumpType(messages) {
  const text = messages.join('\n');
  if (/#major\b/i.test(text)) return 'major';
  if (/#minor\b/i.test(text)) return 'minor';
  return 'patch';
}

function bump(version, type) {
  const [major, minor, patch] = parse(version);
  if (type === 'major') return `${major + 1}.0.0`;
  if (type === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * @param {{ latestTag: string | null, packageVersion: string, messages: string[] }} input
 *   latestTag without the leading `v`; messages of the commits since that tag.
 */
function nextVersion({ latestTag, packageVersion, messages }) {
  parse(packageVersion);
  if (!latestTag) return packageVersion;
  if (compare(packageVersion, latestTag) > 0) return packageVersion;
  return bump(latestTag, bumpType(messages));
}

/** Highest `vX.Y.Z` tag, without the `v`. */
function highestTag(tags) {
  return (
    tags
      .map((tag) => tag.trim().replace(/^v/, ''))
      .filter((tag) => SEMVER.test(tag))
      .sort(compare)
      .at(-1) ?? null
  );
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function lines(text) {
  return text ? text.split('\n') : [];
}

function main() {
  const root = path.join(__dirname, '..');
  const packageVersion = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;

  const onHead = highestTag(lines(git('tag', '--points-at', 'HEAD', '--list', 'v*')));
  const latestTag = highestTag(lines(git('tag', '--list', 'v*')));
  const version =
    onHead ??
    nextVersion({
      latestTag,
      packageVersion,
      // %B is the whole message (merge and squash commits carry the PR title/body).
      messages: latestTag ? lines(git('log', `v${latestTag}..HEAD`, '--format=%B')) : [],
    });

  console.log(version);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `version=${version}\ntagged=${onHead ? 'true' : 'false'}\n`,
    );
  }
}

module.exports = { nextVersion, highestTag, bumpType };

if (require.main === module) main();
