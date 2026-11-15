const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

// Skills (recipes) are Markdown files: the app's own, and the user's in Documents/HEQ Run/مهارات,
// where anyone can drop a new one. A file starts with name, title and description.
const BUILT_IN = path.join(__dirname, '..', 'recipes');
const userFolder = () => path.join(app.getPath('documents'), 'HEQ Run', 'مهارات');

function parse(file, own) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta = {};
  for (const line of (match?.[1] || '').split(/\r?\n/)) {
    const pair = line.match(/^(\w+):\s*(.*)$/);
    if (pair) meta[pair[1]] = pair[2].trim();
  }
  const name = (meta.name || path.basename(file, '.md')).replace(/\s+/g, '-').slice(0, 40);
  return { name, title: meta.title || name, description: meta.description || '', body: (match?.[2] || raw).slice(0, 20_000), own };
}

function all() {
  fs.mkdirSync(userFolder(), { recursive: true });
  const found = new Map();
  for (const [dir, own] of [
    [BUILT_IN, false],
    [userFolder(), true],
  ]) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      if (!entry.endsWith('.md')) continue;
      try {
        const recipe = parse(path.join(dir, entry), own);
        found.set(recipe.name, recipe);
      } catch {
        // an unreadable file is skipped, the rest still load
      }
    }
  }
  return [...found.values()];
}

const listRecipes = () => all().map(({ name, title, description, own }) => ({ name, title, description, own }));
const readRecipe = (name) => all().find((recipe) => recipe.name === name) || null;

// A skill's name is what follows "/": letters and digits in any language, joined by dashes.
const cleanName = (value) =>
  String(value || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
const oneLine = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);

// Saves the user's own skill; the app's built-in ones are never overwritten, a same-named copy shadows them.
function saveRecipe(input, previousName) {
  const name = cleanName(input.name || input.title);
  const body = String(input.body || '').trim();
  if (!name) throw new Error('اكتب اسم للمهارة.');
  if (!body) throw new Error('اكتب شو لازم يعمل هجين بهالمهارة.');
  if (body.length > 20_000) throw new Error('المهارة طويلة كتير، خليها أقصر من 20 ألف حرف.');
  const folder = userFolder();
  fs.mkdirSync(folder, { recursive: true });
  const file = `---\nname: ${name}\ntitle: ${oneLine(input.title || name, 60)}\ndescription: ${oneLine(input.description, 160)}\n---\n${body}\n`;
  fs.writeFileSync(path.join(folder, `${name}.md`), file);
  if (previousName && cleanName(previousName) !== name) fs.rmSync(path.join(folder, `${cleanName(previousName)}.md`), { force: true });
  return { name };
}

function deleteRecipe(name) {
  const file = path.join(userFolder(), `${cleanName(name)}.md`);
  if (!fs.existsSync(file)) throw new Error('هاي المهارة من التطبيق نفسه وما بتنحذف.');
  fs.rmSync(file);
  return { deleted: cleanName(name) };
}

module.exports = { listRecipes, readRecipe, saveRecipe, deleteRecipe, userFolder };
