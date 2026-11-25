import { useMemo, useState, type ReactElement } from 'react';

// Project explorer: folders you can open and close, short file names, a coloured mark per file type.
// While filtering, matches are listed flat with their folder under the name.

type FileItem = { path: string; bytes?: number };
type Folder = { name: string; path: string; folders: Map<string, Folder>; files: FileItem[] };

const EXT_COLORS: Record<string, string> = {
  ts: '#3b82f6', tsx: '#3b82f6', js: '#eab308', cjs: '#eab308', mjs: '#eab308', jsx: '#eab308',
  css: '#a855f7', scss: '#a855f7', html: '#f97316', htm: '#f97316', json: '#22c55e', md: '#94a3b8',
  py: '#38bdf8', png: '#ec4899', jpg: '#ec4899', jpeg: '#ec4899', svg: '#ec4899', webp: '#ec4899',
  mp4: '#ef4444', mov: '#ef4444', webm: '#ef4444', mp3: '#14b8a6', wav: '#14b8a6',
};
const extOf = (p: string) => (p.includes('.') ? p.split('.').pop()!.toLowerCase() : '');
const baseOf = (p: string) => p.split('/').pop() || p;
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

function buildTree(files: FileItem[]): Folder {
  const root: Folder = { name: '', path: '', folders: new Map(), files: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const name = parts[i];
      if (!node.folders.has(name)) node.folders.set(name, { name, path: parts.slice(0, i + 1).join('/'), folders: new Map(), files: [] });
      node = node.folders.get(name)!;
    }
    node.files.push(file);
  }
  return root;
}
const countFiles = (f: Folder): number => f.files.length + [...f.folders.values()].reduce((n, c) => n + countFiles(c), 0);

const Chevron = ({ open }: { open: boolean }) => (
  <svg className={`tree-chevron ${open ? 'open' : ''}`} viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 6l-6 6 6 6" />
  </svg>
);
const FolderIcon = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    {open ? <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H7l-4 9z M3 19l3-8h16l-3 8z" /> : <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
  </svg>
);

export function FileTree({ files, query, selected, onOpen }: { files: FileItem[]; query: string; selected?: string; onOpen: (path: string) => void }) {
  const tree = useMemo(() => buildTree(files), [files]);
  // Top-level folders start open; deeper ones closed.
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const isOpen = (f: Folder, depth: number) => (depth === 0 ? !closed.has(f.path) : opened.has(f.path) || Boolean(selected?.startsWith(f.path + '/')));
  const toggle = (f: Folder, depth: number) => {
    if (depth === 0) setClosed((s) => (s.has(f.path) ? (s.delete(f.path), new Set(s)) : new Set(s).add(f.path)));
    else setOpened((s) => (s.has(f.path) ? (s.delete(f.path), new Set(s)) : new Set(s).add(f.path)));
  };

  const fileRow = (file: FileItem, depth: number, showDir = false) => {
    const ext = extOf(file.path);
    return (
      <button
        key={file.path}
        type="button"
        className={`tree-row tree-file ${selected === file.path ? 'selected' : ''}`}
        style={{ paddingInlineStart: 10 + depth * 14 }}
        onClick={() => onOpen(file.path)}
        title={file.path}
      >
        <span className="tree-ext" style={{ background: EXT_COLORS[ext] || 'var(--subtle)' }} />
        <span className="tree-name" dir="ltr">{baseOf(file.path)}</span>
        {showDir && dirOf(file.path) && <span className="tree-dir" dir="ltr">{dirOf(file.path)}</span>}
      </button>
    );
  };

  const folderRows = (folder: Folder, depth: number): ReactElement[] => {
    const out: ReactElement[] = [];
    const folders = [...folder.folders.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const f of folders) {
      const open = isOpen(f, depth);
      out.push(
        <button key={`d:${f.path}`} type="button" className="tree-row tree-folder" style={{ paddingInlineStart: 6 + depth * 14 }} onClick={() => toggle(f, depth)} title={f.path}>
          <Chevron open={open} />
          <FolderIcon open={open} />
          <span className="tree-name" dir="ltr">{f.name}</span>
          <span className="tree-count">{countFiles(f)}</span>
        </button>
      );
      if (open) out.push(...folderRows(f, depth + 1));
    }
    const sorted = [...folder.files].sort((a, b) => baseOf(a.path).localeCompare(baseOf(b.path)));
    for (const file of sorted) out.push(fileRow(file, depth + (depth > 0 ? 0.6 : 0)));
    return out;
  };

  const q = query.trim().toLowerCase();
  if (q) {
    const hits = files.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 300);
    return <div className="tree">{hits.length ? hits.map((f) => fileRow(f, 0, true)) : <p className="tree-empty">لا توجد ملفات مطابقة.</p>}</div>;
  }
  if (!files.length) return <div className="tree"><p className="tree-empty">المجلد فارغ حالياً.</p></div>;
  return <div className="tree">{folderRows(tree, 0)}</div>;
}
