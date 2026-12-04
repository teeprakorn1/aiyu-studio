/**
 * @file skill-stamp.mjs — skill freshness check for scaffolded projects (law 4 anti-drift).
 * Template skills carry an `aiyu-stamp` ISO date in frontmatter; when the engine is re-copied
 * into a project without the matching skills, the project copy silently ages. publish/mux
 * compare and warn on stderr — never blocking: a stale skill misleads agents, it must never
 * stop a production render. ISO dates compare correctly as plain strings.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Stamps the template skills carried when this engine shipped. Keep in sync with
 * template/skills — enforced by tests/unit/skill-stamp.test.mjs.
 * @type {Object<string, string>} skill name → ISO date YYYY-MM-DD
 */
export const EXPECTED_SKILL_STAMPS = {
  'aiyu-authoring': '2026-12-04',
  'aiyu-pipeline': '2026-12-04',
  'aiyu-cinematic': '2026-12-04',
};

/**
 * Extract the aiyu-stamp date from skill frontmatter text.
 * @param {string} text - raw SKILL.md content
 * @returns {string|null} ISO date string, or null when absent/unquoted-or-not
 */
export function parseSkillStamp(text) {
  const m = /^aiyu-stamp:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m.exec(text);
  return m ? m[1] : null;
}

/**
 * Compare a project's skill copies against the stamps this engine shipped with.
 * @param {string} root - project root holding skills/
 * @returns {string[]} human-readable warnings — empty when every copy is current;
 *   never throws: missing files and unparsed stamps are warnings, not errors
 */
export function checkSkillFreshness(root) {
  const warnings = [];
  for (const [name, expected] of Object.entries(EXPECTED_SKILL_STAMPS)) {
    const file = path.join(root, 'skills', name, 'SKILL.md');
    if (!existsSync(file)) {
      warnings.push(`skills/${name}/SKILL.md missing — re-copy template skills so agents follow current rules`);
      continue;
    }
    const stamp = parseSkillStamp(readFileSync(file, 'utf8'));
    if (!stamp) {
      warnings.push(`skills/${name}/SKILL.md has no aiyu-stamp — predates the freshness system; re-copy template skills`);
    } else if (stamp < expected) {
      warnings.push(`skills/${name}/SKILL.md is stale (${stamp} < ${expected}) — re-copy template skills; stale rules mislead agents confidently`);
    }
  }
  return warnings;
}

/**
 * Print freshness warnings to stderr when any exist. Pure warning path — no throw, no exit.
 * @param {string} root - project root holding skills/
 * @returns {void}
 */
export function warnStaleSkills(root) {
  for (const w of checkSkillFreshness(root)) console.error(`skill freshness: ${w}`);
}
