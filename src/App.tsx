import { useEffect, useMemo, useRef, useState } from 'react';

type Usage = { plan: string; limit: number; used: number; remaining: number; bonus: number };
type Status = { signedIn: boolean; user?: { email: string; name?: string }; usage?: Usage; motionReady?: boolean };
type FileItem = { path: string; bytes: number };
type Project = { dir: string; name: string; files: FileItem[] };
type ModelId = 'lite' | 'ultra';
type PlanRow = { id: string; dailyCredits: number; priceUsd: number; ultra: boolean; context: number; session: number };
type Models = { models: { id: ModelId; name: string; available: boolean }[]; limits: { context: number; session: number }; plans: PlanRow[]; plan: string };
type Meter = { used: number; limit: number };
type Step =
  | { kind: 'user'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'notice'; text: string }
  | { kind: 'tool'; id: string; name: string; args: Record<string, unknown>; state: 'running' | 'done' | 'failed'; progress?: number; error?: string; detail?: string }
  | { kind: 'stop'; text: string };

declare global {
  interface Window {
    heq: {
      status: () => Promise<Status>;
      signIn: () => Promise<{ code: string }>;
      signOut: () => Promise<Status>;
      project: () => Promise<Project>;
      chooseProject: () => Promise<Project>;
      reveal: (relative: string) => Promise<void>;
      models: () => Promise<Models | null>;
      send: (text: string, model: ModelId) => Promise<void>;
      reset: () => Promise<void>;
      onAuth: (listener: (status: Status) => void) => void;
      onAgent: (listener: (event: any) => void) => void;
    };
  }
}

const TOOL_NAMES: Record<string, string> = {
  list_project_files: 'عم شوف ملفات المشروع',
  read_file: 'عم اقرأ ملف',
  write_file: 'عم اكتب ملف',
  plan_video: 'عم خطط الفيديو',
  render_video: 'عم رندر الفيديو على جهازك',
};
const PLAN_NAMES: Record<string, string> = { free: 'مجاني', pro: 'Pro', studio: 'Studio', owner: 'المالك' };

