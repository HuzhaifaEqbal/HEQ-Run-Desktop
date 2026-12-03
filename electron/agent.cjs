const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { api } = require('./session.cjs');
const { runTool, classifyCommandRisk } = require('./tools.cjs');
const { KB_DIR } = require('./config.cjs');
const { describe: describeOpen, openTarget, isAlwaysAllowed, setAlways, KIND_NAMES } = require('./openOnComputer.cjs');
const { CONTROL_TOOLS, runControl } = require('./computer.cjs');
const gmail = require('./gmail.cjs');

const MAX_STEPS = 45;

// Clean Modern Standard Arabic status messages for stops and errors.
const STOPS = {
  credits: 'انتهى رصيدك اليومي. يتجدد الرصيد تلقائياً عند منتصف الليل (UTC)، أو يمكنك الترقية من صفحة الخطط.',
  ultra_paid: 'هذا النموذج متاح ضمن باقات HEQ Pro و HEQ Pro+ فقط. يمكنك استخدام HEQ Auto أو الترقية من صفحة الخطط.',
  session_limit: 'وصلت هذه المحادثة إلى الحد الأقصى لباقتك. ابدأ محادثة جديدة من زر "محادثة جديدة" للمتابعة.',
  context_full: 'وصلت ذاكرة المحادثة إلى حدها الأقصى. ابدأ محادثة جديدة وستبقى جميع ملفات مشروعك كما هي.',
  offline: 'تعذر الوصول إلى الخادم. تأكد من اتصالك بالإنترنت وحاول مجدداً.',
  server: 'لم يستجب الخادم هذه المرة. انتظر لحظة وحاول مجدداً.',
  busy: 'خدمة الذكاء الاصطناعي تشهد ضغطاً مرتفعاً الآن. انتظر قليلاً وحاول مجدداً — لم يُخصم رصيدك.',
  timeout: 'استغرق الرد وقتاً أطول من المعتاد. حاول مجدداً — لم يُخصم رصيدك.',
  refused: 'لم يتمكن النظام من معالجة هذا الطلب بصيغته الحالية. جرّب إعادة صياغته بوضوح أكبر.',
  empty: 'لم يصل رد من النموذج هذه المرة. حاول مجدداً — لم يُخصم رصيدك.',
  aborted: 'تم إيقاف التنفيذ بناءً على طلبك.',
};

const READ_ONLY_TOOLS = new Set([
  'list_project_files',
  'find_files',
  'grep_search',
  'read_file',
  'read_skill',
  'web_search',
  'fetch_url',
  'browser_snapshot',
  'browser_console',
  'check_video',
  'inspect_video_file',
  'measure_audio',
  'preview_site',
  'search_knowledge',
  'open_on_computer', // only opens; asks the user first unless they chose "always" for that kind
  'screen_look', // only looks; still needs the user's permission to see the screen
  'email_search', // only reads; needs the user's permission to read their mail
  'email_read',
]);

class Stop extends Error {}

// Keep only the latest 8 inline pictures in history so long browser/screen/video runs never exceed server size or picture limits.
function pruneOldPictures(history, keep = 8) {
  const coords = [];
  for (let i = 0; i < history.length; i++) {
    const parts = history[i]?.parts;
    if (!Array.isArray(parts)) continue;
    for (let j = 0; j < parts.length; j++) {
      if (parts[j]?.inlineData) coords.push([i, j]);
    }
  }
  if (coords.length <= keep) return;
  const drop = new Set(coords.slice(0, coords.length - keep).map(([i, j]) => `${i}:${j}`));
  for (let i = 0; i < history.length; i++) {
    const parts = history[i]?.parts;
    if (!Array.isArray(parts)) continue;
    const kept = parts.filter((_, j) => !drop.has(`${i}:${j}`));
    history[i].parts = kept.length ? kept : [{ text: '[تمت إزالة لقطة قديمة لتوفير السياق]' }];
  }
}

