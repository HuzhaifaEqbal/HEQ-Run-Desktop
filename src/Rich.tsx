import { Fragment, type ReactNode } from 'react';

// Hajeen writes with Markdown marks (**bold**, `code`, lists). They are shown as formatting,
// never as raw stars and backticks, and never as HTML from the model.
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

export function Rich({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item, `li${blocks.length}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const heading = line.match(/^\s*#{1,4}\s+(.*)$/);
    if (numbered || bullet) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flush();
      list = list || { ordered, items: [] };
      list.items.push((numbered || bullet)![1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    if (heading) blocks.push(<p key={blocks.length} className="rich-heading">{inline(heading[1], `h${blocks.length}`)}</p>);
    else blocks.push(<p key={blocks.length}>{inline(line, `p${blocks.length}`)}</p>);
  }
  flush();
  return <Fragment>{blocks}</Fragment>;
}
