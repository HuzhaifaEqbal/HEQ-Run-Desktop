import { useCallback, useEffect, useRef, useState } from 'react';
import { CoreOrb } from './CoreOrb';

// Live voice mode: the user talks, a fast live model answers aloud in a sentence or two, hands real work to
// Hajeen (the agent) and stays in the conversation while Hajeen works, then tells the user what Hajeen did.
// Listening uses the local speech-to-text model (heq-ai-stt-lite) through window.heq.stt, with the server as fallback.

export type AgentStatus = { running: boolean; task: string; recent: string[]; final: string };
type LiveState = 'listening' | 'hearing' | 'thinking' | 'speaking' | 'error';
type Turn = { role: 'user' | 'model'; text: string };

type Props = {
  busy: boolean;
  getStatus: () => AgentStatus;
  dispatch: (task: string) => void;
  stopAgent: () => void;
  onClose: () => void;
};

const SPEECH_LEVEL = 0.035; // RMS above this = someone is talking (after the noise floor is learnt)
const END_SILENCE_MS = 900; // this much quiet ends an utterance
const MIN_SPEECH_MS = 350;
const MAX_UTTERANCE_MS = 15_000;

const LABELS: Record<LiveState, string> = {
  listening: 'عم اسمعك… احكي',
  hearing: 'عم اسمع…',
  thinking: 'لحظة…',
  speaking: 'هجين عم يحكي',
  error: 'صار خطأ، جرّب تحكي مرة تانية',
};

