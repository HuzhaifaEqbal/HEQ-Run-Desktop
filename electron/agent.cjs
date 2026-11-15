const { api } = require('./session.cjs');
const { runTool } = require('./tools.cjs');

const MAX_STEPS = 12;

// The model decides and the app acts: each step either answers or asks for tools,
// which run here on the user's computer before the conversation continues.
async function runAgent(history, text, project, emit) {
  history.push({ role: 'user', parts: [{ text }] });
  for (let step = 0; step < MAX_STEPS; step++) {
    const response = await api('/api/agent/turn', { method: 'POST', body: JSON.stringify({ contents: history }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      history.pop();
      throw new Error(response.status === 402 ? 'credits' : data.error || `HTTP ${response.status}`);
    }
    history.push(data.content);
    emit({ type: 'usage', usage: data.usage, balance: data.balance });
    const said = data.content.parts.map((part) => part.text || '').join('').trim();
    if (said) emit({ type: 'text', text: said });
    const calls = data.content.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
    if (!calls.length) return;

    const results = [];
    for (const call of calls) {
      const id = `${Date.now()}-${Math.random()}`;
      emit({ type: 'tool', id, name: call.name, args: call.args || {} });
      try {
        const result = await runTool(project, call.name, call.args || {}, (progress) => emit({ type: 'progress', id, progress }));
        emit({ type: 'tool_done', id, result });
        results.push({ functionResponse: { name: call.name, response: { result } } });
      } catch (error) {
        emit({ type: 'tool_failed', id, error: error.message });
        results.push({ functionResponse: { name: call.name, response: { error: error.message } } });
      }
    }
    history.push({ role: 'user', parts: results });
  }
  emit({ type: 'text', text: 'توقفت هنا لأن المهمة طالت. اكتب "أكمل" لأتابع.' });
}

module.exports = { runAgent };
