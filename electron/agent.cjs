const { randomUUID } = require('node:crypto');
const { api } = require('./session.cjs');
const { runTool } = require('./tools.cjs');

// Long jobs (measuring a dozen recordings, then building and rendering) need room for many steps.
const MAX_STEPS = 40;

// What the user reads when a step cannot go on: what happened and what to do, without technical words.
const STOPS = {
  credits: 'خلص رصيدك لليوم. بيتجدد لحاله بعد منتصف الليل، أو فيك ترقّي خطتك من صفحة الخطط.',
  ultra_paid: 'HEQ Ultra متاح بالخطط المدفوعة بس. رجعت لـ HEQ Lite، أو شوف صفحة الخطط.',
  session_limit: 'هالمحادثة وصلت للحد تبع خطتك. ابدأ محادثة جديدة من زر "محادثة جديدة" وبنكمل من هونيك.',
  context_full: 'المحادثة صارت طويلة كتير على ذاكرة خطتك. ابدأ محادثة جديدة، وملفات المشروع بتضل متل ما هي.',
  offline: 'ما قدرت أوصل للسيرفر. تأكد إن النت شغال وجرب كمان مرة.',
  server: 'السيرفر ما رد هالمرة. استنى دقيقة وجرب كمان مرة.',
  busy: 'خدمة الذكاء عليها ضغط هلق. استنى دقيقة وجرب كمان مرة، رصيدك ما انخصم.',
  timeout: 'الرد تأخر كتير هالمرة. جرب كمان مرة، رصيدك ما انخصم.',
  refused: 'الخدمة ما قبلت الطلب هالمرة. جرب تكتبه بطريقة تانية، وإذا تكرر خبرنا.',
  empty: 'ما وصلني رد هالمرة. جرب كمان مرة، رصيدك ما انخصم.',
};

class Stop extends Error {}

async function step(history, model, session) {
  const response = await api('/api/agent/turn', { method: 'POST', body: JSON.stringify({ contents: history, model, session }) }).catch(() => null);
  if (!response) throw new Stop(STOPS.offline);
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  const code = response.status === 402 ? 'credits' : data.error === 'agent_failed' ? data.reason : data.error;
  if (code === 'too_long') return { tooLong: true };
  throw new Stop(STOPS[code] || STOPS.server);
}

const TOO_LONG =
  'Note from the app: your last answer was cut off because it was too long for one message, so nothing was done. Write big files in parts: first write_file with the top level and the first scene only, then add each further scene with edit_file (or by reading and writing the file again), one scene per message. Continue now.';

// The model decides and the app acts: each step either answers or asks for tools,
// which run here on the user's computer before the conversation continues.
// Notes from the app ride along with the user's words: the chosen recipe and whether to ask before acting.
const MODES = {
  ask: 'Note from the app: the user wants you to ask before every step that makes or changes something, and to wait for their answer.',
  auto: 'Note from the app: the user lets you decide on your own. Do not stop for approvals; make sensible choices, say each one in a line as you go, and only ask when something essential is missing (such as facts about their product). Still never invent facts.',
};

