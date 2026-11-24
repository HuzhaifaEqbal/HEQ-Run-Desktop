import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CoreOrb } from './CoreOrb';
import { Rich } from './Rich';
import { Account } from './Account';
import { History } from './History';
import { CreditSymbol, PlanBadge } from './CreditSymbol';
import type { PlanTier } from './brand/creditEngine';

type Usage = {
  plan: string;
  limit: number;
  used: number;
  remaining: number;
  bonus: number;
  agentPostsDaily?: number;
  linkInsights?: 'none' | 'basic' | 'full';
  agentPostMetrics?: boolean;
  agentSchedule?: 'none' | 'manual' | 'auto';
};
type HeqLinkSettings = {
  show_on_profile: boolean;
  share_to_link: boolean;
  notifications_in_link: boolean;
  agent_publish?: boolean;
  agent_publish_direct?: boolean;
  share_stats_with_run?: boolean;
};
type StatusUser = {
  email: string;
  name?: string;
  avatar?: string;
  heq_id?: string | null;
  heq_link_linked?: boolean;
  heq_link_needs_relink?: boolean;
  heq_link_settings?: HeqLinkSettings;
  heq_link_settings_url?: string;
};
type UpdateInfo = { currentVersion: string; latestVersion: string; downloadUrl: string };
type Status = {
  signedIn: boolean;
  user?: StatusUser;
  usage?: Usage;
  server?: string;
  appVersion?: string;
  updateAvailable?: UpdateInfo | null;
  motionReady?: boolean;
};
type ShareResult = { ok: boolean; moderation_status?: string; watch_url?: string; code?: string; error?: string };
type PendingPublishDraft = {
  id: string;
  idempotency_key: string;
  kind: 'text' | 'image' | 'video';
  content: string;
  image_paths?: string[];
  video_path?: string | null;
  source_url?: string | null;
};
type FileItem = { path: string; bytes: number };
type Project = { dir: string; name: string; files: FileItem[] };
type ModelId = 'lite' | 'ultra';
type PlanRow = {
  id: string;
  dailyCredits: number;
  priceUsd: number;
  ultra: boolean;
  context: number;
  session: number;
  agentPostsDaily?: number;
  linkInsights?: 'none' | 'basic' | 'full';
  agentPostMetrics?: boolean;
  agentSchedule?: 'none' | 'manual' | 'auto';
};
type Models = {
  models: { id: ModelId; name: string; available: boolean }[];
  limits: { context: number; session: number };
  plans: PlanRow[];
  plan: string;
  heqLinkPublish?: {
    enabled: boolean;
    mode: 'off' | 'review' | 'direct';
    dailyLimit: number;
    usedToday: number;
    remainingToday: number;
    scheduleMode: 'none' | 'manual' | 'auto';
    showMetrics: boolean;
    settingsUrl: string;
  };
};
type Recipe = { name: string; title: string; description: string; own: boolean };
type Page = 'chat' | 'history' | 'plans' | 'account';
const PAGE_TITLES: Record<Page, string> = { chat: '', history: 'المحادثات والمشاريع', plans: 'الخطط والرصيد', account: 'الحساب والمهارات' };
type Meter = { used: number; limit: number };
type ToolStepData = {
  kind: 'tool';
  id: string;
  name: string;
  args: Record<string, unknown>;
  state: 'running' | 'done' | 'failed';
  stages: string[];
  progress?: number;
  error?: string;
  detail?: string;
};
type Step = { kind: 'user' | 'text' | 'notice' | 'stop'; text: string } | ToolStepData;

declare global {
  interface Window {
    heq: {
      status: () => Promise<Status>;
      signIn: (options?: { switchAccount?: boolean }) => Promise<{ code: string }>;
      signOut: () => Promise<Status>;
      switchAccount: () => Promise<{ code: string }>;
      project: () => Promise<Project>;
      chooseProject: () => Promise<Project>;
      openProject: (dir: string) => Promise<Project>;
      recentProjects: () => Promise<{ dir: string; name: string; opened: number }[]>;
      chats: () => Promise<{ id: string; title: string; updated: number; count: number }[]>;
      saveChat: (steps: unknown[]) => Promise<void>;
      openChat: (id: string) => Promise<{ id: string; steps: any[] } | null>;
      deleteChat: (id: string) => Promise<{ id: string; title: string; updated: number; count: number }[]>;
      reveal: (relative: string) => Promise<void>;
      openPage: (relative: string) => Promise<unknown>;
      models: () => Promise<Models | null>;
      credits: () => Promise<any>;
      syncHeqLink: () => Promise<{ ok: boolean; status?: Status; error?: string }>;
      shareVideoToHeqLink: (
        relative: string,
        options?: { description?: string; privacy_level?: 'everyone' | 'connections' | 'none'; duration?: number }
      ) => Promise<ShareResult>;
      agentPosts: () => Promise<any>;
      confirmPublish: (id: string, decision: { action: 'publish' | 'cancel'; content?: string; publish_at?: string | null }) => Promise<any>;
      openExternal: (url: string) => Promise<unknown>;
      send: (text: string, model: ModelId, choice?: { mode: 'ask' | 'auto'; recipe?: string }) => Promise<void>;
      recipes: () => Promise<Recipe[]>;
      readRecipe: (name: string) => Promise<(Recipe & { body: string }) | null>;
      saveRecipe: (recipe: { name: string; title: string; description: string; body: string }, previousName?: string) => Promise<{ name: string; error?: string }>;
      deleteRecipe: (name: string) => Promise<{ error?: string }>;
      openRecipesFolder: () => Promise<unknown>;
      reset: () => Promise<void>;
      onAuth: (listener: (status: Status) => void) => void;
      onAuthEvent: (listener: (event: { type: 'started' | 'cancelled' | 'expired'; code?: string }) => void) => void;
      onAgent: (listener: (event: any) => void) => void;
    };
  }
}

