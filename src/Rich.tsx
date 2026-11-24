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
              ▶ تشغيل في الطرفية
            </button>
          )}
          <button type="button" className="rich-copy-btn" onClick={copy}>
            {copied ? 'تم النسخ ✓' : 'نسخ'}
          </button>
        </div>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(\*\*([^*]+)\*\*|`([^`]+)`|\*([^*\s][^*]*)\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const id = `${key}-${index++}`;
    if (match[2] !== undefined) out.push(<strong key={id}>{match[2]}</strong>);
    else if (match[3] !== undefined) out.push(<code key={id}>{match[3]}</code>);
    else out.push(<em key={id}>{match[4]}</em>);
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Rich({ text, onRunCommand }: { text: string; onRunCommand?: (cmd: string) => void }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let codeFence: { lang: string; lines: string[] } | null = null;

  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item, `li${blocks.length}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };

  for (const raw of text.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('```')) {
      flushList();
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

    const line = raw.trimEnd();
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const heading = line.match(/^\s*#{1,4}\s+(.*)$/);
    if (numbered || bullet) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list = list || { ordered, items: [] };
      list.items.push((numbered || bullet)![1]);
      continue;
    }
    flushList();
    if (!line.trim()) continue;
    if (heading) blocks.push(<p key={blocks.length} className="rich-heading">{inline(heading[1], `h${blocks.length}`)}</p>);
    else blocks.push(<p key={blocks.length}>{inline(line, `p${blocks.length}`)}</p>);
  }
  if (codeFence) {
    blocks.push(<CodeBlock key={blocks.length} lang={codeFence.lang} code={codeFence.lines.join('\n')} onRunCommand={onRunCommand} />);
  }
  flushList();
  return <Fragment>{blocks}</Fragment>;
}
