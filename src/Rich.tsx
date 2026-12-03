import { Fragment, useState, type ReactNode } from 'react';

const SHELL_LANGS = new Set(['bash', 'sh', 'shell', 'zsh', 'powershell', 'ps1', 'cmd', 'bat', 'terminal', 'console']);

function CodeBlock({ lang, code, onRunCommand }: { lang: string; code: string; onRunCommand?: (cmd: string) => void }) {
  const [copied, setCopied] = useState(false);
  const cleanLang = (lang || '').toLowerCase().trim();
  const isShell = SHELL_LANGS.has(cleanLang) || (!cleanLang && /^\s*(npm|npx|pnpm|yarn|node|python|pip|git|cd|ls|dir|mkdir|tsc|vite|docker|curl)\b/m.test(code));

  const copy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className={`rich-code-block ${isShell ? 'is-shell' : ''}`} dir="ltr">
      <div className="rich-code-head">
        <span>{lang || (isShell ? 'terminal' : 'code')}</span>
        <div className="rich-code-actions" dir="rtl">
          {isShell && onRunCommand && (
            <button type="button" className="rich-run-btn" onClick={() => onRunCommand(code.trim())}>
              تشغيل في الطرفية
            </button>
          )}
          <button type="button" className="rich-copy-btn" onClick={copy}>
            {copied ? 'تم النسخ' : 'نسخ'}
          </button>
        </div>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return null;
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  // Matches: `code`, [label](url), **bold**, __bold__, ~~strike~~, *italic*, bare http(s) URLs, «quoted»
  const pattern =
    /(`[^`\n]+`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|~~([^~\n]+?)~~|\*([^*\s\n][^*\n]*?)\*|(https?:\/\/[^\s<>"')\]]+)|«([^»\n]{1,140})»)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const id = `${key}-${index++}`;
    if (match[1].startsWith('`')) {
      out.push(<code key={id}>{match[1].slice(1, -1)}</code>);
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const href = safeHref(match[3]);
      out.push(
        href ? (
          <a key={id} href={href} target="_blank" rel="noreferrer" className="rich-link">
            {match[2]}
          </a>
        ) : (
          match[2]
        )
      );
    } else if (match[4] !== undefined || match[5] !== undefined) {
      out.push(<strong key={id}>{match[4] ?? match[5]}</strong>);
    } else if (match[6] !== undefined) {
      out.push(<del key={id}>{match[6]}</del>);
    } else if (match[7] !== undefined) {
      out.push(<em key={id}>{match[7]}</em>);
    } else if (match[8] !== undefined) {
      const href = safeHref(match[8]);
      out.push(
        href ? (
          <a key={id} href={href} target="_blank" rel="noreferrer" className="rich-link" dir="ltr">
            {href}
          </a>
        ) : (
          match[8]
        )
      );
    } else if (match[9] !== undefined) {
      out.push(
        <span key={id} className="rich-quote-inline">
          «{match[9]}»
        </span>
      );
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const isTableRow = (line: string) => /^\s*\|.+\|\s*$/.test(line);
const isTableSep = (line: string) => /^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(line);
const parseCells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

export function Rich({ text, onRunCommand }: { text: string; onRunCommand?: (cmd: string) => void }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let quoteLines: string[] | null = null;
  let codeFence: { lang: string; lines: string[] } | null = null;

  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item, `li${blocks.length}-${i}`)}</li>);
    blocks.push(
      list.ordered ? (
        <ol key={blocks.length} className="rich-list">
          {items}
        </ol>
      ) : (
        <ul key={blocks.length} className="rich-list">
          {items}
        </ul>
      )
    );
    list = null;
  };

  const flushQuote = () => {
    if (!quoteLines) return;
    const lines = quoteLines;
    quoteLines = null;
    blocks.push(
      <blockquote key={blocks.length} className="rich-blockquote">
        {lines.map((l, i) => (
          <p key={i}>{inline(l, `bq${blocks.length}-${i}`)}</p>
        ))}
      </blockquote>
    );
  };

  const rawLines = String(text || '').split(/\r?\n/);
  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const trimmed = raw.trim();

    if (trimmed.startsWith('```')) {
      flushList();
      flushQuote();
      if (codeFence) {
        blocks.push(<CodeBlock key={blocks.length} lang={codeFence.lang} code={codeFence.lines.join('\n')} onRunCommand={onRunCommand} />);
        codeFence = null;
      } else {
        codeFence = { lang: trimmed.slice(3).trim(), lines: [] };
      }
      continue;
    }
    if (codeFence) {
      codeFence.lines.push(raw);
      continue;
    }

    // Markdown table
    if (isTableRow(raw) && idx + 1 < rawLines.length && isTableSep(rawLines[idx + 1])) {
      flushList();
      flushQuote();
      const headers = parseCells(raw);
      idx += 2;
      const rows: string[][] = [];
      while (idx < rawLines.length && isTableRow(rawLines[idx])) {
        rows.push(parseCells(rawLines[idx]));
        idx++;
      }
      idx--;
      blocks.push(
        <div key={blocks.length} className="rich-table-wrap">
          <table className="rich-table">
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i}>{inline(h, `th${blocks.length}-${i}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci}>{inline(r[ci] ?? '', `td${blocks.length}-${ri}-${ci}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const line = raw.trimEnd();

    // Blockquote
    const quoteMatch = line.match(/^\s*>\s?(.*)$/);
    if (quoteMatch) {
      flushList();
      quoteLines = quoteLines || [];
      if (quoteMatch[1].trim()) quoteLines.push(quoteMatch[1]);
      continue;
    }
    flushQuote();

    // Horizontal rule
    if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) {
      flushList();
      blocks.push(<hr key={blocks.length} className="rich-hr" />);
      continue;
    }

    // Ordered (Western & Arabic-Indic digits) or bullet list
    const numbered = line.match(/^\s*(?:\d+|[٠-٩]+)[.)\-]\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•+]\s+(.*)$/);
    if (numbered || bullet) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list = list || { ordered, items: [] };
      list.items.push((numbered || bullet)![1]);
      continue;
    }
    flushList();

    if (!line.trim()) continue;

    // Headings (# .. ######)
    const heading = line.match(/^\s*(#{1,6})\s+(.*?)\s*#*$/);
    if (heading) {
      const level = Math.min(4, heading[1].length);
      blocks.push(
        <p key={blocks.length} className={`rich-heading rich-h${level}`}>
          {inline(heading[2], `h${blocks.length}`)}
        </p>
      );
      continue;
    }

    blocks.push(<p key={blocks.length}>{inline(line, `p${blocks.length}`)}</p>);
  }

  if (codeFence) {
    blocks.push(<CodeBlock key={blocks.length} lang={codeFence.lang} code={codeFence.lines.join('\n')} onRunCommand={onRunCommand} />);
  }
  flushQuote();
  flushList();
  return <Fragment>{blocks}</Fragment>;
}
