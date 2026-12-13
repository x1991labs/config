'use strict';

// Parse data, never shell commands. No evaluation, substitution or expansion.
const EnvDiff = (() => {
  function parse(text) {
    const values = new Map();
    const issues = [];
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      const n = i + 1;
      const assignment = /^(?:export\s+)?([a-zA-Z_][\w.-]*)\s*=\s*(.*)$/.exec(line);
      if (!assignment) {
        issues.push('Line ' + n + ' is not a KEY=value assignment.');
        continue;
      }
      const [, key, raw] = assignment;
      let value;
      if (['"', "'", '\x60'].includes(raw[0])) {
        const quote = raw[0];
        let part = lines[i]
          .trimStart()
          .replace(/^(?:export\s+)?[a-zA-Z_][\w.-]*\s*=\s*/, '')
          .slice(1);
        const pieces = [];
        let closed = false;
        while (true) {
          let end = 0;
          while (end < part.length && part[end] !== quote) {
            end += part[end] === '\\' ? 2 : 1;
          }
          if (end < part.length) {
            if (!/^\s*(?:#.*)?$/.test(part.slice(end + 1))) {
              issues.push('Line ' + (i + 1) + ' has text after a closing quote.');
              break;
            }
            pieces.push(part.slice(0, end));
            closed = true;
            break;
          }
          pieces.push(part);
          if (++i >= lines.length) {
            issues.push('Unclosed quote starting on line ' + n + '. Check the rest of the file.');
            break;
          }
          part = lines[i];
        }
        if (!closed) continue;
        value = pieces.join('\n');
        if (quote === '"') {
          value = value.replace(/\\([nr"\\])/g, (_, char) => ({ n: '\n', r: '\r' })[char] ?? char);
        }
      } else {
        value = raw.split('#', 1)[0].trim();
      }
      if (values.has(key)) issues.push('Duplicate on line ' + n + '. The last assignment wins.');
      values.set(key, value);
    }
    return { values, issues };
  }

  function compare(reference, target) {
    const keys = new Set([...reference.keys(), ...target.keys()]);
    const rows = [];
    for (const key of keys) {
      const left = reference.get(key);
      const right = target.get(key);
      const status = !target.has(key)
        ? 'Missing'
        : !reference.has(key)
          ? 'Extra'
          : left !== right
            ? 'Changed'
            : 'Match';
      rows.push({ key, left, right, status });
    }
    const rank = { Missing: 0, Changed: 1, Extra: 2, Match: 3 };
    return rows.sort((a, b) => rank[a.status] - rank[b.status]);
  }

  function report(rows, warnings = 0) {
    const differences = rows.filter((row) => row.status !== 'Match');
    return [
      'x1991 Config comparison (reference → target)',
      differences.length + ' differences across ' + rows.length + ' keys',
      ...(warnings
        ? [warnings + ' parser warnings. Check the files before relying on this report.']
        : []),
      ...differences.map(({ key, status }) => status + ': ' + key),
    ].join('\n');
  }

  return { parse, compare, report };
})();
if (typeof module !== 'undefined') module.exports = EnvDiff;
