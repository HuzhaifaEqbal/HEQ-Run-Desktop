import { useEffect, useMemo, useRef, useState } from 'react';

type Usage = { plan: string; limit: number; used: number; remaining: number; bonus: number };
type Status = { signedIn: boolean; user?: { email: string; name?: string }; usage?: Usage; motionReady?: boolean };
type FileItem = { path: string; bytes: number };
type Project = { dir: string; name: string; files: FileItem[] };
type Step =
  | { kind: 'user'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'tool'; id: string; name: string; args: Record<string, unknown>; state: 'running' | 'done' | 'failed'; progress?: number; detail?: string }
  | { kind: 'error'; text: string };

declare global {
  interface Window {
    heq: {
      status: () => Promise<Status>;
      signIn: () => Promise<{ code: string }>;
      signOut: () => Promise<Status>;
      project: () => Promise<Project>;
      chooseProject: () => Promise<Project>;
      reveal: (relative: string) => Promise<void>;
      send: (text: string) => Promise<void>;
      reset: () => Promise<void>;
      onAuth: (listener: (status: Status) => void) => void;
      onAgent: (listener: (event: any) => void) => void;
    };
  }
}

const TOOL_NAMES: Record<string, string> = {
  list_project_files: 'يشوف ملفات المشروع',
  read_file: 'يقرأ ملف',
  write_file: 'يكتب ملف',
  plan_video: 'يخطط الفيديو',
  render_video: 'يرندر الفيديو على جهازك',
};