const TOOL_NAMES: Record<string, string> = {
  list_project_files: 'شاف ملفات المشروع',
  read_file: 'قرأ ملف',
  write_file: 'كتب ملف',
  write_script: 'كتب النص',
  plan_video: 'خطط الفيديو',
  render_video: 'رندر الفيديو على جهازك',
  publish_to_heq_link: 'تجهيز منشور لـ HEQ Link',
};
const MODEL_INFO: Record<ModelId, string> = {
  lite: 'سريع وخفيف، منيح لأغلب الفيديوهات',
  ultra: 'أقوى بالتخطيط والتعديلات الكبيرة، وبيصرف رصيد أكتر',
};
const PLAN_NAMES: Record<string, string> = { free: 'مجانية', pro: 'HEQ Pro', studio: 'HEQ Pro+', owner: 'المالك' };

const tokens = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`);

// Daily credits start again at midnight UTC, the same day boundary the server counts by.
function untilRenewal(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const minutes = Math.max(0, Math.round((next.getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
}

// Which panels are open is a small per-computer preference; the app works the same without it.
function remembered(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}
function remember(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // not saved; the panel still opens and closes
  }
}

// Hajeen's line writes itself out letter by letter, as on the site.
function Speech({ text }: { text: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    const timer = setInterval(() => setCount((current) => (current >= text.length ? (clearInterval(timer), current) : current + 1)), 24);
    return () => clearInterval(timer);
  }, [text]);
  return (
    <p className="speech glass-strong" aria-live="polite">
      <span className="speech-size" aria-hidden>
        {text}
      </span>
      {text.slice(0, count)}
    </p>
  );
}

const Mark = ({ size = 26 }: { size?: number }) => <img src="./logo-mark.png" width={size} height={size} alt="" style={{ transform: 'scale(1.35)' }} />;

const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const ICONS = {
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  play: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9l5 3-5 3z',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  // An arrow pointing the way Arabic is written: from the box toward the conversation.
  send: 'M12 19V5M5 12l7-7 7 7',
};

// A menu that hangs under its button and closes when you click anywhere else.
function Menu({ label, className = '', children }: { label: ReactNode; className?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => box.current && !box.current.contains(event.target as Node) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  return (
    <div className="menu" ref={box}>
      <button className={`btn-ghost menu-button ${className}`} onClick={() => setOpen(!open)} aria-expanded={open}>
        {label}
        <Icon d={ICONS.chevron} />
      </button>
      {open && <div className="menu-list glass-strong">{children(() => setOpen(false))}</div>}
    </div>
  );
}

function Bar({ label, value, limit, hint, left = false }: { label: string; value: number; limit: number; hint?: string; left?: boolean }) {
  const share = limit ? Math.min(1, value / limit) : 0;
  // `left` meters warn when little remains; spending meters warn when nearly full.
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

function SignIn({ initialCode = '', authNotice = '' }: { initialCode?: string; authNotice?: string }) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState(authNotice);

  useEffect(() => {
    setCode(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (authNotice) {
      setCode('');
      setError(authNotice);
    }
  }, [authNotice]);

  return (
    <div className="signin">
      <div className="glass card">
        <CoreOrb mode="idle" size={96} followPointer />
        <div className="brand big">
          <Mark size={40} />
          <span>HEQ Run</span>
        </div>
        <h1>
          اعمل فيديوهاتك <span className="gradient">على جهازك</span>
        </h1>
        <p className="muted">الدخول بنفس حساب HEQ Run تبع الموقع عبر شاشة الموافقة.</p>
        {code ? (
          <>
            <p className="muted">فتحنا صفحة الموافقة بالمتصفح. تأكد من الحساب والرمز ثم اضغط السماح:</p>
            <div className="code">{code}</div>
            <p className="muted small">ناطرين الموافقة…</p>
            <button
              className="btn-ghost"
              style={{ marginTop: 8 }}
              onClick={() => {
                setError('');
                window.heq
                  .signIn()
                  .then((result) => setCode(result.code))
                  .catch(() => setError('ما قدرت أوصل للسيرفر. تأكد إن النت شغال وجرب كمان مرة.'));
              }}
            >
              اطلب رمزاً جديداً
            </button>
          </>
        ) : (
          <button
            className="btn-primary"
            onClick={() => {
              setError('');
              window.heq
                .signIn()
                .then((result) => setCode(result.code))
                .catch(() => setError('ما قدرت أوصل للسيرفر. تأكد إن النت شغال وجرب كمان مرة.'));
            }}
          >
            الدخول من الموقع
          </button>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

function ToolStep({ step }: { step: ToolStepData }) {
  const [open, setOpen] = useState(false);
  const target = (step.args.path || step.args.spec || step.args.name || '') as string;
  const title = step.state === 'running' ? step.stages[step.stages.length - 1] || 'ثواني…' : TOOL_NAMES[step.name] || step.name;
  return (
    <div className={`tool ${step.state}`}>
      <button className="tool-head" onClick={() => setOpen(!open)}>
        <span className="dot" />
        <span>{title}</span>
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
        <div className="tool-body">
          {step.stages.length > 0 && (
            <ol className="stages">
              {step.stages.map((stage, index) => (
                <li key={index} className={index === step.stages.length - 1 && step.state === 'running' ? 'now' : ''}>
                  {stage}
                </li>
              ))}
            </ol>
          )}
          <pre>
            {JSON.stringify(step.args, null, 2)}
            {step.detail ? `\n\n${step.detail}` : ''}
          </pre>
        </div>
      )}
    </div>
  );
}

// The same plans page as the site: Hajeen, today's credits, a badge per plan, then what things cost.
// The desktop adds what only it has: the conversation limits and HEQ Ultra.
type SitePlan = {
  id: string;
  dailyCredits: number;
  maxVideoSeconds: number;
  maxImages: number;
  exportRate: number;
  watermark: boolean;
  ultraModel?: boolean;
  agentPostsDaily?: number;
  linkInsights?: 'none' | 'basic' | 'full';
  agentPostMetrics?: boolean;
  agentSchedule?: 'none' | 'manual' | 'auto';
  priceUsd: number;
};
type Credits = { usage: Usage | null; plans: SitePlan[]; costs: Record<string, number> };
const SITE_PLAN_NAMES: Record<string, string> = { free: 'مجانية', pro: 'HEQ Pro', studio: 'HEQ Pro+' };
const TIERS: Record<string, PlanTier> = { free: 'free', pro: 'pro', studio: 'pro_plus' };

const Check = () => <Icon d="M5 12l5 5L19 7" />;

function Plans({
  models,
  usage,
  user,
  server = 'https://heq-run-6hf7.onrender.com',
  onRefresh,
}: {
  models: Models | null;
  usage?: Usage;
  user?: StatusUser;
  server?: string;
  onRefresh?: () => void;
}) {
  const [credits, setCredits] = useState<Credits | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState('');
  useEffect(() => {
    window.heq.credits().then(setCredits);
  }, []);
  const total = usage ? usage.limit : 0;
  const percent = usage && total ? Math.round((usage.remaining / total) * 100) : 0;
  const limitsOf = (id: string) => models?.plans.find((plan) => plan.id === id);
  const isLinked = Boolean(user?.heq_link_linked);
  const costs = credits
    ? [
        { label: 'خطة أو تعديل فيديو', value: credits.costs.videoPlan },
        { label: 'كتابة نص فيديو', value: credits.costs.videoPlan },
        { label: 'الرندر على جهازك', value: 0 },
      ]
    : [];

  const syncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncNote('');
    const res = await window.heq.syncHeqLink();
    if (res?.ok) {
      await window.heq.credits().then(setCredits);
      onRefresh?.();
      setSyncNote('تم تحديث الاشتراك والمزايا من HEQ Link.');
    } else {
      setSyncNote(res?.error || 'تعذر المزامنة الآن.');
    }
    setSyncing(false);
  };

  return (
    <div className="page plans-page">
      <div>
        <h1>
          باقات <span className="gradient">منظومة HEQ</span>
        </h1>
        <p className="muted">الاشتراك في HEQ Pro و HEQ Pro+ يتم عبر تطبيق HEQ Link على Google Play ويتفعّل تلقائياً في HEQ Run. الرندر على جهازك ببلاش دايماً.</p>
      </div>

      <div className="plans-hajeen">
        <Speech text="اشتراك واحد عبر تطبيق HEQ Link يفتح لك المزايا في HEQ Run وكامل المنظومة بدون دفع منفصل هنا." />
      </div>

      <div className="glass note">
        {isLinked ? (
          <>
            حسابك مرتبط بـ <b>HEQ Link</b>. للاشتراك أو الترقية إلى <b>HEQ Pro</b> أو <b>HEQ Pro+</b> افتح تطبيق <b>HEQ Link</b> على Google Play، ثم اضغط تحديث.{' '}
            <button type="button" className="link" onClick={syncNow} disabled={syncing}>
              {syncing ? 'جارٍ التحديث…' : 'تحديث حالة الاشتراك'}
            </button>
          </>
        ) : (
          <>
            اربط حسابك بـ <b>HEQ Link</b> أولاً، ثم اشترك في <b>HEQ Pro</b> أو <b>HEQ Pro+</b> من تطبيق HEQ Link على Google Play ليتفعّل تلقائياً هنا.{' '}
            <button type="button" className="link" onClick={() => window.heq.openExternal(`${server}/auth/heqlink/start?mode=link`)}>
              اربط حسابك بـ HEQ Link
            </button>
          </>
        )}
        {syncNote && <div className="muted small">{syncNote}</div>}
      </div>

      {usage && (
        <div className="glass today">
          <div className="today-row">
            <span className="today-label">
              <CreditSymbol state={percent <= 20 ? 'low' : 'idle'} size={40} />
              رصيدك اليوم
            </span>
            <span dir="ltr" className="today-count">
              {usage.remaining} / {total}
            </span>
          </div>
          <div className="track today-bar">
            <div style={{ width: `${percent}%` }} />
          </div>
          {Boolean(usage.bonus) && (
            <div className="today-row muted small">
              <span>رصيد الهدايا، والمجموع {usage.remaining + usage.bonus}</span>
              <span dir="ltr">{usage.bonus}</span>
            </div>
          )}
        </div>
      )}

      <div className="plans">
        {(credits?.plans || []).map((plan) => {
          const featured = plan.id === 'pro';
          const current = (usage?.plan || models?.plan) === plan.id;
          const limits = limitsOf(plan.id);
          const hasUltra = Boolean(plan.ultraModel ?? limits?.ultra ?? plan.priceUsd > 0);
          const dailyPosts = plan.agentPostsDaily ?? limits?.agentPostsDaily ?? (plan.id === 'studio' ? 10 : plan.id === 'pro' ? 5 : 1);
          const insights = plan.linkInsights ?? limits?.linkInsights ?? (plan.id === 'studio' ? 'full' : plan.id === 'pro' ? 'basic' : 'none');
          const metrics = plan.agentPostMetrics ?? limits?.agentPostMetrics ?? plan.id !== 'free';
          const schedule = plan.agentSchedule ?? limits?.agentSchedule ?? (plan.id === 'studio' ? 'auto' : plan.id === 'pro' ? 'manual' : 'none');
          const features = [
            `${plan.dailyCredits} رصيد كل يوم`,
            `فيديو حتى ${plan.maxVideoSeconds} ثانية`,
            `${plan.maxImages} صور لكل فيديو`,
            plan.watermark ? 'علامة HEQ Run على الفيديو' : 'بدون علامة مائية',
            limits ? `ذاكرة المحادثة ${tokens(limits.context)} توكن` : '',
            limits ? `حد كل محادثة ${tokens(limits.session)} توكن` : '',
            hasUltra ? 'HEQ Lite و HEQ Ultra' : 'HEQ Lite',
            `نشر الوكيل على HEQ Link: حتى ${dailyPosts} منشورات يومياً`,
            insights === 'full'
              ? 'إحصائيات HEQ Link الكاملة (30 يوماً + أفضل الأوقات)'
              : insights === 'basic'
              ? 'إحصائيات HEQ Link الأساسية (7 أيام)'
              : 'بدون إحصائيات HEQ Link للوكيل',
            metrics ? 'نتائج وتفاعل منشورات الوكيل (24 ساعة و7 أيام)' : 'بدون تقارير تفاعل لمنشورات الوكيل',
            schedule === 'auto'
              ? 'جدولة منشورات الوكيل (يدوياً أو أفضل وقت تلقائياً)'
              : schedule === 'manual'
              ? 'جدولة يدوية لمنشورات الوكيل'
              : 'بدون جدولة لمنشورات الوكيل',
          ].filter(Boolean);
          return (
            <article key={plan.id} className={`glass plan ${featured ? 'featured' : ''} ${current ? 'current' : ''}`}>
              <PlanBadge tier={TIERS[plan.id] || 'free'} size={92} />
              <h3 dir="auto" className="plan-name" style={{ whiteSpace: 'nowrap' }}>{SITE_PLAN_NAMES[plan.id] || plan.id}</h3>
              <div className="plan-price" dir="ltr">
                <b>${plan.priceUsd}</b>
                {plan.priceUsd > 0 && <span className="muted small">/ شهرياً</span>}
              </div>
              <p className="muted small">
                {plan.priceUsd === 0 ? 'متاحة مجاناً للجميع' : 'يظهر السعر النهائي في Google Play حسب بلدك وعملتك'}
              </p>
              <ul>
                {features.map((feature) => (
                  <li key={feature}>
                    <Check />
                    {feature}
                  </li>
                ))}
              </ul>
              {current ? (
                <button type="button" disabled className={featured ? 'btn-primary plan-button' : 'btn-ghost plan-button'}>
                  خطتك الحالية
                </button>
              ) : plan.priceUsd === 0 ? (
                <button type="button" disabled className="btn-ghost plan-button">
                  الخطة الأساسية
                </button>
              ) : isLinked ? (
                <button type="button" disabled className="btn-ghost plan-button">
                  اشترك عبر HEQ Link (Google Play)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.heq.openExternal(`${server}/auth/heqlink/start?mode=link`)}
                  className={featured ? 'btn-primary plan-button' : 'btn-ghost plan-button'}
                >
                  اربط حساب HEQ Link
                </button>
              )}
            </article>
          );
        })}
      </div>

      {/* مكان محجوز لإعلانات الخطة المجانية مستقبلاً (معطّل حالياً) */}
      {(!usage || usage.plan === 'free') && (
        <div data-ad-slot="heq-run-desktop-free-plan" aria-hidden="true" style={{ display: 'none' }} />
      )}

      {costs.length > 0 && (
        <div className="costs">
          {costs.map((cost) => (
            <div key={cost.label} className="glass cost">
              <span className="muted">{cost.label}</span>
              <span className="cost-value" dir="ltr">
                {cost.value === 0 ? 'ببلاش' : cost.value}
                {cost.value !== 0 && <CreditSymbol size={26} />}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="glass note">
        <b>HEQ Lite</b> {MODEL_INFO.lite}. <b>HEQ Ultra</b> {MODEL_INFO.ultra}، ومتاح في باقتي HEQ Pro و HEQ Pro+.
      </div>
    </div>
  );
}

function DesktopShareToHeqLink({ videoPath, user }: { videoPath: string; user?: StatusUser }) {
  const canShare = Boolean(user?.heq_link_linked && user?.heq_link_settings?.share_to_link === true);
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [privacy, setPrivacy] = useState<'everyone' | 'connections' | 'none'>('everyone');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);

  useEffect(() => {
    setOpen(false);
    setResult(null);
    setDescription('');
  }, [videoPath]);

  if (!canShare || !videoPath) return null;

  const publish = async () => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    const res = await window.heq.shareVideoToHeqLink(videoPath, {
      description: description.trim(),
      privacy_level: privacy,
    });
    setResult(res);
    setBusy(false);
  };

  if (result?.ok) {
    return (
      <div className="glass note" style={{ marginTop: 8 }}>
        <p className="small">
          {result.moderation_status === 'pending'
            ? 'تم رفع الفيديو إلى HEQ Link وهو قيد المراجعة وسيظهر للآخرين بعد الموافقة.'
            : 'تم نشر الفيديو على HEQ Link بنجاح!'}
        </p>
        {result.watch_url && (
          <button type="button" className="btn-primary" style={{ marginTop: 8, width: '100%' }} onClick={() => window.heq.openExternal(result.watch_url!)}>
            فتح الفيديو في HEQ Link
          </button>
        )}
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" className="btn-primary" style={{ width: '100%', marginTop: 6 }} onClick={() => setOpen(true)}>
        انشر على HEQ Link
      </button>
    );
  }

  return (
    <div className="glass note" style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="today-row">
        <b>انشر على HEQ Link</b>
        <button type="button" className="link" onClick={() => setOpen(false)}>
          إلغاء
        </button>
      </div>
      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={500}
        rows={2}
        placeholder="وصف قصير للفيديو (اختياري)…"
        style={{ width: '100%', padding: 8, borderRadius: 10, background: 'rgba(0,0,0,0.3)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
      />
      <select
        value={privacy}
        onChange={(event) => setPrivacy(event.target.value as 'everyone' | 'connections' | 'none')}
        style={{ width: '100%', padding: 8, borderRadius: 10, background: '#15141f', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
      >
        <option value="everyone">الخصوصية: للجميع</option>
        <option value="connections">الخصوصية: الأصدقاء والمتابعون</option>
        <option value="none">الخصوصية: خاص بي فقط</option>
      </select>
      {result && !result.ok && <p className="error small">{result.error}</p>}
      <button type="button" className="btn-primary" disabled={busy} onClick={publish}>
        {busy ? 'جارٍ الرفع والنشر…' : 'نشر الآن'}
      </button>
    </div>
  );
}

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [models, setModels] = useState<Models | null>(null);
  const [model, setModel] = useState<ModelId>('lite');
  const [page, setPage] = useState<Page>('chat');
  const [showFiles, setShowFiles] = useState(() => remembered('panel.files', true));
  const [showPreview, setShowPreview] = useState(() => remembered('panel.preview', true));
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'ask' | 'auto'>(() => (remembered('mode.auto', false) ? 'auto' : 'ask'));
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [pick, setPick] = useState(0);
  const [context, setContext] = useState<Meter>({ used: 0, limit: 0 });
  const [session, setSession] = useState<Meter & { credits: number }>({ used: 0, limit: 0, credits: 0 });
  const [video, setVideo] = useState('');
  const [site, setSite] = useState('');
  const [working, setWorking] = useState(false);
  const [cheer, setCheer] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [pendingPublish, setPendingPublish] = useState<PendingPublishDraft | null>(null);
  const [publishText, setPublishText] = useState('');
  const [showPublishSchedule, setShowPublishSchedule] = useState(false);
  const [publishScheduleVal, setPublishScheduleVal] = useState('');
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [pendingAuthCode, setPendingAuthCode] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<Step[]>([]);
  useEffect(() => {
    stepsRef.current = steps;
  }, [steps]);

  useEffect(() => {
    window.heq.status().then(setStatus);
    window.heq.project().then(setProject);
    window.heq.onAuth((next) => {
      setStatus(next);
      if (next.signedIn) {
        setPendingAuthCode('');
        setAuthNotice('');
      }
    });
    window.heq.onAuthEvent?.((event) => {
      if (event.type === 'started' && event.code) {
        setAuthNotice('');
        setPendingAuthCode(event.code);
      } else if (event.type === 'cancelled') {
        setPendingAuthCode('');
        setAuthNotice('تم إلغاء تسجيل الدخول من المتصفح. يمكنك المحاولة مرة أخرى.');
      } else if (event.type === 'expired') {
        setPendingAuthCode('');
        setAuthNotice('انتهت صلاحية رمز الدخول. اطلب رمزاً جديداً.');
      }
    });
    window.heq.onAgent((event) => {
      const patch = (id: string, change: (step: ToolStepData) => Partial<ToolStepData>) =>
        setSteps((list) => list.map((step) => (step.kind === 'tool' && step.id === id ? { ...step, ...change(step) } : step)));
      if (event.type === 'text' || event.type === 'notice') setSteps((list) => [...list, { kind: event.type, text: event.text }]);
      if (event.type === 'tool') setWorking(true);
      if (event.type === 'tool_done' || event.type === 'tool_failed') setWorking(false);
      if (event.type === 'tool') setSteps((list) => [...list, { kind: 'tool', id: event.id, name: event.name, args: event.args, state: 'running', stages: [] }]);
      if (event.type === 'stage') patch(event.id, (step) => ({ stages: [...step.stages, event.text] }));
      if (event.type === 'progress') patch(event.id, () => ({ progress: event.progress }));
      if (event.type === 'tool_done') {
        patch(event.id, () => ({ state: 'done', progress: undefined, detail: JSON.stringify(event.result, null, 2).slice(0, 2000) }));
        if (event.result?.video) {
          setVideo(`${event.result.video}?t=${Date.now()}`);
          setSite('');
          setShowPreview(true);
        }
        if (event.result?.site) {
          setSite(`${event.result.site}?t=${Date.now()}`);
          setShowPreview(true);
        }
      }
      if (event.type === 'tool_failed') patch(event.id, () => ({ state: 'failed', progress: undefined, error: event.error, detail: event.detail }));
      if (event.type === 'confirm_publish' && event.draft) {
        setPendingPublish(event.draft);
        setPublishText(event.draft.content || '');
        setShowPublishSchedule(false);
        setPublishBusy(false);
        setPublishError('');
      }
      if (event.type === 'publish_rejected') {
        setPublishBusy(false);
        setPublishError(event.error || 'تم رفض المحتوى، يمكنك تعديله والمحاولة مجدداً.');
      }
      if (event.type === 'publish_result') {
        setPendingPublish(null);
        setPublishBusy(false);
        setPublishError('');
        window.heq.models().then(setModels);
      }
      if (event.type === 'usage') {
        setContext(event.limits.context);
        setSession((total) => ({ ...event.limits.session, credits: total.credits + event.usage.credits }));
        setStatus((current) => (current ? { ...current, usage: event.balance } : current));
      }
      if (event.type === 'done' || event.type === 'error') {
        setBusy(false);
        setTimeout(() => window.heq.saveChat(stepsRef.current), 60);
        setWorking(false);
        if (event.type === 'done') {
          setCheer(true);
          setTimeout(() => setCheer(false), 2200);
        }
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
  useEffect(() => remember('mode.auto', mode === 'auto'), [mode]);
  useEffect(() => {
    if (status?.signedIn) window.heq.recipes().then(setRecipes);
  }, [status?.signedIn]);
  useEffect(() => remember('panel.files', showFiles), [showFiles]);
  useEffect(() => remember('panel.preview', showPreview), [showPreview]);

  // Opening a project shows its newest render straight away.
  useEffect(() => {
    const latest = (project?.files || []).filter((file) => file.path.endsWith('.mp4')).pop();
    setVideo((current) => current || (latest ? `${latest.path}?t=${Date.now()}` : ''));
  }, [project]);

  const usage = status?.usage;
  const total = usage ? usage.limit + usage.bonus : 0;
  const left = usage ? usage.remaining + usage.bonus : 0;
  const limits = models?.limits;
  const work = steps.filter((step): step is ToolStepData => step.kind === 'tool' && step.name !== 'list_project_files' && step.name !== 'read_file');

  if (!status) return <div className="center muted">…</div>;
  if (!status.signedIn) return <SignIn initialCode={pendingAuthCode} authNotice={authNotice} />;

  // Typing "/" at the start opens the recipes; the rest of the word narrows them down.
  const slash = input.match(/^\/(\S*)$/);
  const matches = slash ? recipes.filter((item) => item.name.includes(slash[1]) || item.title.includes(slash[1])) : [];
  const choose = (item: Recipe) => {
    setRecipe(item);
    setInput('');
    setPick(0);
  };

  const send = () => {
    const text = input.trim();
    if (!text || busy || slash) return;
    setInput('');
    setBusy(true);
    setSteps((list) => [...list, { kind: 'user', text: recipe ? `/${recipe.name}  ${text}` : text }]);
    window.heq.send(text, model, { mode, recipe: recipe?.name });
    setRecipe(null);
  };

  const newChat = () => {
    window.heq.reset();
    setSteps([]);
    setContext({ used: 0, limit: 0 });
    setSession({ used: 0, limit: 0, credits: 0 });
  };

  // Hajeen thinks while the model answers, works while a tool runs, and smiles when a task ends.
  const mood = working ? 'generating' : busy ? 'thinking' : cheer ? 'success' : 'idle';
  const modelName = models?.models.find((item) => item.id === model)?.name || 'HEQ Lite';

  return (
    <div className="shell">
      <header className="top glass">
        <div className="top-side">
          <button className={`icon-button ${showFiles ? 'on' : ''}`} onClick={() => setShowFiles(!showFiles)} title="المشروع والملفات" aria-pressed={showFiles}>
            <Icon d={ICONS.folder} />
          </button>
          {/* The logo opens the app's menu: every page lives here instead of tabs along the top. */}
          <Menu
            className="brand-button"
            label={
              <span className="brand">
                <Mark />
                <span>HEQ Run</span>
              </span>
            }
          >
            {(close) => (
              <nav className="app-menu" aria-label="الصفحات">
                {(
                  [
                    ['chat', 'المحادثة', 'اشتغل مع هجين على فيديو أو موقع'],
                    ['history', 'المحادثات والمشاريع', 'ارجع لمحادثة قديمة أو مشروع تاني'],
                    ['plans', 'الخطط والرصيد', 'رصيدك اليوم وشو بتعطيك كل خطة'],
                    ['account', 'الحساب والمهارات', 'حسابك، ومهاراتك اللي بتختارها بـ /'],
                  ] as const
                ).map(([id, title, hint]) => (
                  <button key={id} className={`menu-item ${page === id ? 'active' : ''}`} onClick={() => (close(), setPage(id))}>
                    <span className="model-name">{title}</span>
                    <span className="muted small">{hint}</span>
                  </button>
                ))}
              </nav>
            )}
          </Menu>
        </div>
        <div className="page-title">{PAGE_TITLES[page]}</div>
        <div className="top-side end">
          <Menu label={<span className="credit-chip"><CreditSymbol state={total && left <= total * 0.2 ? 'low' : 'idle'} size={28} /><span dir="ltr">{left}</span></span>}>
            {() => (
              <div className="usage-menu">
                <Bar label={`الرصيد: ${left} من ${total}`} value={left} limit={total} left />
                <p className="muted small renew">بيتجدد بعد {untilRenewal(now)}</p>
                <Bar label="ذاكرة المحادثة" value={context.used} limit={context.limit || limits?.context || 0} hint={`${tokens(context.used)} / ${tokens(context.limit || limits?.context || 0)}`} />
                <Bar label="استهلاك المحادثة" value={session.used} limit={session.limit || limits?.session || 0} hint={`${tokens(session.used)} / ${tokens(session.limit || limits?.session || 0)}`} />
                <p className="muted small renew">هالمحادثة صرفت {session.credits} رصيد</p>
              </div>
            )}
          </Menu>
          <Menu
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {status.user?.avatar ? (
                  <img
                    src={status.user.avatar}
                    alt=""
                    style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.25)' }}
                  />
                ) : (
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: 'rgba(157,147,255,0.28)',
                      color: '#e3dfff',
                      fontSize: 11,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {(status.user?.name || status.user?.email || 'H').charAt(0).toUpperCase()}
                  </span>
                )}
                <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                  {status.user?.name || 'حسابي'}
                </span>
                <span className="pill">{PLAN_NAMES[usage?.plan || 'free'] || usage?.plan}</span>
              </span>
            }
          >
            {(close) => (
              <div className="account-menu">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px 10px', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: 4 }}>
                  {status.user?.avatar ? (
                    <img
                      src={status.user.avatar}
                      alt=""
                      style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.2)' }}
                    />
                  ) : (
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        background: 'rgba(157,147,255,0.25)',
                        color: '#e3dfff',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {(status.user?.name || status.user?.email || 'H').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {status.user?.name || 'حساب HEQ Run'}
                    </div>
                    {status.user?.heq_id && (
                      <div className="small" style={{ color: '#c4beff' }} dir="ltr">
                        @{status.user.heq_id}
                      </div>
                    )}
                    <div className="muted small" dir="ltr" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {status.user?.email}
                    </div>
                  </div>
                </div>
                <button className="menu-item" onClick={() => (close(), setPage('account'))}>
                  إعدادات الحساب والمهارات
                </button>
                <button className="menu-item" onClick={() => (close(), setPage('plans'))}>
                  الخطط والأسعار
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    close();
                    void window.heq.switchAccount();
                  }}
                >
                  تبديل الحساب
                </button>
                <button className="menu-item danger" onClick={() => (close(), void window.heq.signOut().then(setStatus))}>
                  تسجيل الخروج
                </button>
              </div>
            )}
          </Menu>
          <button className={`icon-button ${showPreview ? 'on' : ''}`} onClick={() => setShowPreview(!showPreview)} title="المعاينة" aria-pressed={showPreview}>
            <Icon d={ICONS.play} />
          </button>
        </div>
      </header>

      {status.updateAvailable && (
        <div
          className="glass"
          style={{
            margin: '0 12px 6px',
            padding: '8px 14px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            borderColor: 'rgba(157,147,255,0.4)',
            fontSize: 12,
          }}
        >
          <span>
            يتوفر إصدار جديد من HEQ Run Desktop (<b>v{status.updateAvailable.latestVersion}</b>) — الإصدار الحالي v{status.updateAvailable.currentVersion}.
          </span>
          <button
            type="button"
            className="btn-primary"
            style={{ height: 30, padding: '0 14px', fontSize: 12 }}
            onClick={() => window.heq.openExternal(status.updateAvailable!.downloadUrl)}
          >
            تنزيل التحديث
          </button>
        </div>
      )}

      {page === 'plans' ? (
        <Plans
          models={models}
          usage={usage}
          user={status.user}
          server={status.server}
          onRefresh={() => {
            window.heq.status().then(setStatus);
            window.heq.models().then(setModels);
          }}
        />
      ) : page === 'history' ? (
        <History
          projectName={project?.name || ''}
          projectDir={project?.dir || ''}
          onOpenChat={async (id) => {
            const chat = await window.heq.openChat(id);
            if (!chat) return;
            // A running step from a closed app can no longer finish, so it shows as stopped.
            setSteps(chat.steps.map((step: Step) => (step.kind === 'tool' && step.state === 'running' ? { ...step, state: 'failed', error: 'وقفت لما تسكّر التطبيق.' } : step)));
            setContext({ used: 0, limit: 0 });
            setSession({ used: 0, limit: 0, credits: 0 });
            setPage('chat');
          }}
          onOpenProject={async (dir) => {
            const next = await window.heq.openProject(dir);
            setProject(next);
            newChat();
            setVideo('');
            setSite('');
          }}
        />
      ) : page === 'account' ? (
        <Account
          email={status.user?.email}
          user={status.user}
          server={status.server}
          appVersion={status.appVersion}
          planName={PLAN_NAMES[usage?.plan || 'free'] || usage?.plan || ''}
          onPlans={() => setPage('plans')}
          onSignOut={() => void window.heq.signOut().then(setStatus)}
          onSwitchAccount={() => void window.heq.switchAccount()}
          onStatusUpdated={() => {
            window.heq.status().then(setStatus);
            window.heq.models().then(setModels);
          }}
          onSkillsChanged={() => window.heq.recipes().then(setRecipes)}
        />
      ) : (
        <div className="app" style={{ gridTemplateColumns: `${showFiles ? '250px ' : ''}minmax(0, 1fr)${showPreview ? (site ? ' minmax(380px, 42%)' : ' 320px') : ''}` }}>
          {showFiles && (
            <aside className="side glass">
              <div className="panel-head">
                <span className="label">المشروع</span>
                <button className="icon-button small" onClick={() => setShowFiles(false)} title="سكّر">
                  <Icon d={ICONS.close} />
                </button>
              </div>
              <button className="btn-ghost project" onClick={() => window.heq.chooseProject().then((p) => (setProject(p), newChat(), setVideo('')))}>
                {project?.name || '…'}
              </button>
              <div className="files">
                {(project?.files || []).map((file) => (
                  <button
                    key={file.path}
                    className="file"
                    onClick={() =>
                      file.path.endsWith('.mp4')
                        ? (setVideo(`${file.path}?t=${Date.now()}`), setSite(''), setShowPreview(true))
                        : /\.html?$/.test(file.path)
                          ? (setSite(`${file.path}?t=${Date.now()}`), setShowPreview(true))
                          : window.heq.reveal(file.path)
                    }
                  >
                    {file.path}
                  </button>
                ))}
                {!project?.files.length && <p className="muted small">المشروع فاضي. اطلب أول فيديو من المحادثة.</p>}
              </div>
            </aside>
          )}

          <main className="chat">
            <div className="chat-head">
              <div className="chat-who">
                <CoreOrb mode={mood} size={34} />
                <span>هجين</span>
              <Menu label={modelName} className="model-button">
                {(close) =>
                  (models?.models || []).map((item) => (
                    <button
                      key={item.id}
                      className={`menu-item model ${item.id === model ? 'active' : ''}`}
                      onClick={() => {
                        close();
                        if (item.available) setModel(item.id);
                        else setPage('plans');
                      }}
                    >
                      <span className="model-name">
                        {item.name} {!item.available && <span className="lock">بالخطط المدفوعة</span>}
                      </span>
                      <span className="muted small">{MODEL_INFO[item.id]}</span>
                    </button>
                  ))
                }
              </Menu>
              </div>
              <button className="btn-ghost" onClick={newChat} disabled={busy}>
                <Icon d={ICONS.plus} />
                محادثة جديدة
              </button>
            </div>

            <div className="steps">
              {!steps.length && (
                <div className="hello">
                  <CoreOrb mode="idle" size={150} followPointer />
                  <Speech text="أنا هجين. احكيلي فكرتك: فيديو لايت موشن أو موقع!" />
                  {status.motionReady === false && <p className="error">محرك الرندر مش موجود على هالجهاز.</p>}
                </div>
              )}
              {steps.map((step, index) =>
                step.kind === 'tool' ? (
                  <ToolStep key={step.id} step={step} />
                ) : (
                  <div key={index} className={`msg ${step.kind}`}>
                    {step.kind === 'user' ? step.text : <Rich text={step.text} />}
                  </div>
                )
              )}
              {pendingPublish && (
                <div className="glass note" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: 'rgba(157,147,255,0.45)' }}>
                  <div className="today-row">
                    <b>تأكيد النشر على HEQ Link</b>
                    <span className="muted small">
                      {models?.heqLinkPublish
                        ? `${models.heqLinkPublish.remainingToday} من ${models.heqLinkPublish.dailyLimit} متبقٍ اليوم`
                        : ''}
                    </span>
                  </div>
                  <textarea
                    value={publishText}
                    onChange={(e) => setPublishText(e.target.value)}
                    rows={3}
                    style={{ width: '100%', padding: 8, borderRadius: 10, background: 'rgba(0,0,0,0.3)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
                  />
                  {pendingPublish.video_path && (
                    <video src={`heq-file://project/${pendingPublish.video_path}`} controls style={{ maxHeight: 200, borderRadius: 10 }} />
                  )}
                  {Array.isArray(pendingPublish.image_paths) && pendingPublish.image_paths.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      {pendingPublish.image_paths.slice(0, 4).map((p) => (
                        <img key={p} src={`heq-file://project/${p}`} alt="" style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 8 }} />
                      ))}
                    </div>
                  )}
                  {showPublishSchedule && (models?.heqLinkPublish?.scheduleMode === 'manual' || models?.heqLinkPublish?.scheduleMode === 'auto') && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input
                        type="datetime-local"
                        dir="ltr"
                        value={publishScheduleVal}
                        onChange={(e) => setPublishScheduleVal(e.target.value)}
                        style={{ flex: 1, padding: 6, borderRadius: 8, background: '#15141f', color: '#fff', border: '1px solid rgba(255,255,255,0.15)' }}
                      />
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={publishBusy || !publishScheduleVal}
                        onClick={() => {
                          const d = new Date(publishScheduleVal);
                          if (Number.isNaN(d.getTime())) return;
                          setPublishBusy(true);
                          window.heq.confirmPublish(pendingPublish.id, { action: 'publish', content: publishText, publish_at: d.toISOString() });
                        }}
                      >
                        تأكيد الجدولة
                      </button>
                    </div>
                  )}
                  {publishError && (
                    <p className="error small">
                      {publishError} — يمكنك تعديل المنشور أعلاه وإعادة المحاولة.
                    </p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={publishBusy || !publishText.trim()}
                      onClick={() => {
                        setPublishBusy(true);
                        window.heq.confirmPublish(pendingPublish.id, { action: 'publish', content: publishText, publish_at: null });
                      }}
                    >
                      نشر الآن
                    </button>
                    {(models?.heqLinkPublish?.scheduleMode === 'manual' || models?.heqLinkPublish?.scheduleMode === 'auto') && (
                      <button type="button" className="btn-ghost" disabled={publishBusy} onClick={() => setShowPublishSchedule((v) => !v)}>
                        جدولة
                      </button>
                    )}
                    {models?.heqLinkPublish?.scheduleMode === 'auto' && (
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={publishBusy || !publishText.trim()}
                        onClick={() => {
                          setPublishBusy(true);
                          window.heq.confirmPublish(pendingPublish.id, { action: 'publish', content: publishText, publish_at: 'auto' });
                        }}
                      >
                        أفضل وقت
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={publishBusy}
                      onClick={() => {
                        setPublishBusy(true);
                        window.heq.confirmPublish(pendingPublish.id, { action: 'cancel' });
                      }}
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
              {busy && (
                <div className="thinking">
                  <CoreOrb mode={mood} size={26} />
                  {working ? 'هجين عم يشتغل…' : 'هجين عم يفكر…'}
                </div>
              )}
              <div ref={end} />
            </div>

            <footer className="composer-wrap">
              {matches.length > 0 && (
                <div className="slash-menu glass-strong" role="listbox">
                  {matches.map((item, index) => (
                    <button
                      key={item.name}
                      role="option"
                      aria-selected={index === pick}
                      className={`menu-item ${index === pick ? 'active' : ''}`}
                      onMouseEnter={() => setPick(index)}
                      onClick={() => choose(item)}
                    >
                      <span className="model-name">
                        /{item.name} <span className="muted small">{item.title}</span>
                      </span>
                      <span className="muted small">{item.description}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="composer-tabs">
                <div className="mode-switch" role="radiogroup" aria-label="طريقة الشغل">
                  <button role="radio" aria-checked={mode === 'ask'} className={mode === 'ask' ? 'on' : ''} onClick={() => setMode('ask')}>
                    يسألني قبل كل خطوة
                  </button>
                  <button role="radio" aria-checked={mode === 'auto'} className={mode === 'auto' ? 'on' : ''} onClick={() => setMode('auto')}>
                    يقرر لحاله
                  </button>
                </div>
                {recipe && (
                  <span className="recipe-chip">
                    /{recipe.name}
                    <button onClick={() => setRecipe(null)} aria-label="شيل المهارة">
                      <Icon d={ICONS.close} />
                    </button>
                  </span>
                )}
              </div>
              <div className="composer">
                <textarea
                  value={input}
                  placeholder={recipe ? `احكيلي فكرتك، وبمشي على مهارة «${recipe.title}»…` : 'احكي لهجين فكرتك، أو اكتب / لتختار مهارة…'}
                  onChange={(event) => {
                    setInput(event.target.value);
                    setPick(0);
                  }}
                  onKeyDown={(event) => {
                    if (matches.length) {
                      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        setPick((current) => (current + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
                        return;
                      }
                      if (event.key === 'Enter' || event.key === 'Tab') {
                        event.preventDefault();
                        choose(matches[Math.min(pick, matches.length - 1)]);
                        return;
                      }
                    }
                    if (event.key === 'Escape' && slash) setInput('');
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      send();
                    }
                  }}
                />
                <button className="send-icon" disabled={busy || !input.trim() || Boolean(slash)} onClick={send} aria-label="إرسال" title="إرسال">
                  <Icon d={ICONS.send} />
                </button>
              </div>
            </footer>
          </main>

          {showPreview && (
            <section className="preview glass">
              <div className="panel-head">
                <span className="label">المعاينة</span>
                <button className="icon-button small" onClick={() => setShowPreview(false)} title="سكّر">
                  <Icon d={ICONS.close} />
                </button>
              </div>
              {site ? (
                <>
                  {/* The site runs with scripts but cut off from the app and the computer. */}
                  <iframe key={site} className="site" src={`heq-file://project/${site}`} sandbox="allow-scripts allow-forms" title="معاينة الموقع" />
                  <div className="site-actions">
                    <button className="btn-ghost" onClick={() => window.heq.openPage(site.split('?')[0])}>
                      افتح بالمتصفح
                    </button>
                    <button className="btn-ghost" onClick={() => setSite('')} disabled={!video}>
                      رجوع للفيديو
                    </button>
                  </div>
                </>
              ) : video ? (
                <>
                  <video key={video} src={`heq-file://project/${video}`} controls />
                  <DesktopShareToHeqLink videoPath={video} user={status.user} />
                </>
              ) : (
                <div className="empty muted">الفيديو أو الموقع بيظهر هون</div>
              )}
              {(site || video) && (
                <button className="reveal" onClick={() => window.heq.reveal((site || video).split('?')[0])}>
                  افتح مكان الملف على جهازك
                </button>
              )}
              {/* The path that led here: each step of this conversation, in order. */}
              {work.length > 0 && (
                <div className="work">
                  <div className="label">خطوات الشغل</div>
                  {work.map((step) => (
                    <div key={step.id} className={`work-step ${step.state}`}>
                      <span className={`dot ${step.state}`} />
                      <span>{step.state === 'running' ? step.stages[step.stages.length - 1] || TOOL_NAMES[step.name] : TOOL_NAMES[step.name] || step.name}</span>
                      {Boolean(step.args.path || step.args.spec || step.args.name) && <code>{String(step.args.path || step.args.spec || step.args.name)}</code>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
