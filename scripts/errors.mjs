export const EXIT_RUNTIME = 1;
export const EXIT_AUDIT_STRICT = 2;
export const EXIT_USAGE = 64;

export class WorkbenchError extends Error {
  constructor(code, message, { suggestions = [], exitCode = EXIT_USAGE } = {}) {
    super(message);
    this.name = 'WorkbenchError';
    this.code = code;
    this.suggestions = Array.isArray(suggestions) ? [...suggestions] : [];
    this.exitCode = exitCode;
  }

  toJson() {
    return {
      ok: false,
      error_code: this.code,
      error: this.message,
      suggestions: this.suggestions
    };
  }
}

function levenshtein(a, b, maxDistance = 4) {
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + cost);
      next.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    prev = next;
  }
  return prev[b.length];
}

export function suggestSlugs(query, candidates, limit = 5) {
  const needle = String(query ?? '').trim().toLowerCase();
  if (!needle || !Array.isArray(candidates) || candidates.length === 0) return [];
  const needleTokens = needle.split(/[^a-z0-9]+/).filter(Boolean);
  const scored = [];
  for (const candidate of candidates) {
    const lower = String(candidate).toLowerCase();
    let score = Infinity;
    if (lower === needle) score = 0;
    else if (lower.startsWith(needle) || lower.includes(needle) || needle.includes(lower)) score = 1;
    else {
      const candTokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
      const overlap = needleTokens.filter(token => candTokens.some(part => part.includes(token) || token.includes(part))).length;
      if (overlap > 0) score = 2 - overlap * 0.1;
      else {
        const dist = levenshtein(needle, lower, 3);
        if (dist <= 3) score = 3 + dist;
      }
    }
    if (Number.isFinite(score)) scored.push({ candidate, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.candidate.localeCompare(b.candidate))
    .slice(0, limit)
    .map(item => item.candidate);
}