// Daily credits start again at midnight UTC, the same day boundary the server counts by.
function untilRenewal(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const minutes = Math.max(0, Math.round((next.getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
}

function SignIn({ onCode }: { onCode: (code: string) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  return (
    <div className="signin">
      <div className="logo">HEQ Run</div>
      <p>اعمل فيديوهاتك على جهازك. الدخول بحساب HEQ Run تبعك.</p>
      {code ? (
        <>
          <p className="muted">فتحنا الموقع بالمتصفح. تأكد إن الرمز نفسه، واضغط السماح:</p>
          <div className="code">{code}</div>
          <p className="muted">ناطرين الموافقة…</p>
        </>
      ) : (
        <button
          className="primary"
          onClick={() =>
            window.heq
              .signIn()
              .then((result) => {
                setCode(result.code);
                onCode(result.code);
              })
              .catch(() => setError('ما قدرنا نوصل للسيرفر. جرب كمان مرة.'))
          }
        >
          الدخول من الموقع
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function ToolStep({ step }: { step: Extract<Step, { kind: 'tool' }> }) {
  const [open, setOpen] = useState(false);
  const label = TOOL_NAMES[step.name] || step.name;
  const target = (step.args.path || step.args.spec || step.args.name || '') as string;
  return (
    <div className={`tool ${step.state}`}>
      <button className="tool-head" onClick={() => setOpen(!open)}>
        <span className="dot" />
        <span>{label}</span>
        {target && <code>{target}</code>}
        {step.state === 'running' && step.progress !== undefined && <span className="pct">{Math.round(step.progress * 100)}%</span>}
      </button>
      {step.state === 'running' && step.progress !== undefined && (
        <div className="bar small">
          <div style={{ width: `${step.progress * 100}%` }} />
        </div>
      )}
      {open && <pre>{JSON.stringify(step.args, null, 2)}{step.detail ? `\n\n${step.detail}` : ''}</pre>}
    </div>
  );
}

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [session, setSession] = useState({ input: 0, output: 0, credits: 0 });
  const [video, setVideo] = useState('');
  const [now, setNow] = useState(Date.now());
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.heq.status().then(setStatus);
    window.heq.project().then(setProject);
    window.heq.onAuth(setStatus);
    window.heq.onAgent((event) => {
      if (event.type === 'text') setSteps((list) => [...list, { kind: 'text', text: event.text }]);
      if (event.type === 'tool') setSteps((list) => [...list, { kind: 'tool', id: event.id, name: event.name, args: event.args, state: 'running' }]);
      const patch = (id: string, change: Partial<Extract<Step, { kind: 'tool' }>>) =>
        setSteps((list) => list.map((step) => (step.kind === 'tool' && step.id === id ? { ...step, ...change } : step)));
      if (event.type === 'progress') patch(event.id, { progress: event.progress });
      if (event.type === 'tool_done') {
        patch(event.id, { state: 'done', progress: undefined, detail: JSON.stringify(event.result, null, 2).slice(0, 2000) });
        if (event.result?.video) setVideo(`${event.result.video}?t=${Date.now()}`);
      }
      if (event.type === 'tool_failed') patch(event.id, { state: 'failed', detail: event.error });
      if (event.type === 'usage') {
        setSession((total) => ({ input: total.input + event.usage.input, output: total.output + event.usage.output, credits: total.credits + event.usage.credits }));
        setStatus((current) => (current ? { ...current, usage: event.balance } : current));
      }
      if (event.type === 'done' || event.type === 'error') {
        setBusy(false);
        setProject(event.project);
        if (event.type === 'error')
          setSteps((list) => [...list, { kind: 'error', text: event.error === 'credits' ? 'خلص رصيدك لليوم. بيرجع يتجدد بعد منتصف الليل.' : event.error }]);
      }
    });
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [steps]);

  // Opening a project shows its newest render straight away.
  useEffect(() => {
    const latest = (project?.files || []).filter((file) => file.path.endsWith('.mp4')).pop();
    setVideo((current) => current || (latest ? `${latest.path}?t=${Date.now()}` : ''));
  }, [project]);

  const usage = status?.usage;
  const total = usage ? usage.limit + usage.bonus : 0;
  const left = usage ? usage.remaining + usage.bonus : 0;
  const videos = useMemo(() => (project?.files || []).filter((file) => file.path.endsWith('.mp4')), [project]);

  if (!status) return <div className="center muted">…</div>;
  if (!status.signedIn) return <SignIn onCode={() => undefined} />;

  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setSteps((list) => [...list, { kind: 'user', text }]);
    window.heq.send(text);
  };

  return (
    <div className="app">
      <aside className="side">
        <div className="logo small">HEQ Run</div>
        <div className="project">
          <div className="label">المشروع</div>
          <button className="ghost" onClick={() => window.heq.chooseProject().then((p) => (setProject(p), setSteps([]), setVideo('')))}>
            {project?.name || '…'}
          </button>
        </div>
        <div className="files">
          {(project?.files || []).map((file) => (
            <button key={file.path} className="file" onClick={() => (file.path.endsWith('.mp4') ? setVideo(`${file.path}?t=${Date.now()}`) : window.heq.reveal(file.path))}>
              {file.path}
            </button>
          ))}
          {!project?.files.length && <p className="muted">المشروع فاضي. اطلب أول فيديو من المحادثة.</p>}
        </div>
        <div className="account">
          <span className="muted">{status.user?.email}</span>
          <button className="link" onClick={() => window.heq.signOut().then(setStatus)}>
            خروج
          </button>
        </div>
      </aside>

      <main className="chat">
        <header className="usage">
          <div className="usage-row">
            <span>
              الرصيد: <b>{left}</b> من {total}
            </span>
            <span className="muted">يتجدد بعد {untilRenewal(now)}</span>
            <span className="muted">
              هالجلسة: {session.input + session.output} توكن · {session.credits} رصيد
            </span>
          </div>
          <div className="bar">
            <div style={{ width: `${total ? (left / total) * 100 : 0}%` }} />
          </div>
        </header>

        <div className="steps">
          {!steps.length && (
            <div className="hello">
              <h2>شو بدك نعمل اليوم؟</h2>
              <p className="muted">احكيلي فكرة الفيديو، وأنا بخطط وبرندره على جهازك. كل خطوة بتشوفها هون.</p>
              {status.motionReady === false && <p className="error">محرك الرندر مش موجود على هالجهاز.</p>}
            </div>
          )}
          {steps.map((step, index) =>
            step.kind === 'tool' ? (
              <ToolStep key={step.id} step={step} />
            ) : (
              <div key={index} className={`msg ${step.kind}`}>
                {step.text}
              </div>
            )
          )}
          {busy && <div className="thinking">عم يشتغل…</div>}
          <div ref={end} />
        </div>

        <footer className="composer">
          <textarea
            value={input}
            placeholder="مثلاً: فيديو 30 ثانية عن فضل الصبر"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
          />
          <button className="primary" disabled={busy || !input.trim()} onClick={send}>
            إرسال
          </button>
        </footer>
      </main>

      <section className="preview">
        <div className="label">المعاينة</div>
        {video ? <video key={video} src={`heq-file://project/${video}`} controls autoPlay /> : <div className="empty muted">الفيديو بيظهر هون بعد الرندر</div>}
        {videos.length > 0 && (
          <div className="renders">
            {videos.map((file) => (
              <button key={file.path} className="file" onClick={() => window.heq.reveal(file.path)}>
                افتح مكان {file.path.split('/').pop()}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
