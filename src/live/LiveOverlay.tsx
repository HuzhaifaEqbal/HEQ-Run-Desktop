import React, { useEffect, useRef, useState } from 'react';
import { PersonaArt } from './PersonaArt';
import { personaById } from './personas';
import './live.css';

// The floating live window: Hajeen alone on the screen (transparent, always on top, dragged anywhere, even outside
// the app), his words written under him. It runs the Gemini Live session: the user's voice streams in, his voice
// streams out, the user can interrupt him at any moment, and any work is handed to the agent in the main window.

type AgentUpdate = { running: boolean; runId?: number; task: string; recent: string[]; final: string; error?: string; failed?: string[] };

const SYSTEM = `أنت هجين، مساعد HEQ Run على كمبيوتر المستخدم، في مكالمة صوتية مباشرة معه.
- تحدّث بالعربية بلهجة المستخدم، بجمل قصيرة ودودة، كأنك صديق يساعده.
- عندما يطلب عملاً (موقع، فيديو، كود، ملفات، فتح تطبيق، كتابة، إيميل، أي مهمة على جهازه): لا تنفّذه بنفسك ولا تخترع نتيجته. استدعِ give_task بالمهمة كاملة وواضحة بكلمات المستخدم نفسها وبلغته، ثم قل جملة قصيرة أنك بدأت، وأكمل الحديث معه.
- قاعدة الصدق: لا تقل أبداً إن شيئاً تمّ (فُتح، كُتب، حُفظ، أُرسل، ردّ أحد) قبل أن تصلك رسالة [تحديث من هجين] تقول ذلك صراحة. إذا قال التحديث إن خطأ حصل أو إن خطوة فشلت، قل للمستخدم بصراحة إنها لم تتم ولماذا، واسأله إذا يحاول مرة ثانية. لا تخمّن ولا تجمّل النتيجة.
- إذا طلب إيقاف العمل الجاري، استدعِ stop_task.
- الرسائل التي تبدأ بـ [تحديث من هجين] هي تقدّم العمل: لخّصها للمستخدم بجملة واحدة طبيعية، ولا تقرأها حرفياً.
- إذا قاطعك المستخدم، توقّف واسمعه. لا تكرّر الكلام.
- الرسائل التي تبدأ بـ [إذن مطلوب] تعني أن العمل ينتظر موافقة المستخدم: اسأله بجملة قصيرة واضحة عمّا سيحدث بالضبط، ثم استدعِ answer_permission بحسب جوابه هو. لا تجب عنه أبداً.
- الرسائل التي تبدأ بـ [إيميل جاهز] فيها إيميل حضّره العمل: اقرأ للمستخدم لمين وعن شو وملخص النص بجملتين، واسأله إذا يبعته. إذا قال ابعته استدعِ answer_email بـ send=true، وإذا بدّه يعدّل قله يعدّله بالتطبيق أو قلّي شو بدك تغيّر.
- لا تخترع آيات أو أحاديث، ولا تتحدث باسم نبي أو صحابي.
- إذا سُئلت من صنعك أو دربك، قل ببساطة: «أنا هجين، مساعد منصة HEQ. مبني على نماذج Google، وفريق HEQ بنى المنصة والأدوات اللي بشتغل فيها.» فريق HEQ لم يدرّبك، فلا تقل ذلك. و«هجين» يعني الجمع بين أكثر من خدمة لهدف واحد.`;

