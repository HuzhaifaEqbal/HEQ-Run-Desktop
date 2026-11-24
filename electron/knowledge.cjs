const fs = require('node:fs');
const path = require('node:path');
const { KB_DIR } = require('./config.cjs');

// The production knowledge base: INDEX.json lists every entry (id, type, stage, keywords in Arabic and English,
// a one-line summary, its file). search_knowledge scores entries for a query and can return one entry's text,
// so Hajeen finds a recipe in one call instead of browsing folders or asking to run commands.

// Arabic-friendly matching: no tashkeel/tatweel, one alef, ya for alef maqsura, ha for ta marbuta.
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

function loadIndex() {
  const file = path.join(KB_DIR, 'INDEX.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

function readEntry(entry) {
  const file = path.resolve(KB_DIR, entry.file);
  if (!file.startsWith(path.resolve(KB_DIR) + path.sep) || !fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf8').replace(/^﻿/, '').slice(0, 30_000);
}

function searchKnowledge({ query = '', stage = '', type = '', open = '', top = 5 } = {}) {
  const index = loadIndex();
  if (!index) return { available: false, message: 'قاعدة معرفة الإنتاج غير مثبتة على هذا الجهاز.' };
  const entries = index.entries || [];
  const scripts = path.join(KB_DIR, 'scripts');
  const base = { kb: KB_DIR, scripts: { contactSheet: path.join(scripts, 'contact-sheet.ps1'), findMoment: path.join(scripts, 'find-moment.ps1'), audioEnvelope: path.join(scripts, 'audio-envelope.ps1') } };

  if (open) {
    const entry = entries.find((e) => e.id === open || e.file === open);
    if (!entry) return { ...base, error: `لا يوجد مدخل بالمعرّف ${open}.`, ids: entries.map((e) => e.id) };
    return { ...base, id: entry.id, title: entry.title, file: path.join(KB_DIR, entry.file), content: readEntry(entry) };
  }

  const pool = entries.filter((e) => (!stage || e.stage === stage || e.stage === 'any') && (!type || e.type === type));
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return { ...base, entries: pool.map(({ id, type: t, stage: s, title, summary }) => ({ id, type: t, stage: s, title, summary })) };

  const scored = pool
    .map((e) => {
      const head = norm(`${e.title} ${(e.keywords || []).join(' ')}`);
      const sum = norm(e.summary);
      const body = norm(readEntry(e) || '');
      let score = 0;
      for (const t of terms) {
        if (head.includes(t)) score += 5;
        if (sum.includes(t)) score += 2;
        if (body.includes(t)) score += 1;
      }
      return { score, e };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(10, Number(top) || 5));
  if (!scored.length) return { ...base, matches: [], hint: 'جرّب كلمات أخرى بالعربية أو الإنجليزية، أو اترك query فارغاً لعرض كل المداخل.' };
  return { ...base, matches: scored.map(({ score, e }) => ({ id: e.id, score, type: e.type, stage: e.stage, title: e.title, summary: e.summary })), next: 'Open one with search_knowledge { open: "<id>" }.' };
}

module.exports = { searchKnowledge };