async function runAgent(history, text, project, { model, session, mode = 'ask', recipe = null, skills = [], confirmPublish = null }, emit) {
  const parts = [{ text }, { text: MODES[mode] || MODES.ask }];
  if (skills.length) parts.push({ text: `Note from the app: skills on this computer: ${skills.map((skill) => `${skill.name} (${skill.title})`).join(', ')}.` });
  if (recipe) parts.push({ text: `Note from the app: the user chose the recipe "${recipe.title}" for this request. Follow it:

${recipe.body}` });
  // After a stop mid-task the last turn may already be the user's (tool results); the new words join it.
  const last = history[history.length - 1];
  if (last?.role === 'user') last.parts.push(...parts);
  else history.push({ role: 'user', parts });
  const mark = history.length;
  let nudges = 0;
  try {
    for (let i = 0; i < MAX_STEPS; i++) {
      const data = await step(history, model, session);
      if (data.tooLong) {
        if (nudges >= 3) throw new Stop('الملف اللي عم يكتبه هجين طويل كتير لرسالة وحدة. جرب HEQ Ultra أو قسّم الطلب.');
        nudges++;
        emit({ type: 'notice', text: 'الرد طلع أطول من المسموح برسالة وحدة، فطلبت من هجين يكتب الملف على أجزاء.' });
        history[history.length - 1].parts.push({ text: TOO_LONG });
        continue;
      }
      history.push(data.content);
      emit({ type: 'usage', usage: data.usage, limits: data.limits, balance: data.balance });
      const said = data.content.parts.map((part) => part.text || '').join('').trim();
      if (said) emit({ type: 'text', text: said });
      const calls = data.content.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
      if (!calls.length) {
        // A message that neither acts nor asks usually stopped on a promise ("one moment, writing it now").
        // The app sends the model back to work, twice at most, so the user is not left waiting on nothing.
        const asks = /[؟?]/.test(said);
        if (!asks && nudges < 2 && i < MAX_STEPS - 1) {
          nudges++;
          history.push({
            role: 'user',
            parts: [{ text: 'Note from the app: your last message neither called a tool nor asked the user anything. If the work is not finished, continue it now with tool calls, starting with the step you just announced. If it is finished, give the final report and end with one question to the user.' }],
          });
          continue;
        }
        return;
      }

      const results = [];
      const pictures = [];
      for (const call of calls) {
        const id = `${Date.now()}-${Math.random()}`;
        emit({ type: 'tool', id, name: call.name, args: call.args || {} });
        try {
          // Publishing to HEQ Link ALWAYS requires explicit user confirmation in the chat first (even in direct/auto mode)
          if (call.name === 'publish_to_heq_link') {
            if (typeof confirmPublish !== 'function') {
              throw new Error('النشر على HEQ Link غير متاح حالياً.');
            }
            const args = call.args || {};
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

          const result = await runTool(project, call.name, call.args || {}, {
            onProgress: (progress) => emit({ type: 'progress', id, progress }),
            notify: (message) => emit({ type: 'notice', text: message }),
            onStage: (text) => emit({ type: 'stage', id, text }),
          });
          // Frames from a check go to the model as real pictures, after the answers; the answer only says what each one shows.
          if (Array.isArray(result?.pictures)) {
            const shown = result.pictures.map((picture, n) => ({ picture: n + 1, scene: picture.scene, second: picture.second }));
            pictures.push(...result.pictures);
            const { pictures: _, ...rest } = result;
            emit({ type: 'tool_done', id, result: { ...rest, pictures: shown.length } });
            results.push({ functionResponse: { name: call.name, response: { result: { ...rest, pictures: shown } } } });
            continue;
          }
          emit({ type: 'tool_done', id, result });
          results.push({ functionResponse: { name: call.name, response: { result } } });
        } catch (error) {
          emit({ type: 'tool_failed', id, error: error.message, detail: error.detail });
          // The model also gets the technical reason, so it can fix its own file; the user sees only the plain words.
          results.push({ functionResponse: { name: call.name, response: { error: error.message, ...(error.detail ? { technical: String(error.detail).slice(0, 600) } : {}) } } });
        }
      }
      if (pictures.length) {
        // Only the newest check's frames stay in the conversation; older ones become a short note.
        for (const turn of history)
          turn.parts = turn.parts.map((part) => (part.inlineData ? { text: '(frames from an earlier check, replaced by newer ones)' } : part));
        results.push({ text: `Frames from the check, in order: ${pictures.map((picture, n) => `picture ${n + 1} = scene ${picture.scene} at ${picture.second}s`).join('; ')}.` });
        for (const picture of pictures.slice(0, 8)) results.push({ inlineData: { mimeType: 'image/jpeg', data: picture.data } });
      }
      history.push({ role: 'user', parts: results });
    }
    emit({ type: 'notice', text: 'وقفت هون لأن المهمة طالت كتير بخطوة وحدة. اكتب "كمّل" وبتابع من وين وقفت.' });
  } catch (error) {
    // A step that never reached the model leaves no trace, so the user can simply send again.
    if (history.length === mark) {
      const turn = history[mark - 1];
      turn.parts.splice(turn.parts.length - parts.length);
      if (!turn.parts.length) history.pop();
    }
    if (error instanceof Stop) throw error;
    throw new Stop(STOPS.server);
  }
}

module.exports = { runAgent };
