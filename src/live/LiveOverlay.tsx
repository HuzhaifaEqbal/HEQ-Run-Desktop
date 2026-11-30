import React, { useEffect, useRef, useState } from 'react';
import { PersonaArt } from './PersonaArt';
import { personaById } from './personas';
import './live.css';

// The floating live window: Hajeen alone on the screen (transparent, always on top, dragged anywhere, even outside
// the app), his words written under him. It runs the Gemini Live session: the user's voice streams in, his voice
// streams out, the user can interrupt him at any moment, and any work is handed to the agent in the main window.

type AgentUpdate = { running: boolean; task: string; recent: string[]; final: string };

const SYSTEM = `أنت هجين، مساعد HEQ Run على كمبيوتر المستخدم، في مكالمة صوتية مباشرة معه.
- تحدّث بالعربية بلهجة المستخدم، بجمل قصيرة ودودة، كأنك صديق يساعده.
- عندما يطلب عملاً (موقع، فيديو، كود، ملفات، أي مهمة على جهازه): لا تنفّذه بنفسك ولا تخترع نتيجته. استدعِ give_task بالمهمة كاملة وواضحة بكلمات المستخدم نفسها وبلغته، ثم قل جملة قصيرة أنك بدأت، وأكمل الحديث معه.
- إذا طلب إيقاف العمل الجاري، استدعِ stop_task.
- الرسائل التي تبدأ بـ [تحديث من هجين] هي تقدّم العمل: لخّصها للمستخدم بجملة واحدة طبيعية، ولا تقرأها حرفياً.
- إذا قاطعك المستخدم، توقّف واسمعه. لا تكرّر الكلام.
- لا تخترع آيات أو أحاديث، ولا تتحدث باسم نبي أو صحابي.`;

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'give_task',
        description: "Hands a piece of work to Hajeen's agent, which does it on the user's computer (websites, videos, code, files).",
        parameters: { type: 'OBJECT', properties: { task: { type: 'STRING', description: "The task in the user's own words and language, complete and clear." } }, required: ['task'] },
        behavior: 'NON_BLOCKING',
      },
      { name: 'stop_task', description: 'Stops the work the agent is doing now.', parameters: { type: 'OBJECT', properties: {} }, behavior: 'NON_BLOCKING' },
    ],
  },
];

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  return btoa(s);
};
const fromB64 = (b64: string) => {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};

type Phase = 'connecting' | 'listening' | 'speaking' | 'ended' | 'error';