const tokens = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`);

// Daily credits start again at midnight UTC, the same day boundary the server counts by.
function untilRenewal(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const minutes = Math.max(0, Math.round((next.getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
}

const Mark = ({ size = 26 }: { size?: number }) => <img src="./logo-mark.png" width={size} height={size} alt="" style={{ transform: 'scale(1.35)' }} />;

// `left` meters warn when little remains; spending meters warn when nearly full.
function Bar({ label, value, limit, hint, left = false }: { label: string; value: number; limit: number; hint?: string; left?: boolean }) {
  const share = limit ? Math.min(1, value / limit) : 0;
  const warn = left ? share < 0.15 : share > 0.85;
  return (
    <div className="meter">
      <div className="meter-row">
        <span>{label}</span>
        <span className="muted" dir="ltr">
          {hint}
        </span>
      </div>
      <div className={`bar ${warn ? 'warn' : ''}`}>
        <div style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}

function SignIn() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  return (
    <div className="signin">
      <div className="glass card">
        <div className="brand big">
          <Mark size={40} />
          <span>HEQ Run</span>
        </div>
        <h1>
          اعمل فيديوهاتك <span className="gradient">على جهازك</span>
        </h1>
        <p className="muted">الدخول بنفس حساب HEQ Run تبع الموقع.</p>
        {code ? (
          <>
            <p className="muted">فتحنا الموقع بالمتصفح. تأكد إن الرمز نفسه، واضغط السماح:</p>
            <div className="code">{code}</div>
            <p className="muted small">ناطرين الموافقة…</p>
          </>
        ) : (
          <button
            className="btn-primary"
            onClick={() =>
              window.heq
                .signIn()
                .then((result) => setCode(result.code))
                .catch(() => setError('ما قدرت أوصل للسيرفر. تأكد إن النت شغال وجرب كمان مرة.'))
            }
          >
            الدخول من الموقع
          </button>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

function ToolStep({ step }: { step: Extract<Step, { kind: 'tool' }> }) {
  const [open, setOpen] = useState(false);
  const target = (step.args.path || step.args.spec || step.args.name || '') as string;
  return (
    <div className={`tool ${step.state}`}>
      <button className="tool-head" onClick={() => setOpen(!open)}>
        <span className="dot" />
        <span>{TOOL_NAMES[step.name] || step.name}</span>
        {target && <code>{target}</code>}
        {step.state === 'running' && step.progress !== undefined && <span className="pct">{Math.round(step.progress * 100)}%</span>}
        <span className="chev">{open ? '−' : '+'}</span>
      </button>
      {step.state === 'running' && step.progress !== undefined && (
        <div className="bar thin">
          <div style={{ width: `${step.progress * 100}%` }} />
        </div>
      )}
      {step.state === 'failed' && <p className="tool-error">{step.error}</p>}
      {open && (
        <pre>
          {JSON.stringify(step.args, null, 2)}
          {step.detail ? `\n\n${step.detail}` : ''}
        </pre>
      )}
    </div>
  );
}

function Plans({ models, back }: { models: Models | null; back: () => void }) {
  return (
    <div className="page">
      <button className="btn-ghost" onClick={back}>
        → رجوع للمحادثة
      </button>
      <h1>الخطط</h1>
      <p className="muted">كل خطة إلها رصيد يومي، وذاكرة للمحادثة، وحد لاستهلاك كل محادثة. الرندر على جهازك ببلاش دايماً.</p>
      <div className="plans">
        {(models?.plans || []).map((plan) => (
          <div key={plan.id} className={`glass plan ${models?.plan === plan.id ? 'current' : ''}`}>
            <div className="plan-name">{PLAN_NAMES[plan.id] || plan.id}</div>
            <div className="plan-price">{plan.priceUsd ? `$${plan.priceUsd} بالشهر` : 'ببلاش'}</div>
            <ul>
              <li>{plan.dailyCredits} رصيد كل يوم</li>
              <li>ذاكرة المحادثة: {tokens(plan.context)} توكن</li>
              <li>حد كل محادثة: {tokens(plan.session)} توكن</li>
              <li>HEQ Lite {plan.ultra ? '+ HEQ Ultra' : 'بس'}</li>
            </ul>
            {models?.plan === plan.id ? <span className="tag">خطتك الحالية</span> : plan.priceUsd > 0 && <span className="tag soft">الاشتراك بيفتح قريباً</span>}
          </div>
        ))}
      </div>
      <div className="glass note">
        <b>HEQ Lite</b> سريع وخفيف، منيح لأغلب الفيديوهات. <b>HEQ Ultra</b> أقوى بالتخطيط والتعديلات الكبيرة، وبيصرف رصيد أكتر.
      </div>
    </div>
  );
}

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [models, setModels] = useState<Models | null>(null);
  const [model, setModel] = useState<ModelId>('lite');
  const [page, setPage] = useState<'chat' | 'plans'>('chat');
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [context, setContext] = useState<Meter>({ used: 0, limit: 0 });
  const [session, setSession] = useState<Meter & { credits: number }>({ used: 0, limit: 0, credits: 0 });
  const [video, setVideo] = useState('');
  const [now, setNow] = useState(Date.now());
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.heq.status().then(setStatus);
    window.heq.project().then(setProject);
    window.heq.onAuth(setStatus);
    window.heq.onAgent((event) => {
      const patch = (id: string, change: Partial<Extract<Step, { kind: 'tool' }>>) =>
        setSteps((list) => list.map((step) => (step.kind === 'tool' && step.id === id ? { ...step, ...change } : step)));
      if (event.type === 'text') setSteps((list) => [...list, { kind: 'text', text: event.text }]);
      if (event.type === 'notice') setSteps((list) => [...list, { kind: 'notice', text: event.text }]);
      if (event.type === 'tool') setSteps((list) => [...list, { kind: 'tool', id: event.id, name: event.name, args: event.args, state: 'running' }]);
      if (event.type === 'progress') patch(event.id, { progress: event.progress });
      if (event.type === 'tool_done') {
        patch(event.id, { state: 'done', progress: undefined, detail: JSON.stringify(event.result, null, 2).slice(0, 2000) });
        if (event.result?.video) setVideo(`${event.result.video}?t=${Date.now()}`);
      }
      if (event.type === 'tool_failed') patch(event.id, { state: 'failed', progress: undefined, error: event.error, detail: event.detail });
      if (event.type === 'usage') {
        setContext(event.limits.context);
        setSession((total) => ({ ...event.limits.session, credits: total.credits + event.usage.credits }));
        setStatus((current) => (current ? { ...current, usage: event.balance } : current));
      }
      if (event.type === 'done' || event.type === 'error') {
        setBusy(false);
        setProject(event.project);
        if (event.type === 'error') setSteps((list) => [...list, { kind: 'stop', text: event.error }]);
      }
    });
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (status?.signedIn) window.heq.models().then(setModels);
  }, [status?.signedIn]);

  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [steps]);

  // Opening a project shows its newest render straight away.
  useEffect(() => {
    const latest = (project?.files || []).filter((file) => file.path.endsWith('.mp4')).pop();
    setVideo((current) => current || (latest ? `${latest.path}?t=${Date.now()}` : ''));
  }, [project]);

  const usage = status?.usage;
  const total = usage ? usage.limit + usage.bonus : 0;
  const left = usage ? usage.remaining + usage.bonus : 0;
  const limits = models?.limits;
  const videos = useMemo(() => (project?.files || []).filter((file) => file.path.endsWith('.mp4')), [project]);
  const ultraOpen = models?.models.find((item) => item.id === 'ultra')?.available;

  if (!status) return <div className="center muted">…</div>;
  if (!status.signedIn) return <SignIn />;

  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setSteps((list) => [...list, { kind: 'user', text }]);
    window.heq.send(text, model);
  };

  const newChat = () => {
    window.heq.reset();
    setSteps([]);
    setContext({ used: 0, limit: 0 });
    setSession({ used: 0, limit: 0, credits: 0 });
  };

  return (
    <div className="shell">
      <header className="top glass">
        <div className="brand">
          <Mark />
          <span>HEQ Run</span>
        </div>
        <nav className="track">
          <button className={page === 'chat' ? 'tab-raised' : ''} onClick={() => setPage('chat')}>
            المحادثة
          </button>
          <button className={page === 'plans' ? 'tab-raised' : ''} onClick={() => setPage('plans')}>
            الخطط
          </button>
        </nav>
        <div className="who">
          <span className="pill">{PLAN_NAMES[usage?.plan || 'free'] || usage?.plan}</span>
          <span className="muted">{status.user?.email}</span>
          <button className="link" onClick={() => window.heq.signOut().then(setStatus)}>
            خروج
          </button>
        </div>
      </header>

      {page === 'plans' ? (
        <Plans models={models} back={() => setPage('chat')} />
      ) : (
        <div className="app">
          <aside className="side glass">
            <div className="label">المشروع</div>
            <button className="btn-ghost project" onClick={() => window.heq.chooseProject().then((p) => (setProject(p), newChat(), setVideo('')))}>
              {project?.name || '…'}
            </button>
            <div className="files">
              {(project?.files || []).map((file) => (
                <button key={file.path} className="file" onClick={() => (file.path.endsWith('.mp4') ? setVideo(`${file.path}?t=${Date.now()}`) : window.heq.reveal(file.path))}>
                  {file.path}
                </button>
              ))}
              {!project?.files.length && <p className="muted small">المشروع فاضي. اطلب أول فيديو من المحادثة.</p>}
            </div>
            <div className="meters">
              <Bar label={`الرصيد: ${left} من ${total}`} value={left} limit={total} left />
              <p className="muted small renew">بيتجدد بعد {untilRenewal(now)}</p>
              <Bar
                label="ذاكرة المحادثة"
                value={context.used}
                limit={context.limit || limits?.context || 0}
                hint={`${tokens(context.used)} / ${tokens(context.limit || limits?.context || 0)}`}
              />
              <Bar
                label="استهلاك المحادثة"
                value={session.used}
                limit={session.limit || limits?.session || 0}
                hint={`${tokens(session.used)} / ${tokens(session.limit || limits?.session || 0)}`}
              />
              <p className="muted small renew">هالمحادثة صرفت {session.credits} رصيد</p>
            </div>
          </aside>

          <main className="chat">
            <div className="steps">
              {!steps.length && (
                <div className="hello">
                  <h2>
                    شو بدك <span className="gradient">نعمل اليوم؟</span>
                  </h2>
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

            <footer className="composer glass">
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
              <div className="composer-row">
                <div className="track small">
                  <button className={model === 'lite' ? 'tab-raised' : ''} onClick={() => setModel('lite')}>
                    HEQ Lite
                  </button>
                  <button className={model === 'ultra' ? 'tab-raised' : ''} onClick={() => (ultraOpen ? setModel('ultra') : setPage('plans'))} title={ultraOpen ? '' : 'بالخطط المدفوعة'}>
                    HEQ Ultra {!ultraOpen && '🔒'}
                  </button>
                </div>
                <button className="btn-ghost" onClick={newChat} disabled={busy}>
                  محادثة جديدة
                </button>
                <button className="btn-primary send" disabled={busy || !input.trim()} onClick={send}>
                  إرسال
                </button>
              </div>
            </footer>
          </main>

          <section className="preview glass">
            <div className="label">المعاينة</div>
            {video ? <video key={video} src={`heq-file://project/${video}`} controls /> : <div className="empty muted">الفيديو بيظهر هون بعد الرندر</div>}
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
      )}
    </div>
  );
}