async function step(history, model, session, tone, signal) {
  pruneOldPictures(history, 8);
  const response = await api('/api/agent/turn', {
    method: 'POST',
    signal,
    // What this build supports, so the server offers only tools and wording it can handle.
    body: JSON.stringify({ contents: history, model, session, tone, features: ['grid1000', 'builder', 'video-builder'] }),
  }).catch((err) => {
    if (err?.name === 'AbortError') throw new Stop(STOPS.aborted);
    console.error('[agent] fetch /api/agent/turn failed:', err?.message || err);
    return null;
  });
  if (!response) throw new Stop(STOPS.offline);
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  const code = response.status === 402 ? 'credits' : response.status === 413 ? 'context_full' : data.error === 'agent_failed' ? data.reason : data.error;
  console.error('[agent] /api/agent/turn HTTP', response.status, 'code:', code, 'reason:', data?.reason || '');
  if (code === 'too_long') return { tooLong: true };
  if (code === 'context_full' || (code === 'invalid_conversation' && history.length > 6)) return { contextFull: true };
  throw new Stop(STOPS[code] || STOPS.server);
}

async function tryCompactHistory(history, emit) {
  if (history.length < 8) return false;
  emit({ type: 'notice', text: 'اقتربت ذاكرة المحادثة من الامتلاء — جارٍ تلخيص السياق تلقائياً للمتابعة دون انقطاع.' });
  const keepTail = history.slice(-4);
  const older = history.slice(0, -4);
  const res = await api('/api/agent/compact', {
    method: 'POST',
    body: JSON.stringify({ contents: older }),
  }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  if (!data?.summary) return false;
  history.splice(
    0,
    history.length,
    { role: 'user', parts: [{ text: `[ملخص السياق السابق للمحادثة]\n${data.summary}` }] },
    { role: 'model', parts: [{ text: 'تم استيعاب ملخص السياق السابق. سأواصل العمل من حيث توقفنا.' }] },
    ...keepTail
  );
  return true;
}

const TOO_LONG =
  'Note from the app: your last response exceeded the single-message token limit, so nothing was executed. Write large files incrementally: create the skeleton with write_file, then expand sections with edit_file. Continue now.';

const MODES = {
  plan: 'Note from the app: PLAN MODE is active. You may ONLY inspect files, search, and read documentation. Do NOT modify files, run mutating commands, or delete anything. Present a clear, actionable plan and wait for the user.',
  ask: 'Note from the app: SAFE APPROVAL MODE is active. Read/search freely, and for shell commands or file changes proceed carefully — the app will prompt the user to approve sensitive commands before execution.',
  auto: 'Note from the app: AUTO MODE is active. Execute workspace reads, edits, builds, and safe/standard commands autonomously, narrating each step concisely. Only pause for dangerous commands, missing essential user facts, or HEQ Link publishing.',
};

function readProjectMemory(project) {
  try {
    const memPath = path.join(project, 'HEQ.md');
    if (fs.existsSync(memPath) && fs.statSync(memPath).size <= 32_000) {
      return fs.readFileSync(memPath, 'utf8').trim();
    }
  } catch {}
  return '';
}

// The model sometimes leaks stray tokens between tool calls ("മിഷ", "მდ", "lep", "ppingpping}", "boundingہ",
// "compose_video", "textwidth", "cropped:1}", "-", "."). Strip those without touching real English replies or code.
const FOREIGN_SCRIPT = /[^\p{Script=Arabic}\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+/gu;
const NON_ARABIC_PERSO_URDU = /[\u0679\u067E\u0686\u0688\u0691\u0698\u06A9\u06AF\u06BA\u06BE\u06C1\u06CC\u06D2]/g;
const KNOWN_TOOL_NAMES = new Set([
  'list_project_files', 'find_files', 'grep_search', 'read_file', 'write_file', 'edit_file', 'delete_file', 'move_file',
  'run_command', 'web_search', 'fetch_url', 'browser_open', 'browser_snapshot', 'browser_click', 'browser_type',
  'browser_scroll', 'browser_console', 'preview_site', 'builder_build', 'builder_fix', 'builder_build_video',
  'builder_fix_video', 'write_script', 'plan_video', 'compose_video', 'check_video', 'inspect_video_file',
  'probe_media', 'make_contact_sheet', 'cut_video_clip', 'map_workspace_project', 'render_video', 'import_files',
  'measure_audio', 'read_skill', 'save_skill', 'publish_to_heq_link', 'open_on_computer', 'screen_look',
  'computer_click', 'computer_type', 'computer_key', 'computer_scroll', 'computer_drag', 'email_search',
  'email_read', 'email_draft', 'search_knowledge',
]);
const LEAKED_TOOL_RE = new RegExp(`(^|\\s)(?:${[...KNOWN_TOOL_NAMES].join('|')})\\b[:}\\]]*`, 'g');

function cleanSaid(pieces, { withCalls = false } = {}) {
  const parts = pieces.map((p) => String(p || '').replace(FOREIGN_SCRIPT, ''));
  const rawJoined = parts.join('').trim();
  if (!rawJoined) return '';
  // Drop punctuation-only or single stray token messages before tool calls
  if (/^[\s.,:;!?{}\[\]()\-–—•·_]+$/.test(rawJoined)) return '';
  if (withCalls && (/^[A-Za-z0-9_.:{}\[\]\-]{1,24}$/.test(rawJoined) || KNOWN_TOOL_NAMES.has(rawJoined))) return '';

  const hasArabic = parts.some((p) => /[\u0600-\u06FF]/.test(p));
  let out = parts
    .map((p) => {
      let s = p;
      if (hasArabic) {
        // Remove Urdu/Persian stray letters that leak glued onto Latin/Arabic tokens (e.g. "boundingہصورة")
        s = s.replace(NON_ARABIC_PERSO_URDU, '');
        const t = s.trim();
        if (!t || /^[\s.,:;!?{}\[\]()\-–—•·_]+$/.test(t)) return '';
        if (/^[A-Za-z0-9_.:{}\[\]\-]{1,24}$/.test(t) && (/[_:{}\]]/.test(t) || t.length <= 12)) return '';
        // Strip stray Latin/JSON/token fragments glued directly to an Arabic character (e.g. "ppingpping}جزء", "cropped:1}صورة", "textwidthوبصورة")
        s = s.replace(/(^|\s)[A-Za-z_][A-Za-z0-9_.:{}\[\]\-]{0,24}(?=[\u0600-\u06FF])/g, '$1');
        // Strip leading stray punctuation/connectors glued directly before "صورة" or "جزء"
        s = s.replace(/(^|\n)\s*[.,:;{}\[\]\-–—]+\s*(?=[\u0600-\u06FF])/g, '$1');
        s = s.replace(/(^|\n)\s*وب(?=صورة\s+لشاشة)/g, '$1');
      }
      return s;
    })
    .join('');

  // Never leak raw snake_case tool names into user narration (keep them inside code blocks only)
  if (!out.includes('```')) {
    out = out.replace(LEAKED_TOOL_RE, '$1');
  }
  out = out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (/^[\s.,:;!?{}\[\]()\-–—•·_]+$/.test(out)) return '';
  return out;
}

// Detect raw visual screen descriptions Gemini sometimes emits right after seeing a screenshot, so they stay collapsed
// under a compact toggle instead of flooding the chat conversation.
const SCREEN_DUMP_START = /^(?:صورة لشاشة|جزء من الشاشة|تظهر في الصورة|تظهر الشاشة|الشاشة تعرض|في الصورة|هذه صورة|لقطة شاشة|The screenshot shows|The screen shows|This image shows)/i;
const ACTION_TAIL_RE = /((?:سأقوم الآن|سأنقر|سأكتب|سأفحص الآن|سأضغط|سألقي نظرة|الآن سأ|لقد قمت|تم |دقيقة واحدة،)[^\n]*)$/;

function splitScreenDump(text, { afterPictures = false, withCalls = false } = {}) {
  if (!text || !afterPictures) return { chatText: text, screenNote: '' };
  const trimmed = text.trim();
  if (!SCREEN_DUMP_START.test(trimmed)) return { chatText: text, screenNote: '' };
  // Separate a clean trailing action/summary sentence (if glued to the end of the visual dump)
  const tailMatch = trimmed.match(ACTION_TAIL_RE);
  if (tailMatch && tailMatch.index > 30) {
    const desc = trimmed.slice(0, tailMatch.index).trim();
    const tail = tailMatch[1].trim();
    return { chatText: tail, screenNote: desc };
  }
  // Pure visual description during tool calls -> keep collapsed as screenNote
  if (withCalls || trimmed.length > 140) {
    return { chatText: '', screenNote: trimmed };
  }
  return { chatText: text, screenNote: '' };
}

async function runAgent(
  history,
  text,
  project,
  { model = 'auto', session, mode = 'ask', tone = 'auto', recipe = null, attachments = [], skills = [], confirmPublish = null, confirmCommand = null, confirmEmail = null, onControl = null, signal = null },
  emit
) {
  // Seeing the screen and using the mouse and keyboard: allowed once for this request, or always (Settings).
  let controlAllowed = false;
  // Reading the user's Gmail: allowed once for this request, or always. Sending is never covered by this:
  // every email goes through a card the user approves.
  let emailAllowed = false;
  const parts = [{ text }, { text: MODES[mode] || MODES.ask }];
  if (Array.isArray(attachments) && attachments.length) {
    for (const att of attachments.slice(0, 6)) {
      if (att?.kind === 'image' && att.dataBase64 && att.mimeType) {
        parts.push({ inlineData: { mimeType: att.mimeType, data: String(att.dataBase64) } });
        parts.push({ text: `[المستخدم أرفق صورة: ${att.name || 'image'}]` });
      } else if (att?.kind === 'video' && Array.isArray(att.frames) && att.frames.length > 0) {
        const meta = [
          att.durationSeconds ? `المدة: ${att.durationSeconds} ثانية` : '',
          att.width && att.height ? `الدقة: ${att.width}×${att.height}` : '',
          att.projectPath ? `المسار داخل المشروع: ${att.projectPath}` : '',
        ]
          .filter(Boolean)
          .join('، ');
        parts.push({
          text: `[المستخدم أرفق ملف فيديو: ${att.name || 'video.mp4'}${meta ? ` (${meta})` : ''} — تم قص ${att.frames.length} لقطات مفتاحية محلياً على جهاز المستخدم لتحليل محتوى الفيديو:]`,
        });
        for (let fIdx = 0; fIdx < att.frames.length && fIdx < 8; fIdx++) {
          const fr = att.frames[fIdx];
          if (fr?.data) {
            parts.push({ text: `[لقطة فيديو #${fIdx + 1} عند الثانية ${fr.second ?? 0}s من ${att.name || 'video'}]` });
            parts.push({ inlineData: { mimeType: fr.mimeType || 'image/jpeg', data: String(fr.data) } });
          }
        }
      } else if (att?.textContent) {
        parts.push({ text: `[ملف مرفق من المستخدم: ${att.name || 'file'}]\n\`\`\`\n${String(att.textContent).slice(0, 20_000)}\n\`\`\`` });
      } else if (att?.projectPath) {
        parts.push({ text: `[ملف مرفق محفوظ داخل المشروع في المسار: ${att.projectPath}]` });
      }
    }
  }
  if (history.length === 0) {
    const memory = readProjectMemory(project);
    if (memory) {
      parts.push({ text: `Note from the app: project memory loaded from HEQ.md:\n\n${memory}` });
    }
    // Where the production knowledge base and its PowerShell helpers live on this computer (for run_command).
    if (fs.existsSync(path.join(KB_DIR, 'INDEX.json'))) {
      parts.push({ text: `Note from the app: the production knowledge base is installed at "${KB_DIR}" (helpers in "${path.join(KB_DIR, 'scripts')}"). Use search_knowledge to find and open entries.` });
    }
  }
  if (skills.length) {
    parts.push({ text: `Note from the app: skills available on this computer: ${skills.map((skill) => `${skill.name} (${skill.title})`).join(', ')}.` });
  }
  if (recipe) {
    parts.push({ text: `Note from the app: the user chose the skill "/${recipe.name}" (${recipe.title}). Follow it:\n\n${recipe.body}` });
  }

  const last = history[history.length - 1];
  if (last?.role === 'user') last.parts.push(...parts);
  else history.push({ role: 'user', parts });

  const mark = history.length;
  let nudges = 0;
  let compactedOnce = false;
  let lastStepHadPictures = false;

  try {
    for (let i = 0; i < MAX_STEPS; i++) {
      if (signal?.aborted) throw new Stop(STOPS.aborted);

      const data = await step(history, model, session, tone, signal);
      if (data.contextFull) {
        if (!compactedOnce && (await tryCompactHistory(history, emit))) {
          compactedOnce = true;
          continue;
        }
        throw new Stop(STOPS.context_full);
      }
      if (data.tooLong) {
        if (nudges >= 3) throw new Stop('الملف الذي يكتبه هجين طويل جداً لرسالة واحدة. جرّب HEQ Pro أو تقسيم الطلب إلى أجزاء.');
        nudges++;
        emit({ type: 'notice', text: 'تجاوز الرد الحد المسموح لرسالة واحدة؛ طُلب من هجين كتابة التعديلات على أجزاء.' });
        history[history.length - 1].parts.push({ text: TOO_LONG });
        continue;
      }

      history.push(data.content);
      emit({ type: 'usage', usage: data.usage, routed: data.routed || null, limits: data.limits, balance: data.balance });
      const calls = data.content.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
      // The model's private thinking (parts marked `thought`) stays in the history, never in the chat.
      const said = cleanSaid(
        data.content.parts.filter((part) => part.thought !== true).map((part) => part.text || ''),
        { withCalls: calls.length > 0 }
      );
      const { chatText, screenNote } = splitScreenDump(said, {
        afterPictures: lastStepHadPictures,
        withCalls: calls.length > 0,
      });
      if (screenNote) emit({ type: 'screen_note', text: screenNote });
      if (chatText) emit({ type: 'text', text: chatText, routed: data.routed || null });

      if (!calls.length) {
        const asks = /[؟?]/.test(said);
        if (!asks && nudges < 2 && i < MAX_STEPS - 1 && mode !== 'plan') {
          nudges++;
          history.push({
            role: 'user',
            parts: [
              {
                text: 'Note from the app: your last message neither called a tool nor asked a question. If work remains, execute the next tool call now; if finished, present the concise final summary.',
              },
            ],
          });
          continue;
        }
        return;
      }

      const results = [];
      const pictures = [];

      for (const call of calls) {
        if (signal?.aborted) throw new Stop(STOPS.aborted);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const args = call.args || {};
        emit({ type: 'tool', id, name: call.name, args });

        try {
          // Enforce PLAN mode strictly (block mutating tools).
          if (mode === 'plan' && !READ_ONLY_TOOLS.has(call.name)) {
            const blocked = { blocked: true, reason: 'وضع التخطيط (Plan) مفعّل حالياً؛ لا يمكن تعديل الملفات أو تشغيل أوامر تنفيذية حتى يبدّل المستخدم الوضع.' };
            emit({ type: 'tool_failed', id, error: blocked.reason, detail: 'plan_mode_readonly' });
            results.push({ functionResponse: { name: call.name, response: { error: blocked.reason } } });
            continue;
          }

          // HEQ Link publish ALWAYS requires explicit confirmation card.
          if (call.name === 'publish_to_heq_link') {
            if (typeof confirmPublish !== 'function') {
              throw new Error('النشر على HEQ Link غير متاح حالياً.');
            }
            const draft = {
              id,
              idempotency_key: randomUUID(),
              kind: ['text', 'image', 'video'].includes(args.kind) ? args.kind : 'text',
              content: String(args.content || '').trim(),
              image_paths: Array.isArray(args.image_paths) ? args.image_paths.slice(0, 4).map(String) : [],
              video_path: args.video_path ? String(args.video_path) : null,
              source_url: args.source_url ? String(args.source_url) : null,
            };
            const result = await confirmPublish(draft, project);
            emit({ type: 'tool_done', id, result });
            results.push({ functionResponse: { name: call.name, response: { result } } });
            continue;
          }

          // Shell command safety gate:
          // - dangerous commands ALWAYS require user approval (even in auto mode).
          // - standard commands require approval in ask mode; safe read-only commands run smoothly.
          if (call.name === 'run_command') {
            const risk = classifyCommandRisk(args.command);
            const needsApproval = risk === 'dangerous' || (mode === 'ask' && risk !== 'safe');
            if (needsApproval && typeof confirmCommand === 'function') {
              emit({ type: 'stage', id, text: 'بانتظار موافقتك لتشغيل الأمر' });
              const decision = await confirmCommand({
                id,
                command: String(args.command || ''),
                cwd: String(args.cwd || ''),
                risk,
              });
              if (!decision || decision.action !== 'allow') {
                const denied = { cancelled: true, message: 'رفض المستخدم تشغيل هذا الأمر في الطرفية.' };
                emit({ type: 'tool_failed', id, error: denied.message, detail: 'user_denied' });
                results.push({ functionResponse: { name: call.name, response: { error: denied.message } } });
                continue;
              }
            }
          }

          // Opening a file, folder, app or page on the computer: the user allows it once, always (for that kind), or
          // refuses, in a card in the chat. Nothing else (no command, no script) runs through this tool.
          if (call.name === 'open_on_computer') {
            const kind = String(args.kind || '');
            const target = describeOpen(project, kind, args.target);
            if (!isAlwaysAllowed(kind)) {
              if (typeof confirmCommand !== 'function') throw new Error('الفتح على الجهاز غير متاح حالياً.');
              emit({ type: 'stage', id, text: 'بانتظار إذنك للفتح' });
              const decision = await confirmCommand({ id, command: target.label, cwd: '', risk: 'open', open: { kind, kindName: KIND_NAMES[kind], label: target.label } });
              // "Always" covers opening anything (file, folder, app, page): asking again per kind felt like asking every time.
              if (decision?.action === 'always') ['file', 'folder', 'app', 'url'].forEach((k) => setAlways(k, true));
              else if (decision?.action !== 'allow') {
                const denied = 'رفض المستخدم الفتح.';
                emit({ type: 'tool_failed', id, error: denied, detail: 'user_denied' });
                results.push({ functionResponse: { name: call.name, response: { error: denied } } });
                continue;
              }
            }
            const opened = await openTarget(target);
            emit({ type: 'tool_done', id, result: opened });
            results.push({ functionResponse: { name: call.name, response: { result: opened } } });
            continue;
          }

          if (call.name === 'email_search' || call.name === 'email_read') {
            if (!emailAllowed && !isAlwaysAllowed('email')) {
              if (typeof confirmCommand !== 'function') throw new Error('الإيميل غير متاح حالياً.');
              emit({ type: 'stage', id, text: 'بانتظار إذنك لقراءة الإيميل' });
              const decision = await confirmCommand({ id, command: 'قراءة الإيميل', cwd: '', risk: 'email', open: { kind: 'email', kindName: 'إيميلاتك', label: gmail.status().email || 'Gmail' } });
              if (decision?.action === 'always') setAlways('email', true);
              else if (decision?.action !== 'allow') {
                const denied = 'رفض المستخدم قراءة إيميلاته.';
                emit({ type: 'tool_failed', id, error: denied, detail: 'user_denied' });
                results.push({ functionResponse: { name: call.name, response: { error: denied } } });
                continue;
              }
            }
            emailAllowed = true;
            const found = call.name === 'email_search' ? await gmail.search(args.query, args.max) : await gmail.read(args.id);
            emit({ type: 'tool_done', id, result: call.name === 'email_search' ? { query: found.query, count: found.count } : { from: found.from, subject: found.subject } });
            results.push({ functionResponse: { name: call.name, response: { result: found } } });
            continue;
          }

          // Sending an email: the draft shows as a card; nothing is sent until the user presses send there.
          if (call.name === 'email_draft') {
            if (typeof confirmEmail !== 'function') throw new Error('الإيميل غير متاح حالياً.');
            if (!gmail.status().connected) {
              const e = new Error('Gmail غير مربوط. اطلب من المستخدم يربطه من الإعدادات (قسم Gmail).');
              e.detail = 'gmail_not_connected';
              throw e;
            }
            emit({ type: 'stage', id, text: 'بانتظار مراجعتك للإيميل' });
            const outcome = await confirmEmail({
              id,
              from: gmail.status().email || '',
              to: String(args.to || ''),
              cc: String(args.cc || ''),
              subject: String(args.subject || ''),
              body: String(args.body || ''),
              reply_to_id: args.reply_to_id ? String(args.reply_to_id) : '',
            });
            emit({ type: 'tool_done', id, result: outcome });
            results.push({ functionResponse: { name: call.name, response: { result: outcome } } });
            continue;
          }

          if (CONTROL_TOOLS.has(call.name) && !controlAllowed) {
            if (!isAlwaysAllowed('control')) {
              if (typeof confirmCommand !== 'function') throw new Error('التحكم بالجهاز غير متاح حالياً.');
              emit({ type: 'stage', id, text: 'بانتظار إذنك للتحكم بالجهاز' });
              const decision = await confirmCommand({ id, command: 'التحكم بالماوس والكيبورد', cwd: '', risk: 'control', open: { kind: 'control', kindName: 'الماوس والكيبورد', label: 'يشوف الشاشة ويكبس ويكتب لهالمهمة' } });
              if (decision?.action === 'always') setAlways('control', true);
              else if (decision?.action !== 'allow') {
                const denied = 'رفض المستخدم التحكم بالجهاز. لا تحاول بطريقة أخرى.';
                emit({ type: 'tool_failed', id, error: denied, detail: 'user_denied' });
                results.push({ functionResponse: { name: call.name, response: { error: denied } } });
                continue;
              }
            }
            controlAllowed = true;
            onControl?.();
          }

          const result = CONTROL_TOOLS.has(call.name)
            ? await runControl(call.name, args)
            : await runTool(project, call.name, args, {
            onProgress: (progress) => emit({ type: 'progress', id, progress }),
            notify: (message) => emit({ type: 'notice', text: message }),
            onStage: (stageText) => emit({ type: 'stage', id, text: stageText }),
            onOutput: (chunk) => emit({ type: 'terminal', id, chunk }),
            signal,
          });

          if (Array.isArray(result?.pictures)) {
            for (const pic of result.pictures) {
              if (pic?.inlineData?.data && pic?.inlineData?.mimeType) {
                pictures.push({ inlineData: { mimeType: pic.inlineData.mimeType, data: pic.inlineData.data } });
              } else if (typeof pic?.data === 'string' && pic.data.length > 0) {
                if (pic.scene !== undefined || pic.second !== undefined) {
                  pictures.push({ text: `Frame: scene ${pic.scene ?? '?'}, second ${pic.second ?? '?'}` });
                }
                pictures.push({ inlineData: { mimeType: pic.mimeType || 'image/jpeg', data: pic.data } });
              }
            }
            const { pictures: _, ...summary } = result;
            emit({ type: 'tool_done', id, result: summary });
            results.push({ functionResponse: { name: call.name, response: { result: summary } } });
          } else {
            emit({ type: 'tool_done', id, result });
            results.push({ functionResponse: { name: call.name, response: { result } } });
          }
        } catch (error) {
          const message = error?.message || 'تعذر تنفيذ الأداة.';
          emit({ type: 'tool_failed', id, error: message, detail: error?.detail });
          results.push({ functionResponse: { name: call.name, response: { error: message, ...(error?.detail ? { technical: error.detail } : {}) } } });
        }
      }

      lastStepHadPictures = pictures.length > 0;
      history.push({ role: 'user', parts: [...results, ...pictures] });
    }
    throw new Stop('استغرقت المهمة عدداً كبيراً من الخطوات. أرسل رسالة قصيرة لمتابعة العمل من النقطة الحالية.');
  } catch (error) {
    if (history.length === mark) history.pop();
    if (error instanceof Stop) throw error;
    throw new Stop(STOPS.server);
  }
}

module.exports = { runAgent };