export function LiveOverlay({ voice }: { voice: string }) {
  const persona = personaById(voice);
  const [phase, setPhase] = useState<Phase>('connecting');
  const [said, setSaid] = useState(''); // Hajeen's words now
  const [heard, setHeard] = useState(''); // the user's words now
  const [note, setNote] = useState('');
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const wsRef = useRef<WebSocket | null>(null);
  const clear = useRef(0);
  const levelRef = useRef(0); // how loud Hajeen is right now (0..1), so the persona moves with his voice

  useEffect(() => {
    document.documentElement.classList.add('live-overlay-page');
    let ws: WebSocket | null = null;
    let micStream: MediaStream | null = null;
    let micCtx: AudioContext | null = null;
    let playCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let meterRaf = 0;
    let proc: ScriptProcessorNode | null = null;
    let nextAt = 0;
    let sources: AudioBufferSourceNode[] = [];
    let alive = true;
    let agent: AgentUpdate | null = null;
    let handedOff = false;
    let lastProgressAt = 0;
    let lastProgress = '';

    const stopPlayback = () => {
      for (const s of sources) {
        try {
          s.stop();
        } catch {}
      }
      sources = [];
      nextAt = 0;
    };
    const play = (b64: string) => {
      if (!playCtx) return;
      const bytes = fromB64(b64);
      const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
      const buf = playCtx.createBuffer(1, pcm.length, 24000);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
      const src = playCtx.createBufferSource();
      src.buffer = buf;
      src.connect(analyser || playCtx.destination);
      const at = Math.max(playCtx.currentTime + 0.02, nextAt);
      src.start(at);
      nextAt = at + buf.duration;
      sources.push(src);
      setPhase('speaking');
      src.onended = () => {
        sources = sources.filter((s) => s !== src);
        if (!sources.length && alive) setPhase('listening');
      };
    };
    const tell = (text: string) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } }));
    };

    // The agent's progress, from the main window: a short update now and then, and its summary when it finishes.
    const offAgent = window.heq.onLive?.('live:agent', (u: AgentUpdate) => {
      const was = agent;
      agent = u;
      if (!handedOff) return;
      if (was?.running && !u.running) {
        handedOff = false;
        tell(`[تحديث من هجين] انتهى العمل. هذه خلاصته: ${u.final.slice(0, 1200)}`);
        return;
      }
      const latest = u.recent[u.recent.length - 1] || '';
      if (u.running && latest && latest !== lastProgress && Date.now() - lastProgressAt > 20000) {
        lastProgress = latest;
        lastProgressAt = Date.now();
        tell(`[تحديث من هجين] ما زال يعمل. آخر خطوة: ${latest}`);
      }
    });

    (async () => {
      const tok = await window.heq.liveToken?.(voice);
      if (!alive) return;
      if (!tok?.ok || !tok.token) {
        setPhase('error');
        setNote(tok?.error === 'voice_paid' ? 'هذه الشخصية للخطط المدفوعة. اختر شخصية مجانية أو رقِّ خطتك.' : tok?.error === 'insufficient_credits' ? 'رصيدك لا يكفي لبدء مكالمة.' : 'تعذّر بدء المكالمة. حاول مرة أخرى.');
        return;
      }
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null);
      if (!alive) return;
      if (!micStream) {
        setPhase('error');
        setNote('لم يُسمح بالوصول إلى الميكروفون.');
        return;
      }
      playCtx = new AudioContext({ sampleRate: 24000 });
      analyser = playCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.connect(playCtx.destination);
      const meterBuf = new Float32Array(analyser.fftSize);
      const meter = () => {
        analyser!.getFloatTimeDomainData(meterBuf);
        let sum = 0;
        for (let i = 0; i < meterBuf.length; i++) sum += meterBuf[i] * meterBuf[i];
        levelRef.current = Math.min(1, Math.sqrt(sum / meterBuf.length) * 4);
        meterRaf = requestAnimationFrame(meter);
      };
      meterRaf = requestAnimationFrame(meter);
      micCtx = new AudioContext({ sampleRate: 16000 });
      ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tok.token)}`);
      wsRef.current = ws;
      ws.onopen = () =>
        ws!.send(
          JSON.stringify({
            setup: {
              model: tok.model,
              generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
              systemInstruction: { parts: [{ text: SYSTEM }] },
              tools: TOOLS,
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
          })
        );
      ws.onmessage = async (ev) => {
        const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : await (ev.data as Blob).text());
        if (msg.setupComplete) {
          setPhase('listening');
          const src = micCtx!.createMediaStreamSource(micStream!);
          proc = micCtx!.createScriptProcessor(2048, 1, 1);
          src.connect(proc);
          proc.connect(micCtx!.destination);
          proc.onaudioprocess = (e) => {
            if (mutedRef.current || ws?.readyState !== WebSocket.OPEN) return;
            const f = e.inputBuffer.getChannelData(0);
            const pcm = new Int16Array(f.length);
            for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
            ws.send(JSON.stringify({ realtimeInput: { audio: { data: toB64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
          };
          return;
        }
        for (const call of msg.toolCall?.functionCalls || []) {
          if (call.name === 'give_task' && call.args?.task) {
            handedOff = true;
            lastProgressAt = Date.now();
            window.heq.liveTask?.(String(call.args.task));
          } else if (call.name === 'stop_task') {
            handedOff = false;
            window.heq.liveStopAgent?.();
          }
          ws?.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: call.id, name: call.name, response: { result: call.name === 'give_task' ? 'استلم هجين المهمة وبدأ العمل' : 'تم الإيقاف', scheduling: 'SILENT' } }] } }));
        }
        const sc = msg.serverContent;
        if (!sc) return;
        window.clearTimeout(clear.current);
        if (sc.interrupted) {
          stopPlayback();
          setPhase('listening');
          setSaid('');
        }
        if (sc.inputTranscription?.text) setHeard((h) => (h + sc.inputTranscription.text).slice(-160));
        if (sc.outputTranscription?.text) {
          setHeard('');
          setSaid((s) => (s + sc.outputTranscription.text).slice(-220));
        }
        for (const p of sc.modelTurn?.parts || []) if (p.inlineData?.data) play(p.inlineData.data);
        if (sc.turnComplete) {
          clear.current = window.setTimeout(() => {
            setSaid('');
            setHeard('');
          }, 7000);
        }
      };
      ws.onclose = () => {
        if (alive) {
          setPhase('ended');
          setNote('انتهت المكالمة.');
        }
      };
      ws.onerror = () => {
        if (alive) {
          setPhase('error');
          setNote('انقطع الاتصال.');
        }
      };
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(meterRaf);
      offAgent?.();
      stopPlayback();
      try {
        proc?.disconnect();
      } catch {}
      micStream?.getTracks().forEach((t) => t.stop());
      void micCtx?.close().catch(() => {});
      void playCtx?.close().catch(() => {});
      try {
        ws?.close();
      } catch {}
    };
  }, [voice]);

  const artState = phase === 'speaking' ? 'speaking' : phase === 'listening' ? 'listening' : phase === 'connecting' ? 'thinking' : 'idle';

  return (
    <div className="lv-root" dir="rtl">
      <div className="lv-drag" title="اسحب هجين لأي مكان">
        <PersonaArt id={voice} size={160} state={artState} level={levelRef} />
      </div>
      <div className="lv-words" aria-live="polite">
        {said ? <p className="lv-said">{said}</p> : heard ? <p className="lv-heard">{heard}</p> : note ? <p className="lv-note">{note}</p> : phase === 'connecting' ? <p className="lv-note">…</p> : null}
      </div>
      <div className="lv-controls">
        <span className="lv-name">{persona.nameAr}</span>
        <button type="button" className={`lv-btn ${muted ? 'on' : ''}`} onClick={() => setMuted((m) => !m)} aria-label={muted ? 'شغّل الميكروفون' : 'اكتم الميكروفون'} title={muted ? 'شغّل الميكروفون' : 'اكتم الميكروفون'}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3" />{muted && <path d="M4 4l16 16" />}</svg>
        </button>
        <button type="button" className="lv-btn" onClick={() => window.heq.liveShowApp?.()} aria-label="افتح HEQ Run" title="افتح HEQ Run">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v12H4zM8 21h8" /></svg>
        </button>
        <button type="button" className="lv-btn lv-end" onClick={() => window.heq.liveClose?.()} aria-label="أنهِ المكالمة" title="أنهِ المكالمة">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