export function LiveVoice({ busy, getStatus, dispatch, stopAgent, onClose }: Props) {
  const [state, setState] = useState<LiveState>('listening');
  const [caption, setCaption] = useState('');
  const [heard, setHeard] = useState('');
  const stateRef = useRef<LiveState>('listening');
  const historyRef = useRef<Turn[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const closedRef = useRef(false);
  const busyRef = useRef(busy);
  const lastProgressRef = useRef(0);
  // The parent's callbacks change on every render; keep the latest in a ref so the microphone is opened only once.
  const propsRef = useRef({ getStatus, dispatch, stopAgent });
  propsRef.current = { getStatus, dispatch, stopAgent };

  const go = (next: LiveState) => {
    stateRef.current = next;
    setState(next);
  };

  // Speaks with the server voice, or the system voice when it is unavailable. Listening pauses meanwhile (no echo).
  const speak = useCallback(async (text: string) => {
    if (!text.trim() || closedRef.current) return;
    go('speaking');
    setCaption(text);
    const res = await window.heq.tts?.({ text }).catch(() => null);
    await new Promise<void>((resolve) => {
      if (res?.ok && res.audioBase64) {
        const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => resolve();
        audio.onerror = () => resolve();
        void audio.play().catch(() => resolve());
      } else if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = /[؀-ۿ]/.test(text) ? 'ar-SA' : 'en-US';
        const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(u.lang.slice(0, 2)));
        if (voice) u.voice = voice;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        window.speechSynthesis.speak(u);
      } else resolve();
    });
    audioRef.current = null;
    if (!closedRef.current) go('listening');
  }, []);

  // One exchange with the live model.
  const talk = useCallback(
    async (event: 'utterance' | 'agent_done' | 'agent_progress', utterance = '') => {
      if (closedRef.current) return;
      const { getStatus, dispatch, stopAgent } = propsRef.current;
      const status = getStatus();
      if (event === 'utterance') historyRef.current.push({ role: 'user', text: utterance });
      go('thinking');
      const res = await window.heq.live?.({ event, utterance, history: historyRef.current.slice(-12), agent: status }).catch(() => null);
      if (closedRef.current) return;
      if (!res?.ok) {
        go('error');
        setCaption('ما قدرت أوصل للخدمة. جرّب كمان مرة.');
        setTimeout(() => !closedRef.current && go('listening'), 1800);
        return;
      }
      if (res.say) historyRef.current.push({ role: 'model', text: res.say });
      if (res.action === 'stop' && busyRef.current) stopAgent();
      if (res.action === 'dispatch' && res.task) {
        if (busyRef.current) historyRef.current.push({ role: 'model', text: '(هجين لسا مشغول بالمهمة الحالية؛ رح يبلّش بهي بعدها إذا طلبتها مرة تانية.)' });
        else dispatch(res.task);
      }
      if (res.say) await speak(res.say);
      else go('listening');
    },
    [speak]
  );

  // Microphone + voice activity detection: record from the first loud frame until ~0.9 s of quiet.
  useEffect(() => {
    closedRef.current = false;
    let raf = 0;
    let speechStart = 0;
    let lastLoud = 0;
    let floor = 0.01;
    let chunks: BlobPart[] = [];

    const finish = (rec: MediaRecorder) =>
      new Promise<Blob>((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType.split(';')[0] }));
        rec.stop();
      });

    const handleUtterance = async (blob: Blob) => {
      if (blob.size < 1500) return go('listening');
      go('thinking');
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = String(reader.result || '');
          resolve(raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : '');
        };
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
      const stt = base64 ? await window.heq.stt?.({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }).catch(() => null) : null;
      const text = stt?.ok ? String(stt.text || '').trim() : '';
      if (!text) return go('listening');
      setHeard(text);
      await talk('utterance', text);
    };

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (closedRef.current) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const ctx = new AudioContext();
        ctxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';

        const tick = () => {
          if (closedRef.current) return;
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rms = Math.sqrt(sum / buf.length);
          const now = performance.now();
          const listening = stateRef.current === 'listening' || stateRef.current === 'hearing';
          if (!recRef.current) floor = floor * 0.98 + Math.min(rms, 0.05) * 0.02; // learn the room noise
          const loud = rms > Math.max(SPEECH_LEVEL, floor * 3);
          if (listening && loud && !recRef.current) {
            chunks = [];
            const rec = new MediaRecorder(stream, { mimeType: mime });
            rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
            rec.start(200);
            recRef.current = rec;
            speechStart = now;
            lastLoud = now;
            go('hearing');
          } else if (recRef.current) {
            if (loud) lastLoud = now;
            const quietFor = now - lastLoud;
            const long = now - speechStart > MAX_UTTERANCE_MS;
            if (quietFor > END_SILENCE_MS || long) {
              const rec = recRef.current;
              recRef.current = null;
              const spoke = lastLoud - speechStart;
              void finish(rec).then((blob) => (spoke >= MIN_SPEECH_MS ? handleUtterance(blob) : go('listening')));
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        go('error');
        setCaption('ما قدرت افتح الميكروفون. تأكد من صلاحية الصوت.');
      }
    })();

    return () => {
      closedRef.current = true;
      cancelAnimationFrame(raf);
      try {
        recRef.current?.stop();
      } catch {}
      recRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void ctxRef.current?.close().catch(() => undefined);
      audioRef.current?.pause();
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
  }, [talk]);

  // Hajeen finished (busy → idle): the live voice tells the user what was done.
  useEffect(() => {
    const was = busyRef.current;
    busyRef.current = busy;
    if (was && !busy && !closedRef.current) void talk('agent_done');
  }, [busy, talk]);

  // While Hajeen works, a short spoken update at most every 25 s, only when the user is not talking.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => {
      if (closedRef.current || stateRef.current !== 'listening') return;
      if (Date.now() - lastProgressRef.current < 25_000) return;
      lastProgressRef.current = Date.now();
      void talk('agent_progress');
    }, 5_000);
    return () => clearInterval(timer);
  }, [busy, talk]);

  const orbMode = state === 'speaking' ? 'generating' : state === 'thinking' ? 'thinking' : 'listening';
  return (
    <div className={`live-voice ${state}`} role="dialog" aria-label="المحادثة المباشرة مع هجين">
      <div className="live-orb">
        <CoreOrb mode={orbMode} size={64} />
      </div>
      <div className="live-body">
        <div className="live-state">
          <span className="live-dot" />
          {LABELS[state]}
          {busy && <span className="live-agent">· هجين عم يشتغل</span>}
        </div>
        {heard && <div className="live-heard">«{heard}»</div>}
        {caption && <div className="live-caption">{caption}</div>}
      </div>
      <button type="button" className="live-end" onClick={onClose} title="إنهاء المحادثة المباشرة">
        إنهاء
      </button>
    </div>
  );
}
