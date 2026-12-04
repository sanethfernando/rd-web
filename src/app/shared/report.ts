import { Analysis, Evaluation, Roadmap } from '../core/models/api.models';

/** A self-contained HTML report, used for both download and print. */
export interface Report {
  filename: string;
  html: string;
}

// Names and skills come from uploaded files and the AI, so every value is escaped.
const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const list = (items: string[]) =>
  items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<p>None</p>';

const table = (head: string[], rows: unknown[][]) =>
  `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;

function page(kind: string, subject: string, body: string, fallback: boolean): Report {
  const title = `TalentIQ - ${kind} - ${subject}`;
  const slug = `${kind} ${subject}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    filename: `talentiq-${slug.slice(0, 80)}.html`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font:14px/1.5 system-ui,sans-serif;color:#18181b;max-width:900px;margin:24px auto;padding:0 16px}
h1{font-size:22px;margin-bottom:4px}h2{font-size:17px;margin-top:24px;break-after:avoid}h3{font-size:14px;break-after:avoid}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #d4d4d8;padding:5px 8px;text-align:left;vertical-align:top}
tr{break-inside:avoid}.muted{color:#52525b}</style></head><body>
<h1>${esc(kind)}: ${esc(subject)}</h1><p class="muted">TalentIQ report · ${esc(new Date().toLocaleDateString())}</p>
${fallback ? '<p><strong>Note:</strong> created without the AI model (basic rule-based result).</p>' : ''}
${body}</body></html>`,
  };
}

export function analysisReport(a: Analysis): Report {
  const body = `<h2>Match score: ${esc(a.matchScore)} / 100</h2><p>${esc(a.summary)}</p>
<h2>What you have (${a.have.length})</h2>${table(
    ['Requirement', 'Type', 'Strength', 'Evidence'],
    a.have.map((i) => [i.requirement, i.type, i.strength, i.evidence]),
  )}
<h2>What you haven't (${a.missing.length})</h2>${table(
    ['Requirement', 'Type', 'Importance', 'Priority', 'Detail'],
    a.missing.map((i) => [i.requirement, i.type, i.importance, i.priority, i.gapDetail]),
  )}`;
  return page('Gap analysis', a.jdTitle, body, a.meta.source === 'fallback');
}

export function roadmapReport(r: Roadmap): Report {
  const phases = r.phases
    .map(
      (p) => `<h2>Weeks ${esc(p.startWeek)}-${esc(p.endWeek)}: ${esc(p.title)}</h2>
<p><strong>Focus:</strong> ${esc(p.focusSkills.join(', '))}</p>
<h3>Objectives</h3>${list(p.objectives)}<h3>Activities</h3>${list(p.activities)}
<h3>Resources</h3>${list(p.resources.map((x) => `${x.name} (${x.type})`))}
<p><strong>Milestone:</strong> ${esc(p.milestone)}</p>`,
    )
    .join('');
  const body = `<p>${esc(r.hoursPerWeek)} hours per week</p>${phases}
<h2>Expected outcome</h2><p>${esc(r.finalOutcome)}</p>`;
  return page('Upskilling roadmap', r.timeframeLabel, body, r.meta.source === 'fallback');
}

export function evaluationReport(e: Evaluation): Report {
  const ranking = [...e.ranking].sort((a, b) => a.rank - b.rank);
  const rec = e.recommendation;
  const body = `<h2>Recommended: ${esc(rec.name)} (${Math.round(rec.finalScore)} / 100)</h2>
<p>${esc(rec.reasoning)}</p><h3>Why not the runner-up</h3>${list(rec.whyNotRunnerUp)}
<h3>Risks to check in interview</h3>${list(rec.risks)}
<h2>Ranking</h2>${table(
    ['Rank', 'Candidate', 'Score', 'Required', 'Experience', 'Summary'],
    ranking.map((c) => [
      c.rank,
      c.name,
      Math.round(c.finalScore),
      `${c.requiredMatched} / ${c.requiredTotal}`,
      c.years === null ? 'Not stated' : `${c.years} yrs`,
      c.summary,
    ]),
  )}
${ranking
  .map(
    (c) =>
      `<h2>${esc(c.name)}</h2><h3>Strengths</h3>${list(c.strengths)}<h3>Weaknesses</h3>${list(c.weaknesses)}`,
  )
  .join('')}
<h2>Skill matrix</h2>${table(
    ['Requirement', 'Importance', ...ranking.map((c) => c.name)],
    e.matrix.map((m) => [
      m.requirement,
      m.importance,
      ...ranking.map((c) => (m.has[c.candidateId] ? 'Has' : 'Missing')),
    ]),
  )}`;
  return page('Candidate evaluation', e.jdTitle, body, e.meta.source === 'fallback');
}