// The voice the user chose is a man's or a woman's: Hajeen speaks of himself (or herself) in the matching Arabic form.
const voiceNote = (p: { nameAr: string; gender: 'm' | 'f'; traitAr: string }) =>
  p.gender === 'f'
    ? `- صوتك الآن صوت أنثى (شخصية «${p.nameAr}»: ${p.traitAr}). تحدّثي عن نفسك دائماً بصيغة المؤنث: «أنا جاهزة»، «بدأتُ»، «سأرسلها لكِ»، «فهمتُ عليك». اسمك ما زال هجين.`
    : `- صوتك الآن صوت ذكر (شخصية «${p.nameAr}»: ${p.traitAr}). تحدّث عن نفسك بصيغة المذكر: «أنا جاهز»، «بدأتُ».`;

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
      {
        name: 'answer_permission',
        description:
          "Answers the permission the agent is waiting for (a message starting with [إذن مطلوب]), with the user's own spoken answer. Call it only after the user clearly says yes or no.",
        parameters: {
          type: 'OBJECT',
          properties: {
            allow: { type: 'BOOLEAN', description: 'true if the user allowed it, false if they refused.' },
            always: { type: 'BOOLEAN', description: 'true only if the user said to always allow this kind of thing.' },
          },
          required: ['allow'],
        },
        behavior: 'NON_BLOCKING',
      },
      {
        name: 'answer_email',
        description:
          'Sends or cancels the email the agent prepared (a message starting with [إيميل جاهز]), with the user\'s own spoken answer after you read them its summary. Changes to the text are made in the app, not here.',
        parameters: { type: 'OBJECT', properties: { send: { type: 'BOOLEAN', description: 'true only if the user clearly said to send it.' } }, required: ['send'] },
        behavior: 'NON_BLOCKING',
      },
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

type LiveEmail = { id: string; to: string; subject: string; body: string };
type PendingPermission = { id: string; command: string; risk: string; open?: { kind: string; kindName: string; label: string } };

type Phase = 'connecting' | 'listening' | 'speaking' | 'ended' | 'error';

// The words under Hajeen show one sentence at a time (the one being said now), never the whole conversation.
const lastSentence = (text: string) => {
  const parts = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?؟…])\s+/)
    .filter(Boolean);
  let s = parts[parts.length - 1] || '';
  if (s.length < 4 && parts.length > 1) s = parts[parts.length - 2];
  if (s.length > 150) {
    const cut = s.slice(-150);
    s = '…' + cut.slice(cut.indexOf(' ') + 1);
  }
  return s;
};
// Glues a new transcription piece to what came before, with a space where the model left none between sentences.
const join = (buf: string, piece: string) => (buf && /[.!?؟…,،]$/.test(buf) && !/^\s/.test(piece) ? `${buf} ${piece}` : buf + piece);

// Why a call closed, in words the user understands (Google's own reason is kept, short, for us to read in reports).
const closeNote = (code: number, reason: string) => {
  const r = reason.toLowerCase();
  if (/quota|resource_exhausted|billing/.test(r)) return 'خدمة الصوت مشغولة الآن. جرّب بعد قليل.';
  if (/expire|token|auth|permission|unauth/.test(r)) return 'انتهت صلاحية جلسة المكالمة. ابدأ مكالمة جديدة.';
  if (/deadline|duration|session.*(limit|end)|too long/.test(r)) return 'وصلت المكالمة لحدّها الأقصى. ابدأ مكالمة جديدة.';
  if (code === 1006) return 'انقطع الاتصال بالإنترنت.';
  return 'انتهت المكالمة.';
};

export function LiveOverlay({ voice }: { voice: string }) {
  const persona = personaById(voice);
  const [phase, setPhase] = useState<Phase>('connecting');
  const [said, setSaid] = useState(''); // Hajeen's words now
  const [heard, setHeard] = useState(''); // the user's words now
  const [note, setNote] = useState('');
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState<PendingPermission | null>(null);
  const pendingRef = useRef<PendingPermission | null>(null);
  const [email, setEmail] = useState<LiveEmail | null>(null);
  const emailRef = useRef<LiveEmail | null>(null);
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
    let handoffRunId = 0; // the agent's run number when the task was handed over; a higher one finishing is ours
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
    // A permission the agent waits for: shown here with buttons, and Hajeen asks the user about it out loud.
    const offConfirm = window.heq.onLive?.('live:confirm', (req: PendingPermission) => {
      pendingRef.current = req;
      setPending(req);
      const what = req.open ? `يفتح ${req.open.kindName}: ${req.open.label}` : `يشغّل هذا الأمر على الجهاز: ${req.command}`;
      tell(`[إذن مطلوب] هجين بدّه ${what}. اسأل المستخدم إذا بيسمح.`);
    });
    const offConfirmDone = window.heq.onLive?.('live:confirmDone', ({ id }: { id: string }) => {
      if (pendingRef.current?.id === id) {
        pendingRef.current = null;
        setPending(null);
      }
    });
    // An email the agent prepared: shown here to send or cancel, and Hajeen reads its summary aloud.
    const offEmail = window.heq.onLive?.('live:email', (mail: LiveEmail) => {
      emailRef.current = mail;
      setEmail(mail);
      tell(`[إيميل جاهز] إلى: ${mail.to}. الموضوع: ${mail.subject}. النص: ${mail.body.slice(0, 900)}`);
    });
    const offEmailDone = window.heq.onLive?.('live:emailDone', ({ id, result }: { id: string; result: { sent?: boolean; error?: string } }) => {
      if (emailRef.current?.id !== id) return;
      emailRef.current = null;
      setEmail(null);
      tell(result?.sent ? '[تحديث من هجين] انبعت الإيميل.' : result?.error ? `[تحديث من هجين] ما انبعت الإيميل: ${result.error}` : '[تحديث من هجين] انلغى الإيميل.');
    });
    const offAgent = window.heq.onLive?.('live:agent', (u: AgentUpdate) => {
      const was = agent;
      agent = u;
      if (!handedOff) return;
      // The run started for this task has finished (even if it failed at once, before any "running" update).
      if (!u.running && ((u.runId ?? 0) > handoffRunId || was?.running)) {
        handedOff = false;
        const problems = [u.error ? `توقف العمل بخطأ: ${u.error}` : '', u.failed?.length ? `خطوات فشلت: ${u.failed.join('، ')}` : ''].filter(Boolean).join('. ');
        tell(
          problems
            ? `[تحديث من هجين] انتهى العمل لكن ما اكتمل. ${problems}. آخر ما كتبه هجين: ${u.final.slice(0, 600) || 'لا شيء'}. قل للمستخدم بصراحة ما الذي لم يتم.`
            : `[تحديث من هجين] انتهى العمل بنجاح. خلاصته كما كتبها هجين: ${u.final.slice(0, 1200)}`
        );
        return;
      }
      const latest = u.recent[u.recent.length - 1] || '';
      if (u.running && latest && latest !== lastProgress && Date.now() - lastProgressAt > 20000) {
        lastProgress = latest;
        lastProgressAt = Date.now();
        tell(`[تحديث من هجين] ما زال يعمل. آخر خطوة: ${latest}`);
      }
    });

    let minuteTimer = 0;
    let endTimer = 0;
    let saidBuf = ''; // everything Hajeen said in his current turn
    let heardBuf = ''; // everything the user said since Hajeen last spoke
    let modelTurnOpen = false;
    let userTurnOpen = false;
    // Hajeen's words arrive before his voice; each piece waits until the audio queued before it has played.
    let captionQueue: { at: number; text: string; reset: boolean }[] = [];
    const captionTimer = window.setInterval(() => {
      if (!playCtx || !captionQueue.length) return;
      const now = playCtx.currentTime;
      let changed = false;
      while (captionQueue.length && captionQueue[0].at <= now) {
        const item = captionQueue.shift()!;
        if (item.reset) saidBuf = '';
        saidBuf = join(saidBuf, item.text);
        changed = true;
      }
      if (changed) {
        setHeard('');
        setSaid(lastSentence(saidBuf));
      }
    }, 60);
    // While Hajeen speaks, his own voice from the speakers reaches the mic and he would answer himself. The mic
    // passes only when the user is clearly louder (a real interruption), and freely once he is quiet.
    let bargeFrames = 0;
    let bargeIn = false;

    // Ends the call on screen with the reason, then closes the floating window (the live button resets with it).
    const finish = (p: Phase, text: string) => {
      if (!alive) return;
      window.clearInterval(minuteTimer);
      const s = ws;
      ws = null;
      try {
        s?.close();
      } catch {}
      setPhase(p);
      setSaid('');
      setHeard('');
      setNote(text);
      window.clearTimeout(endTimer);
      endTimer = window.setTimeout(() => void window.heq.liveClose?.(), 6000);
    };

    // Opens a session with a fresh one-use token. If Google closes it before it is ready, it tries once more.
    const connect = async (attempt: number) => {
      const tok = await window.heq.liveToken?.(voice);
      if (!alive) return;
      if (!tok?.ok || !tok.token) {
        return finish(
          'error',
          tok?.error === 'voice_paid'
            ? 'هذه الشخصية للخطط المدفوعة. اختر شخصية مجانية أو رقِّ خطتك.'
            : tok?.error === 'credits_exhausted'
              ? 'رصيدك لا يكفي لبدء مكالمة.'
              : tok?.error === 'offline'
                ? 'لا يوجد اتصال بالإنترنت.'
                : 'تعذّر بدء المكالمة. حاول مرة أخرى.'
        );
      }
      if (!micStream) {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null);
        if (!alive) return;
        if (!micStream) return finish('error', 'لم يُسمح بالوصول إلى الميكروفون.');
      }
      if (!playCtx) {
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
      }
      let ready = false;
      const sock = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tok.token)}`);
      ws = sock;
      wsRef.current = sock;
      sock.onopen = () =>
        sock.send(
          JSON.stringify({
            setup: {
              model: tok.model,
              generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
              systemInstruction: { parts: [{ text: `${SYSTEM}\n${voiceNote(persona)}` }] },
              tools: TOOLS,
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
          })
        );
      sock.onmessage = async (ev) => {
        if (ws !== sock) return;
        const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : await (ev.data as Blob).text());
        if (msg.setupComplete) {
          ready = true;
          setPhase('listening');
          setNote('');
          setSaid('');
          if (!proc) {
            const src = micCtx!.createMediaStreamSource(micStream!);
            proc = micCtx!.createScriptProcessor(2048, 1, 1);
            src.connect(proc);
            proc.connect(micCtx!.destination);
            proc.onaudioprocess = (e) => {
              if (mutedRef.current || ws?.readyState !== WebSocket.OPEN) return;
              const f = e.inputBuffer.getChannelData(0);
              if (!sources.length) {
                bargeIn = false;
                bargeFrames = 0;
              } else if (!bargeIn) {
                let sum = 0;
                for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
                bargeFrames = Math.sqrt(sum / f.length) > 0.05 ? bargeFrames + 1 : 0;
                if (bargeFrames < 2) return;
                bargeIn = true;
              }
              const pcm = new Int16Array(f.length);
              for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
              ws.send(JSON.stringify({ realtimeInput: { audio: { data: toB64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
            };
          }
          // The first minute came with the call; each further minute is paid as it starts.
          window.clearInterval(minuteTimer);
          minuteTimer = window.setInterval(async () => {
            const r = await window.heq.liveMinute?.();
            if (r && !r.ok && r.status === 402) finish('ended', 'خلص رصيدك، فانتهت المكالمة.');
          }, 60000);
          return;
        }
        for (const call of msg.toolCall?.functionCalls || []) {
          if (call.name === 'give_task' && call.args?.task) {
            handedOff = true;
            handoffRunId = agent?.runId ?? 0;
            lastProgressAt = Date.now();
            window.heq.liveTask?.(String(call.args.task));
          } else if (call.name === 'stop_task') {
            handedOff = false;
            window.heq.liveStopAgent?.();
          }
          let result =
            call.name === 'give_task'
              ? 'بدأ هجين العمل ولم ينتهِ بعد. قل فقط إنك بدأت، ولا تقل إنه تمّ أو نجح حتى تصلك رسالة [تحديث من هجين] بالنتيجة.'
              : 'طُلب الإيقاف';
          if (call.name === 'answer_email') {
            const mail = emailRef.current;
            if (mail) {
              void window.heq.decideEmail?.(mail.id, { action: call.args?.send ? 'send' : 'cancel' });
              result = call.args?.send ? 'بدأ الإرسال ولم يتأكد بعد. لا تقل إنه انبعت حتى تصلك رسالة [تحديث من هجين] بذلك.' : 'تم الإلغاء';
            } else result = 'لا يوجد إيميل ينتظر الآن';
          }
          if (call.name === 'answer_permission') {
            const req = pendingRef.current;
            if (req) {
              void window.heq.confirmCommand?.(req.id, { action: call.args?.allow ? (call.args?.always ? 'always' : 'allow') : 'deny' });
              result = call.args?.allow ? 'تم السماح، والعمل مستمر' : 'تم الرفض';
            } else result = 'لا يوجد إذن ينتظر الآن';
          }
          ws?.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: call.id, name: call.name, response: { result, scheduling: 'SILENT' } }] } }));
        }
        const sc = msg.serverContent;
        if (!sc) return;
        window.clearTimeout(clear.current);
        if (sc.interrupted) {
          stopPlayback();
          setPhase('listening');
          saidBuf = '';
          captionQueue = [];
          modelTurnOpen = false;
          setSaid('');
        }
        if (sc.inputTranscription?.text) {
          if (!userTurnOpen) {
            heardBuf = '';
            userTurnOpen = true;
          }
          heardBuf = join(heardBuf, sc.inputTranscription.text);
          setSaid('');
          setHeard(lastSentence(heardBuf));
        }
        if (sc.outputTranscription?.text) {
          const reset = !modelTurnOpen;
          modelTurnOpen = true;
          userTurnOpen = false;
          captionQueue.push({ at: playCtx ? Math.max(nextAt, playCtx.currentTime) : 0, text: sc.outputTranscription.text, reset });
        }
        for (const p of sc.modelTurn?.parts || []) if (p.inlineData?.data) play(p.inlineData.data);
        if (sc.turnComplete) {
          modelTurnOpen = false;
          // Clear the words a few seconds after his voice finishes (not after the text, which comes earlier).
          const left = playCtx ? Math.max(0, nextAt - playCtx.currentTime) : 0;
          clear.current = window.setTimeout(() => {
            setSaid('');
            setHeard('');
          }, left * 1000 + 5000);
        }
      };
      // An error is always followed by close, which carries Google's reason.
      sock.onclose = (e) => {
        if (!alive || ws !== sock) return;
        console.warn('live call closed', e.code, e.reason);
        if (!ready && attempt === 0) {
          ws = null;
          void connect(1);
          return;
        }
        finish('ended', closeNote(e.code, String(e.reason || '')));
      };
    };
    void connect(0);

    return () => {
      alive = false;
      window.clearInterval(minuteTimer);
      window.clearInterval(captionTimer);
      window.clearTimeout(endTimer);
      cancelAnimationFrame(meterRaf);
      offAgent?.();
      offConfirm?.();
      offConfirmDone?.();
      offEmail?.();
      offEmailDone?.();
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
      {email && (
        <div className="lv-perm" role="dialog" aria-label="إيميل جاهز">
          <p className="lv-perm-text" dir="auto">{email.subject || 'إيميل جاهز'}</p>
          <p className="lv-perm-what" dir="ltr">{email.to}</p>
          <p className="lv-mail-body" dir="auto">{email.body}</p>
          <div className="lv-perm-actions">
            <button type="button" className="lv-btn lv-ok" onClick={() => void window.heq.decideEmail?.(email.id, { action: 'send' })} aria-label="إرسال" title="إرسال">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
            </button>
            <button type="button" className="lv-btn" onClick={() => window.heq.liveShowApp?.()} aria-label="عدّله بالتطبيق" title="عدّله بالتطبيق">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
            </button>
            <button type="button" className="lv-btn lv-end" onClick={() => void window.heq.decideEmail?.(email.id, { action: 'cancel' })} aria-label="إلغاء" title="إلغاء">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
      )}
      {pending && (
        <div className="lv-perm" role="dialog" aria-label="إذن مطلوب">
          <p className="lv-perm-text">{pending.open ? `يفتح ${pending.open.kindName}` : 'يشغّل أمراً على الجهاز'}</p>
          <p className="lv-perm-what" dir="auto">{pending.open ? pending.open.label : pending.command}</p>
          <div className="lv-perm-actions">
            <button type="button" className="lv-btn lv-ok" onClick={() => void window.heq.confirmCommand?.(pending.id, { action: 'allow' })} aria-label="اسمح هالمرة" title="اسمح هالمرة">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7" /></svg>
            </button>
            {pending.open && (
              <button type="button" className="lv-btn" onClick={() => void window.heq.confirmCommand?.(pending.id, { action: 'always' })} aria-label="اسمح دايماً" title="اسمح دايماً">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12l5 5L17 7M9 15l2 2L22 6" /></svg>
              </button>
            )}
            <button type="button" className="lv-btn lv-end" onClick={() => void window.heq.confirmCommand?.(pending.id, { action: 'deny' })} aria-label="لا" title="لا">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
      )}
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
