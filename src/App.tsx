import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CoreOrb } from './CoreOrb';
import { PersonaPicker } from './live/PersonaPicker';
import { PersonaArt } from './live/PersonaArt';
import { HajeenAtWork, StepIcon, iconForTool } from './icons/HeqIcons';
import { personaById, saveVoice, savedVoice } from './live/personas';
import { FileTree } from './FileTree';
import { WelcomeShowcase } from './welcome/WelcomeShowcase';
import {
  DesktopLightMotionStudio,
  DesktopVideoDropZone,
  pickDesktopMedia,
  type DesktopDropAction,
  type PickedMediaInfo,
} from './LightMotionStudio';
import { Rich } from './Rich';
import { Account, type ThemeMode, type TonePreference } from './Account';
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
type EmailDraft = { id: string; from: string; to: string; cc: string; subject: string; body: string; reply_to_id?: string };

// An email Hajeen prepared: read it, edit it (pencil) or send it (paper plane). Nothing is sent from anywhere else.
function EmailCard({ draft }: { draft: EmailDraft }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ to: draft.to, cc: draft.cc, subject: draft.subject, body: draft.body });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));
  const decide = async (action: 'send' | 'cancel') => {
    setBusy(true);
    await window.heq.decideEmail?.(draft.id, action === 'send' ? { action, ...f } : { action });
  };
  return (
    <div className="mail-card" role="group" aria-label="إيميل جاهز للإرسال">
      <div className="mail-head">
        <span className="ask-icon" aria-hidden="true">
          <Icon d="M4 6h16v12H4zM4 7l8 6 8-6" size={18} />
        </span>
        <div className="mail-head-text">
          <b>{draft.reply_to_id ? 'ردّ جاهز للإرسال' : 'إيميل جاهز للإرسال'}</b>
          {draft.from && <span dir="ltr">{draft.from}</span>}
        </div>
        <div className="ask-actions">
          <button type="button" className={`ask-btn ${editing ? 'is-on' : ''}`} onClick={() => setEditing((e) => !e)} disabled={busy} title={editing ? 'خلصت تعديل' : 'تعديل'} aria-label="تعديل">
            <Icon d={editing ? 'M5 12l5 5L19 7' : 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'} size={16} />
          </button>
          <button type="button" className="ask-btn is-yes" onClick={() => void decide('send')} disabled={busy || !f.to.trim()} title="إرسال" aria-label="إرسال">
            <Icon d="M22 2L11 13M22 2l-7 20-4-9-9-4z" size={16} />
          </button>
          <button type="button" className="ask-btn is-no" onClick={() => void decide('cancel')} disabled={busy} title="إلغاء" aria-label="إلغاء">
            <Icon d="M6 6l12 12M18 6L6 18" size={16} />
          </button>
        </div>
      </div>
      <div className="mail-fields">
        <label className="mail-row">
          <span>إلى</span>
          {editing ? <input value={f.to} onChange={set('to')} dir="ltr" /> : <em dir="ltr">{f.to}</em>}
        </label>
        {(editing || f.cc) && (
          <label className="mail-row">
            <span>نسخة</span>
            {editing ? <input value={f.cc} onChange={set('cc')} dir="ltr" placeholder="اختياري" /> : <em dir="ltr">{f.cc}</em>}
          </label>
        )}
        <label className="mail-row">
          <span>الموضوع</span>
          {editing ? <input value={f.subject} onChange={set('subject')} dir="auto" /> : <em dir="auto">{f.subject}</em>}
        </label>
      </div>
      {editing ? <textarea className="mail-body" value={f.body} onChange={set('body')} dir="auto" rows={8} /> : <div className="mail-body" dir="auto">{f.body}</div>}
      {busy && <div className="mail-sending">جارٍ الإرسال…</div>}
    </div>
  );
}

type PendingCommandRequest = {
  id: string;
  command: string;
  cwd?: string;
  risk: 'safe' | 'standard' | 'dangerous' | 'open' | 'control' | 'email';
  open?: { kind: 'file' | 'folder' | 'app' | 'url' | 'control' | 'email'; kindName: string; label: string };
};
type VideoFrameItem = { second: number; mimeType?: string; data: string };
type AttachmentItem = {
  id: string;
  kind: 'image' | 'video' | 'file';
  name: string;
  size?: number;
  mimeType?: string;
  dataBase64?: string;
  previewUrl?: string;
  textContent?: string;
  projectPath?: string;
  durationSeconds?: number;
  width?: number;
  height?: number;
  frames?: VideoFrameItem[];
};
type FileItem = { path: string; bytes: number };
type Project = { dir: string; name: string; files: FileItem[] };
type ModelId = 'auto' | 'pro' | 'hybrid' | 'lite';
type AgentMode = 'plan' | 'ask' | 'auto';
type InspectorTab = 'browser' | 'tasks' | 'terminal' | 'code' | 'preview';
type BrowserState = { open: boolean; url: string; title: string; loading: boolean; consoleCount: number; screenshot?: string; agentActive?: boolean };
type PickedElement = { ok: boolean; cancelled?: boolean; error?: string; selector?: string; tag?: string; text?: string; html?: string; url?: string };
type ManualTerminalEntry = {
  id: string;
  command: string;
  output: string;
  state: 'running' | 'done' | 'failed';
  exitCode?: number;
  durationMs?: number;
  source: 'user';
};
type RoutedInfo = { tier?: string; reason?: string; provider?: string };
type DiffInfo = { added: number; removed: number; lineStart?: number; preview?: string };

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
type ModelOption = {
  id: ModelId;
  name: string;
  badge?: string;
  description?: string;
  available: boolean;
};
type Models = {
  models: ModelOption[];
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
const PAGE_TITLES: Record<Page, string> = { chat: '', history: 'المحادثات والمشاريع', plans: 'الخطط والرصيد', account: 'إعدادات الحساب والوكيل' };
type Meter = { used: number; limit: number };
type ToolStepData = {
  kind: 'tool';
  id: string;
  name: string;
  args: Record<string, unknown>;
  state: 'running' | 'done' | 'failed';
  stages: string[];
  progress?: number;
  output?: string;
  exitCode?: number;
  durationMs?: number;
  diff?: DiffInfo;
  error?: string;
  detail?: string;
  startedAt?: number;
};
type Step =
  | { kind: 'user' | 'text' | 'notice' | 'stop' | 'screen_note'; text: string; routed?: RoutedInfo | null; attachments?: AttachmentItem[] }
  | ToolStepData;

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
      saveChat: (steps: unknown[], asRun?: boolean) => Promise<void>;
      openChat: (id: string) => Promise<{ id: string; steps: any[] } | null>;
      resumeRun?: () => Promise<{ id: string } | null>;
      detachChat?: () => Promise<{ id: string }>;
      deleteChat: (id: string) => Promise<{ id: string; title: string; updated: number; count: number }[]>;
      reveal: (relative: string) => Promise<void>;
      readFile: (relative: string) => Promise<{ ok: boolean; path?: string; content?: string; error?: string }>;
      pickAttachments?: () => Promise<AttachmentItem[]>;
      openPage: (relative: string) => Promise<unknown>;
      models: () => Promise<Models | null>;
      stt?: (payload: { audioBase64: string; mimeType: string }) => Promise<{ ok: boolean; text?: string; error?: string }>;
      tts?: (payload: { text: string; voice?: string }) => Promise<{ ok: boolean; mimeType?: string; audioBase64?: string; error?: string; retryAfterSeconds?: number }>;
      // Real-time live voice in the floating window (electron/main.cjs openLiveWindow).
      liveOpen?: (voice: string) => Promise<unknown>;
      liveClose?: () => Promise<unknown>;
      liveMinute?: () => Promise<{ ok: boolean; error?: string; status?: number }>;
      liveToken?: (voice: string) => Promise<{ ok: boolean; token?: string; model?: string; voice?: string; error?: string }>;
      liveTask?: (task: string) => void;
      liveStopAgent?: () => void;
      liveAgentUpdate?: (update: { running: boolean; task: string; recent: string[]; final: string }) => void;
      liveShowApp?: () => void;
      onLive?: (channel: 'live:task' | 'live:stopAgent' | 'live:agent' | 'live:closed' | 'live:confirm' | 'live:confirmDone' | 'live:email' | 'live:emailDone', callback: (data: any) => void) => () => void;
      live?: (payload: {
        event: 'utterance' | 'agent_done' | 'agent_progress';
        utterance?: string;
        history?: { role: 'user' | 'model'; text: string }[];
        agent?: { running: boolean; task: string; recent: string[]; final: string };
      }) => Promise<{ ok: boolean; say?: string; action?: 'none' | 'dispatch' | 'stop'; task?: string; error?: string }>;
      credits: () => Promise<any>;
      syncHeqLink: () => Promise<{ ok: boolean; status?: Status; error?: string }>;
      shareVideoToHeqLink: (
        relative: string,
        options?: { description?: string; privacy_level?: 'everyone' | 'connections' | 'none'; duration?: number }
      ) => Promise<ShareResult>;
      agentPosts: () => Promise<any>;
      confirmPublish: (id: string, decision: { action: 'publish' | 'cancel'; content?: string; publish_at?: string | null }) => Promise<any>;
      confirmCommand: (id: string, decision: { action: 'allow' | 'always' | 'deny' }) => Promise<any>;
      decideEmail?: (id: string, decision: { action: 'send' | 'cancel'; to?: string; cc?: string; subject?: string; body?: string }) => Promise<any>;
      gmailStatus?: () => Promise<{ connected: boolean; email?: string }>;
      gmailConnect?: () => Promise<{ connected: boolean; email?: string; error?: string }>;
      gmailDisconnect?: () => Promise<{ connected: boolean }>;
      abort: () => Promise<any>;
      browserOpen?: (url: string) => Promise<{ ok: boolean; url?: string; title?: string; error?: string }>;
      browserShow?: () => Promise<{ open: boolean }>;
      browserClose?: () => Promise<{ open: boolean }>;
      browserPick?: () => Promise<PickedElement>;
      runTerminal?: (command: string, cwd?: string) => Promise<{ ok: boolean; id?: string; error?: string }>;
      abortTerminal?: () => Promise<any>;
      openExternal: (url: string) => Promise<unknown>;
      send: (text: string, model: ModelId, choice?: { mode: AgentMode; tone?: TonePreference; recipe?: string; attachments?: AttachmentItem[] }) => Promise<void>;
      recipes: () => Promise<Recipe[]>;
      readRecipe: (name: string) => Promise<(Recipe & { body: string }) | null>;
      saveRecipe: (recipe: { name: string; title: string; description: string; body: string }, previousName?: string) => Promise<{ name: string; error?: string }>;
      deleteRecipe: (name: string) => Promise<{ error?: string }>;
      openRecipesFolder: () => Promise<unknown>;
      reset: () => Promise<void>;
      onAuth: (listener: (status: Status) => void) => void;
      onAuthEvent: (listener: (event: { type: 'started' | 'cancelled' | 'expired'; code?: string }) => void) => void;
      onAgent: (listener: (event: any) => void) => void;
      onBrowser?: (listener: (state: BrowserState) => void) => void;
      onTerminal?: (listener: (event: any) => void) => void;
    };
  }
}

const TOOL_NAMES: Record<string, string> = {
  list_project_files: 'استكشاف ملفات المشروع',
  find_files: 'البحث عن الملفات',
  grep_search: 'البحث في الكود',
  read_file: 'قراءة ملف',
  write_file: 'إنشاء / كتابة ملف',
  edit_file: 'تعديل ملف',
  delete_file: 'حذف ملف',
  move_file: 'نقل / إعادة تسمية ملف',
  run_command: 'تنفيذ أمر في الطرفية',
  web_search: 'بحث في الويب',
  fetch_url: 'قراءة صفحة ويب',
  browser_open: 'فتح المتصفح',
  browser_snapshot: 'قراءة المتصفح',
  browser_click: 'النقر داخل المتصفح',
  browser_type: 'الكتابة في المتصفح',
  browser_scroll: 'تصفّح الصفحة',
  browser_console: 'فحص أخطاء المتصفح',
  preview_site: 'معاينة موقع الويب',
  builder_build: 'المساعد البنّاء بنى الموقع',
  builder_fix: 'المساعد البنّاء صلّح الموقع',
  builder_build_video: 'المساعد البنّاء بنى الفيديو بالكود',
  builder_fix_video: 'المساعد البنّاء صلّح الفيديو',
  write_script: 'كتابة النص الصوتي',
  plan_video: 'تخطيط مشاهد الفيديو',
  compose_video: 'تنسيق الفيديو والصوت',
  check_video: 'فحص جودة الإطارات',
  inspect_video_file: 'قص وقراءة لقطات الفيديو',
  probe_media: 'فحص خصائص الفيديو والصوت',
  make_contact_sheet: 'إنشاء شبكة لقطات للفيديو',
  cut_video_clip: 'قص مقطع فيديو محلياً',
  map_workspace_project: 'فهم بنية المشروع وحفظ خريطته',
  render_video: 'تصدير الفيديو محلياً',
  import_files: 'استيراد ملفات خارجية',
  measure_audio: 'تحليل الصوت والتوقيت',
  read_skill: 'تحميل مهارة',
  save_skill: 'حفظ مهارة جديدة',
  publish_to_heq_link: 'تجهيز منشور لـ HEQ Link',
};

const LIVE_TOOL_VERBS: Record<string, string> = {
  list_project_files: 'يستكشف ملفات المشروع…',
  find_files: 'يبحث عن الملفات…',
  grep_search: 'يبحث داخل الكود…',
  read_file: 'يقرأ الملف…',
  write_file: 'يكتب الكود…',
  edit_file: 'يعدّل الملف…',
  delete_file: 'يحذف الملف…',
  move_file: 'ينقل الملف…',
  run_command: 'ينفّذ أمراً في الطرفية…',
  web_search: 'يبحث في الويب…',
  fetch_url: 'يقرأ الصفحة…',
  browser_open: 'يفتح المتصفح…',
  browser_snapshot: 'يقرأ المتصفح ويفحص الصفحة…',
  browser_click: 'ينقر داخل المتصفح…',
  browser_type: 'يكتب في المتصفح…',
  browser_scroll: 'يتصفّح الصفحة…',
  browser_console: 'يفحص أخطاء المتصفح…',
  preview_site: 'يجهّز المعاينة الحية…',
  builder_build: 'هجين بعت الفكرة للمساعد البنّاء، وهو عم يبني الموقع…',
  builder_fix: 'هجين بعت ملاحظاته للمساعد البنّاء، وهو عم يصلّح…',
  builder_build_video: 'هجين بعت خطة الفيديو للمساعد البنّاء، وهو عم يكتب المشاهد بالكود…',
  builder_fix_video: 'هجين بعت ملاحظات الإطارات للمساعد البنّاء، وهو عم يصلّح الفيديو…',
  write_script: 'يكتب النص الصوتي…',
  plan_video: 'يخطّط مشاهد الفيديو…',
  compose_video: 'ينسّق الفيديو والصوت…',
  check_video: 'يفحص الإطارات…',
  inspect_video_file: 'يقص لقطات الفيديو على جهازك ويقرأها…',
  probe_media: 'يفحص مدة وجودة الملف محلياً…',
  make_contact_sheet: 'ينشئ شبكة لقطات من الفيديو…',
  cut_video_clip: 'يقص المقطع المحدد على جهازك…',
  map_workspace_project: 'يحلّل بنية المشروع ويبني خريطته…',
  render_video: 'يصدّر الفيديو على جهازك…',
  publish_to_heq_link: 'يجهّز المنشور للمراجعة…',
  open_on_computer: 'يفتح على جهازك…',
  screen_look: 'يشوف الشاشة…',
  computer_click: 'يكبس على الشاشة…',
  computer_type: 'يكتب…',
  computer_key: 'يضغط على الكيبورد…',
  computer_scroll: 'يمرّر…',
  computer_drag: 'يسحب…',
  email_search: 'يدوّر بإيميلاتك…',
  email_read: 'يقرأ الإيميل…',
  email_draft: 'يحضّر الإيميل…',
};

const DEFAULT_MODELS: ModelOption[] = [
  { id: 'auto', name: 'HEQ Auto', badge: 'تلقائي ذكي', description: 'يوازن تلقائياً بين السرعة والعمق حسب طبيعة المهمة وحجم المشروع', available: true },
  { id: 'pro', name: 'HEQ Pro', badge: 'عميق', description: 'تحليل أعمق للبرمجة المعقدة، أوامر الطرفية، والتخطيط المعماري الدقيق', available: true },
  { id: 'hybrid', name: 'HEQ Hybrid', badge: 'هجين متقدم', description: 'قدرة هجينة مضاعفة للمشاريع الثقيلة والمراجعة العميقة وإصلاح الأخطاء الصعبة', available: true },
  { id: 'lite', name: 'HEQ Lite', badge: 'سريع', description: 'استجابة فورية واقتصادية للتعديلات الخفيفة والأسئلة السريعة', available: true },
];

const PLAN_NAMES: Record<string, string> = { free: 'مجانية', pro: 'HEQ Pro', studio: 'HEQ Pro+', owner: 'المالك' };

const tokens = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`);

function untilRenewal(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const minutes = Math.max(0, Math.round((next.getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
}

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
  } catch {}
}
function rememberedStr<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const val = localStorage.getItem(key) as T | null;
    return val && allowed.includes(val) ? val : fallback;
  } catch {
    return fallback;
  }
}
function rememberStr(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function fileBadge(filePath: string): { label: string; cls: string } {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  if (ext === 'ts' || ext === 'tsx') return { label: 'TS', cls: 'ext-ts' };
  if (ext === 'js' || ext === 'cjs' || ext === 'mjs' || ext === 'jsx') return { label: 'JS', cls: 'ext-js' };
  if (ext === 'css' || ext === 'scss') return { label: 'CSS', cls: 'ext-css' };
  if (ext === 'html' || ext === 'htm') return { label: 'HTML', cls: 'ext-html' };
  if (ext === 'json') return { label: 'JSON', cls: 'ext-json' };
  if (ext === 'md') return { label: 'MD', cls: 'ext-md' };
  if (ext === 'mp4' || ext === 'webm' || ext === 'mov') return { label: 'MP4', cls: 'ext-vid' };
  if (ext === 'py') return { label: 'PY', cls: 'ext-py' };
  return { label: ext.slice(0, 4).toUpperCase() || 'FILE', cls: 'ext-other' };
}

function Speech({ text }: { text: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    const timer = setInterval(() => setCount((current) => (current >= text.length ? (clearInterval(timer), current) : current + 1)), 20);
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

const Mark = ({ size = 26 }: { size?: number }) => <img src="./logo-mark.png" width={size} height={size} alt="" style={{ transform: 'scale(1.32)' }} />;

const Icon = ({ d, size = 17 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const ICONS = {
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  panel: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM15 3v18',
  terminal: 'M4 17l6-6-6-6M12 19h8',
  code: 'M16 18l6-6-6-6M8 6l-6 6 6 6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
  play: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9l5 3-5 3z',
  spark: 'M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9z',
  check: 'M5 12l5 5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  send: 'M12 19V5M5 12l7-7 7 7',
  stop: 'M6 6h12v12H6z',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  attach: 'M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48',
  image: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8.5 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM20 15l-5-5L5 20',
  sun: 'M12 3v2M12 19v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M3 12h2M19 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z',
  mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8',
  volume: 'M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14',
  copy: 'M9 9h10v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  menu: 'M4 7h16M4 12h16M4 17h16',
  calendar: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 2v4M8 2v4M4 10h16',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
  target: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  waves: 'M2 12h2M6 8v8M10 5v14M14 8v8M18 10v4M22 12h0',
  paperPlane: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
};

function toolIconPath(name: string): string {
  if (name === 'run_command') return ICONS.terminal;
  if (name === 'grep_search' || name === 'find_files') return ICONS.search;
  if (name === 'edit_file' || name === 'write_file' || name === 'delete_file' || name === 'move_file') return ICONS.edit;
  if (name === 'read_file' || name === 'list_project_files') return ICONS.file;
  if (name.startsWith('browser_') || name === 'web_search' || name === 'fetch_url' || name === 'preview_site') return ICONS.globe;
  if (name.includes('video') || name === 'write_script') return ICONS.play;
  return ICONS.spark;
}

function Menu({
  label,
  className = '',
  up = false,
  alignStart = false,
  hideChevron = false,
  title,
  children,
}: {
  label: ReactNode;
  className?: string;
  up?: boolean;
  alignStart?: boolean;
  hideChevron?: boolean;
  title?: string;
  children: (close: () => void) => ReactNode;
}) {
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
      <button type="button" className={`btn-ghost menu-button ${className}`} onClick={() => setOpen(!open)} aria-expanded={open} title={title}>
        {label}
        {!hideChevron && <Icon d={ICONS.chevron} size={14} />}
      </button>
      {open && (
        <div className={`menu-list glass-strong ${up ? 'menu-up' : ''} ${alignStart ? 'menu-start' : ''}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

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

function SignIn({ initialCode = '', authNotice = '' }: { initialCode?: string; authNotice?: string }) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState(authNotice);

  useEffect(() => setCode(initialCode), [initialCode]);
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
          وكيلك الهجين <span className="gradient">على جهازك</span>
        </h1>
        <p className="muted">برمجة، طرفية، مواقع حية، وفيديوهات موشن — سجّل الدخول بحساب HEQ Run عبر شاشة الموافقة.</p>
        {code ? (
          <>
            <p className="muted">تم فتح صفحة الموافقة في المتصفح. تأكد من الحساب والرمز ثم اضغط «السماح»:</p>
            <div className="code">{code}</div>
            <p className="muted small">بانتظار الموافقة…</p>
            <button
              className="btn-ghost"
              style={{ marginTop: 8 }}
              onClick={() => {
                setError('');
                window.heq
                  .signIn()
                  .then((result) => setCode(result.code))
                  .catch(() => setError('تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وحاول مجدداً.'));
              }}
            >
              طلب رمز جديد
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
                .catch(() => setError('تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وحاول مجدداً.'));
            }}
          >
            تسجيل الدخول عبر المتصفح
          </button>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

function DiffPreview({ preview }: { preview: string }) {
  return (
    <div className="diff-block" dir="ltr">
      {preview.split('\n').map((line, i) => {
        const cls = line.startsWith('+') ? 'diff-add' : line.startsWith('-') ? 'diff-del' : 'diff-ctx';
        return (
          <div key={i} className={`diff-line ${cls}`}>
            {line}
          </div>
        );
      })}
    </div>
  );
}

// One request can produce several messages (plan, progress, summary). Listen/Copy belong once, under the
// last message of the request — not under every message — and only once Hajeen has finished it.
function requestBounds(steps: Step[], index: number) {
  let start = index;
  while (start > 0 && steps[start - 1].kind !== 'user') start--;
  let end = index;
  while (end + 1 < steps.length && steps[end + 1].kind !== 'user') end++;
  return { start, end };
}
function isRequestEnd(steps: Step[], index: number, working: boolean) {
  const { end } = requestBounds(steps, index);
  if (working && end === steps.length - 1) return false;
  for (let i = index + 1; i <= end; i++) if (steps[i].kind === 'text') return false;
  return true;
}
function requestText(steps: Step[], index: number) {
  const { start } = requestBounds(steps, index);
  return steps
    .slice(start, index + 1)
    .filter((s) => s.kind === 'text')
    .map((s) => ('text' in s ? String(s.text) : ''))
    .join('\n\n');
}

// This project's chats, newest first, grouped by day; one click opens one.
function ChatList({ chats, query, openId, onOpen }: { chats: { id: string; title: string; updated: number; count: number }[]; query: string; openId: string; onOpen: (id: string) => void }) {
  const q = query.trim().toLowerCase();
  const shown = q ? chats.filter((c) => (c.title || '').toLowerCase().includes(q)) : chats;
  if (!shown.length) return <div className="chat-list-empty">{q ? 'ما في محادثة بهالاسم' : 'لسا ما في محادثات بهالمشروع'}</div>;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = startOfDay(new Date());
  const day = 86400000;
  const group = (t: number) => (t >= today ? 'اليوم' : t >= today - day ? 'أمس' : t >= today - 7 * day ? 'هالأسبوع' : 'أقدم');
  const when = (t: number) =>
    t >= today ? new Date(t).toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' }) : new Date(t).toLocaleDateString('ar', { day: 'numeric', month: 'short' });
  let last = '';
  return (
    <div className="chat-list">
      {shown.map((c) => {
        const g = group(c.updated);
        const head = g !== last ? g : '';
        last = g;
        return (
          <Fragment key={c.id}>
            {head && <div className="chat-list-group">{head}</div>}
            <button type="button" className={`chat-list-item ${c.id === openId ? 'on' : ''}`} onClick={() => onOpen(c.id)} title={c.title}>
              <span className="chat-list-title" dir="auto">{c.title || 'محادثة'}</span>
              <span className="chat-list-time">{when(c.updated)}</span>
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

// The side panel's views, in the order of its icon column.
const INSPECTOR_TABS = [
  ['preview', 'المعاينة', 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9l5 3-5 3z'],
  ['code', 'الكود', 'M16 18l6-6-6-6M8 6l-6 6 6 6'],
  ['tasks', 'المهام', 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'],
  ['terminal', 'الطرفية', 'M4 17l6-6-6-6M12 19h8'],
  ['browser', 'المتصفح', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'],
] as const;

// What Hajeen does on the computer and in the mail, told like a person would tell it: a small moving drawing and
// one Arabic sentence. No tool names, coordinates or raw data.
const ACTION_TOOLS = new Set(['open_on_computer', 'screen_look', 'computer_click', 'computer_type', 'computer_key', 'computer_scroll', 'computer_drag', 'email_search', 'email_read', 'email_draft']);
const KEY_NAMES: Record<string, string> = { ctrl: 'Ctrl', control: 'Ctrl', shift: 'Shift', alt: 'Alt', win: 'Win', enter: 'Enter', tab: 'Tab', esc: 'Esc', backspace: '⌫', delete: 'Del', space: 'Space', up: '↑', down: '↓', left: '←', right: '→' };
const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() || p;
const short = (s: string, n = 46) => (s.length > n ? `${s.slice(0, n)}…` : s);
function actionInfo(step: ToolStepData): { art: string; text: string; keys?: string[] } {
  const a = step.args as Record<string, any>;
  const now = step.state === 'running';
  switch (step.name) {
    case 'open_on_computer': {
      const t = String(a.target || '');
      const label = a.kind === 'url' ? (() => { try { return new URL(t).hostname.replace(/^www\./, ''); } catch { return t; } })() : a.kind === 'app' ? t : baseName(t);
      const what = a.kind === 'folder' ? `مجلد ${label}` : label;
      return { art: 'open', text: `${now ? 'يفتح' : 'فتح'} ${what}` };
    }
    case 'screen_look':
      return { art: 'look', text: now ? 'يشوف الشاشة…' : 'شاف الشاشة' };
    case 'computer_click':
      return { art: 'click', text: a.double ? 'كبس مرتين' : a.button === 'right' ? 'كبس كبسة يمين' : now ? 'يكبس…' : 'كبس' };
    case 'computer_type':
      return { art: 'type', text: `${now ? 'يكتب' : 'كتب'} «${short(String(a.text || ''))}»` };
    case 'computer_key':
      return { art: 'key', text: now ? 'يضغط' : 'ضغط', keys: String(a.keys || '').split('+').map((k) => KEY_NAMES[k.trim().toLowerCase()] || k.trim().toUpperCase()) };
    case 'computer_scroll':
      return { art: 'scroll', text: a.direction === 'up' ? 'مرّر لفوق' : 'مرّر لتحت' };
    case 'computer_drag':
      return { art: 'drag', text: now ? 'يسحب…' : 'سحب' };
    case 'email_search':
      return { art: 'mail', text: now ? 'يدوّر بإيميلاتك…' : 'دوّر بإيميلاتك' };
    case 'email_read':
      return { art: 'mail', text: now ? 'يقرأ الإيميل…' : 'قرأ إيميل' };
    case 'email_draft':
      return { art: 'mail', text: `${now ? 'يحضّر' : 'حضّر'} إيميل لـ ${short(String(a.to || ''), 30)}` };
    default:
      return { art: 'open', text: TOOL_NAMES[step.name] || '' };
  }
}
// Small line drawings that move while the action runs (and rest when it is done).
function ActionArt({ kind }: { kind: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg className={`act-art-svg act-${kind}`} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'look' && (
        <>
          <path {...p} d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle className="act-pupil" {...p} cx="12" cy="12" r="3" />
        </>
      )}
      {kind === 'click' && (
        <>
          <path {...p} d="M5 3l6 16 2.2-6.8L20 10z" />
          <circle className="act-ripple" {...p} cx="5" cy="3" r="2.5" />
        </>
      )}
      {kind === 'type' && (
        <>
          <rect {...p} x="2" y="6" width="20" height="12" rx="2" />
          <path className="act-keys" {...p} d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
        </>
      )}
      {kind === 'key' && (
        <>
          <rect className="act-cap" {...p} x="4" y="5" width="16" height="13" rx="3" />
          <path {...p} d="M8 15h8" />
        </>
      )}
      {kind === 'scroll' && (
        <>
          <rect {...p} x="7" y="3" width="10" height="18" rx="5" />
          <path className="act-wheel" {...p} d="M12 7v3" />
        </>
      )}
      {kind === 'drag' && (
        <>
          <path {...p} d="M5 12h14M15 8l4 4-4 4" />
          <circle className="act-dot" {...p} cx="5" cy="12" r="1.5" />
        </>
      )}
      {kind === 'mail' && (
        <>
          <rect {...p} x="3" y="5" width="18" height="14" rx="2" />
          <path className="act-flap" {...p} d="M3 7l9 6 9-6" />
        </>
      )}
      {kind === 'open' && (
        <>
          <rect className="act-window" {...p} x="3" y="4" width="18" height="16" rx="2" />
          <path {...p} d="M3 8h18M6 6h.01M8.5 6h.01" />
        </>
      )}
    </svg>
  );
}
function ActionStep({ step }: { step: ToolStepData }) {
  const info = actionInfo(step);
  const bad = step.state === 'failed';
  return (
    <div className={`act-row is-${step.state}`}>
      <span className="act-art">
        <StepIcon id={iconForTool(step.name)} state={step.state === 'running' ? 'running' : bad ? 'failed' : 'done'} size={18} />
      </span>
      <span className="act-text" dir="auto">
        {info.text}
        {info.keys && (
          <span className="act-keycaps" dir="ltr">
            {info.keys.map((k, i) => (
              <kbd key={i}>{k}</kbd>
            ))}
          </span>
        )}
      </span>
      {step.state !== 'running' && (
        <span className="result-mark" title={bad ? 'فشل' : 'تم'}>
          <StepIcon id={bad ? 'result-failed' : 'result-done'} state={bad ? 'failed' : 'done'} size={15} label={bad ? 'فشل' : 'تم'} />
        </span>
      )}
      {bad && step.error && <span className="act-error">{short(step.error, 90)}</span>}
    </div>
  );
}

function ToolStep({ step, onOpenFile, onOpenTerminal, onOpenBrowser }: { step: ToolStepData; onOpenFile?: (p: string) => void; onOpenTerminal?: () => void; onOpenBrowser?: () => void }) {
  if (ACTION_TOOLS.has(step.name)) return <ActionStep step={step} />;
  return <TechStep step={step} onOpenFile={onOpenFile} onOpenTerminal={onOpenTerminal} onOpenBrowser={onOpenBrowser} />;
}

function TechStep({ step, onOpenFile, onOpenTerminal, onOpenBrowser }: { step: ToolStepData; onOpenFile?: (p: string) => void; onOpenTerminal?: () => void; onOpenBrowser?: () => void }) {
  const isTerminal = step.name === 'run_command';
  const isBrowser = step.name.startsWith('browser_');
  const hasDiff = Boolean(step.diff?.preview);
  // Calm & minimal by default (collapsed like Antigravity's compact activity rows; auto-opens only on error).
  const [open, setOpen] = useState(() => step.state === 'failed');

  useEffect(() => {
    if (step.state === 'failed') setOpen(true);
  }, [step.state]);

  const target = String(step.args.command || step.args.url || step.args.path || step.args.query || step.args.pattern || step.args.spec || step.args.name || '');
  const title =
    step.state === 'running'
      ? step.stages[step.stages.length - 1] || LIVE_TOOL_VERBS[step.name] || 'يعمل هجين…'
      : TOOL_NAMES[step.name] || step.name;
  const filePath = typeof step.args.path === 'string' ? step.args.path : '';

  return (
    <div className={`tool-flow ${step.state}`}>
      <button type="button" className="tool-flow-head" onClick={() => setOpen(!open)}>
        <span className={`tool-glyph ${step.state}`}>
          <StepIcon id={iconForTool(step.name)} state={step.state === 'running' ? 'running' : step.state === 'failed' ? 'failed' : 'done'} size={18} />
        </span>
        <span className="tool-flow-title">{title}</span>
        {target && <code className="tool-flow-target">{target}</code>}
        <span className="tool-flow-meta">
          {step.diff && (
            <span className="diff-pills" dir="ltr">
              <span className="diff-pill-add">+{step.diff.added}</span>
              <span className="diff-pill-del">-{step.diff.removed}</span>
            </span>
          )}
          {/* The result is an icon, not a word: done or failed (a failed command keeps its exit code beside it). */}
          {step.state !== 'running' && (() => {
            const bad = step.state === 'failed' || (isTerminal && typeof step.exitCode === 'number' && step.exitCode !== 0);
            return (
              <span className="result-mark" title={bad ? 'فشل' : 'تم'}>
                <StepIcon id={bad ? 'result-failed' : 'result-done'} state={bad ? 'failed' : 'done'} size={16} label={bad ? 'فشل' : 'تم'} />
                {bad && isTerminal && typeof step.exitCode === 'number' && <span className="muted small" dir="ltr">{step.exitCode}</span>}
              </span>
            );
          })()}
          {typeof step.durationMs === 'number' && step.durationMs > 0 && (
            <span className="muted small" dir="ltr">
              {(step.durationMs / 1000).toFixed(1)}s
            </span>
          )}
          {step.state === 'running' && step.progress !== undefined && <span className="pct">{Math.round(step.progress * 100)}%</span>}
          {isBrowser && onOpenBrowser && (
            <span
              className="flow-jump-link"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBrowser();
              }}
            >
              المتصفح
            </span>
          )}
          <span className={`chev ${open ? 'open' : ''}`}>
            <Icon d={ICONS.chevron} size={13} />
          </span>
        </span>
      </button>

      {step.state === 'running' && step.progress !== undefined && (
        <div className="tool-flow-progress">
          <div className="bar thin">
            <div style={{ width: `${step.progress * 100}%` }} />
          </div>
        </div>
      )}

      {step.state === 'failed' && step.error && <p className="tool-flow-error">{step.error}</p>}

      {open && (
        <div className="tool-flow-body">
          {step.stages.length > 1 && (
            <ol className="stages">
              {step.stages.map((stage, index) => (
                <li key={index} className={index === step.stages.length - 1 && step.state === 'running' ? 'now' : ''}>
                  {stage}
                </li>
              ))}
            </ol>
          )}

          {isTerminal && (
            <div className="term-inline" dir="ltr">
              <div className="term-cmd-row">
                <span className="term-prompt">$</span>
                <span>{String(step.args.command || '')}</span>
                {onOpenTerminal && (
                  <button type="button" className="term-open-btn" onClick={onOpenTerminal}>
                    فتح بالطرفية
                  </button>
                )}
              </div>
              <pre className="term-out">{step.output || (step.state === 'running' ? 'جارٍ التشغيل…' : '(لا توجد مخرجات)')}</pre>
            </div>
          )}

          {hasDiff && step.diff?.preview && (
            <div className="diff-wrap">
              <DiffPreview preview={step.diff.preview} />
              {filePath && onOpenFile && (
                <button type="button" className="link small" style={{ marginTop: 6 }} onClick={() => onOpenFile(filePath)}>
                  فتح {filePath} في عارض الكود
                </button>
              )}
            </div>
          )}

          {!isTerminal && !hasDiff && step.detail && (
            <pre className="tool-raw" dir="ltr">
              {step.detail}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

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
const Check = () => <Icon d={ICONS.check} size={15} />;

function Plans({
  models,
  usage,
  user,
  server = 'https://app.heqrun.com',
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
        { label: 'التصدير المحلي وأوامر الطرفية', value: 0 },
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
      setSyncNote('تم تحديث الاشتراك والمزايا من HEQ Link بنجاح.');
    } else {
      setSyncNote(res?.error || 'تعذرت المزامنة حالياً.');
    }
    setSyncing(false);
  };

  return (
    <div className="page plans-page">
      <div>
        <h1>
          باقات <span className="gradient">منظومة HEQ</span>
        </h1>
        <p className="muted">الاشتراك في HEQ Pro و HEQ Pro+ يتم عبر تطبيق HEQ Link على Google Play ويتفعّل تلقائياً في HEQ Run. التصدير المحلي وتشغيل الطرفية مجانيان دائماً.</p>
      </div>

      <div className="plans-hajeen">
        <Speech text="اشتراك واحد عبر تطبيق HEQ Link يفتح لك مستويات هجين المتقدمة في HEQ Run وكامل المنظومة." />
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
              ربط حساب HEQ Link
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
              رصيدك اليومي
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
              <span>رصيد إضافي، والمجموع {usage.remaining + usage.bonus}</span>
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
          const hasPro = Boolean(plan.ultraModel ?? limits?.ultra ?? plan.priceUsd > 0);
          const dailyPosts = plan.agentPostsDaily ?? limits?.agentPostsDaily ?? (plan.id === 'studio' ? 10 : plan.id === 'pro' ? 5 : 1);
          const insights = plan.linkInsights ?? limits?.linkInsights ?? (plan.id === 'studio' ? 'full' : plan.id === 'pro' ? 'basic' : 'none');
          const metrics = plan.agentPostMetrics ?? limits?.agentPostMetrics ?? plan.id !== 'free';
          const schedule = plan.agentSchedule ?? limits?.agentSchedule ?? (plan.id === 'studio' ? 'auto' : plan.id === 'pro' ? 'manual' : 'none');
          const features = [
            `${plan.dailyCredits} رصيد يومياً`,
            hasPro ? 'HEQ Auto و HEQ Pro و HEQ Hybrid' : 'HEQ Auto و HEQ Lite',
            `فيديو حتى ${plan.maxVideoSeconds} ثانية`,
            `${plan.maxImages} صور لكل فيديو`,
            plan.watermark ? 'علامة HEQ Run على الفيديو' : 'بدون علامة مائية',
            limits ? `ذاكرة المحادثة ${tokens(limits.context)} توكن` : '',
            limits ? `حد كل محادثة ${tokens(limits.session)} توكن` : '',
            `نشر الوكيل على HEQ Link: حتى ${dailyPosts} منشورات يومياً`,
            insights === 'full'
              ? 'إحصائيات HEQ Link الكاملة (30 يوماً + أفضل الأوقات)'
              : insights === 'basic'
              ? 'إحصائيات HEQ Link الأساسية (7 أيام)'
              : 'بدون إحصائيات HEQ Link للوكيل',
            metrics ? 'تقارير تفاعل منشورات الوكيل (24 ساعة و7 أيام)' : 'بدون تقارير تفاعل لمنشورات الوكيل',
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
                  ربط حساب HEQ Link
                </button>
              )}
            </article>
          );
        })}
      </div>

      {(!usage || usage.plan === 'free') && (
        <div data-ad-slot="heq-run-desktop-free-plan" aria-hidden="true" style={{ display: 'none' }} />
      )}

      {costs.length > 0 && (
        <div className="costs">
          {costs.map((cost) => (
            <div key={cost.label} className="glass cost">
              <span className="muted">{cost.label}</span>
              <span className="cost-value" dir="ltr">
                {cost.value === 0 ? 'مجاني' : cost.value}
                {cost.value !== 0 && <CreditSymbol size={26} />}
              </span>
            </div>
          ))}
        </div>
      )}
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
    const res = await window.heq.shareVideoToHeqLink(videoPath, { description: description.trim(), privacy_level: privacy });
    setResult(res);
    setBusy(false);
  };

  if (result?.ok) {
    return (
      <div className="glass note" style={{ marginTop: 8 }}>
        <p className="small">
          {result.moderation_status === 'pending'
            ? 'تم رفع الفيديو إلى HEQ Link وهو قيد المراجعة وسيظهر بعد الموافقة.'
            : 'تم نشر الفيديو على HEQ Link بنجاح.'}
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
        نشر على HEQ Link
      </button>
    );
  }

  return (
    <div className="glass note" style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="today-row">
        <b>نشر على HEQ Link</b>
        <button type="button" className="link" onClick={() => setOpen(false)}>
          إلغاء
        </button>
      </div>
      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={500}
        rows={2}
        placeholder="وصف مختصر للفيديو (اختياري)…"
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
  // One model for everyone: HEQ Auto picks the right depth for each task, so there is nothing to choose.
  const [model] = useState<ModelId>('auto');
  const [tone, setTone] = useState<TonePreference>(() => rememberedStr('agent.tone', 'auto', ['auto', 'msa', 'dialect'] as const));
  const [theme, setTheme] = useState<ThemeMode>(() => rememberedStr('ui.theme', 'dark', ['dark', 'light'] as const));
  const [page, setPage] = useState<Page>('chat');
  const [lmSession, setLmSession] = useState<{ media: PickedMediaInfo; action: DesktopDropAction } | null>(null);
  const [showFiles, setShowFiles] = useState(() => remembered('panel.files', true));
  const [showInspector, setShowInspector] = useState(() => remembered('panel.preview', true));
  // The project panel has two tabs: this project's chats (opened in one click) and its files.
  const [sideTab, setSideTab] = useState<'chats' | 'files'>(() => rememberedStr('panel.sideTab', 'chats', ['chats', 'files'] as const));
  const [chatList, setChatList] = useState<{ id: string; title: string; updated: number; count: number }[]>([]);
  const [openChatId, setOpenChatId] = useState('');
  // A run whose chat the user left for another one: its steps keep updating here, out of sight, until they go back.
  const awayRef = useRef<{ steps: Step[]; chatId: string; done: boolean } | null>(null);
  const [awayTick, setAwayTick] = useState(0);
  // A video chosen or dropped on the welcome screen, on its way to Light Motion.
  const [welcomeMedia, setWelcomeMedia] = useState<PickedMediaInfo | null>(null);
  const [welcomeDragging, setWelcomeDragging] = useState(false);
  const [welcomeError, setWelcomeError] = useState('');
  useEffect(() => {
    rememberStr('panel.sideTab', sideTab);
  }, [sideTab]);
  const [filesWidth, setFilesWidth] = useState(() => {
    try { return Math.min(360, Math.max(175, Number(localStorage.getItem('panel.files.w')) || 230)); } catch { return 230; }
  });
  const [inspectorWidth, setInspectorWidth] = useState(() => {
    try { return Math.min(540, Math.max(240, Number(localStorage.getItem('panel.inspector.w')) || 300)); } catch { return 300; }
  });
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('preview');
  const [browserState, setBrowserState] = useState<BrowserState>({ open: false, url: '', title: '', loading: false, consoleCount: 0, screenshot: '' });
  const [browserUrlInput, setBrowserUrlInput] = useState('http://localhost:3000');
  const [manualTerms, setManualTerms] = useState<ManualTerminalEntry[]>([]);
  const [termInput, setTermInput] = useState('');
  const [termRunning, setTermRunning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [ttsLoadingIdx, setTtsLoadingIdx] = useState<number | null>(null);
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);
  const [voicePulse, setVoicePulse] = useState(0);
  const [floaterPos, setFloaterPos] = useState<{ x: number; y: number }>({ x: 36, y: 88 });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // One audio engine for a whole spoken reply, so its sentences play back to back without clicks or hiss between them.
  const speechCtxRef = useRef<AudioContext | null>(null);
  const ttsRunIdRef = useRef(0);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  // When the server's voice service is down (e.g. its credits ran out), skip it until this time and use the system voice.
  const ttsServerDownUntilRef = useRef(0);
  const [fileQuery, setFileQuery] = useState('');
  const [activeFile, setActiveFile] = useState<{ path: string; content: string; error?: string } | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // The project panel's chats: refreshed when its tab opens, the project changes, and each time Hajeen finishes.
    if (!showFiles || sideTab !== 'chats' || busy) return;
    const t = setTimeout(() => void window.heq.chats?.().then((l) => setChatList(Array.isArray(l) ? l : [])).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [showFiles, sideTab, project?.dir, busy]);
  const [input, setInput] = useState('');
  // Live voice: a real-time call with Hajeen in a floating window (src/live). The persona is the voice he speaks with.
  const [liveOn, setLiveOn] = useState(false);
  const [liveVoice, setLiveVoice] = useState(savedVoice);
  const [personaPickerOpen, setPersonaPickerOpen] = useState(false);
  const [isPaidPlan, setIsPaidPlan] = useState(false);
  // ----- Live voice bridge: the floating window hands tasks here and hears the agent's progress back -----
  const sendTextRef = useRef<(task: string) => void>(() => {});
  const liveStatus = () => {
    // the running task's own chat, even while the user looks at another one
    const run = awayRef.current?.steps ?? steps;
    let start = run.length;
    while (start > 0 && run[start - 1].kind !== 'user') start--;
    const req = run.slice(start);
    const userStep = run[start - 1];
    const texts = req.filter((s) => s.kind === 'text').map((s) => ('text' in s ? String(s.text) : ''));
    const recent = req.slice(-8).map((s) =>
      s.kind === 'tool' ? `${LIVE_TOOL_VERBS[s.name] || s.name}${s.state === 'done' ? ' ✓' : s.state === 'failed' ? ' ✕' : ' …'}` : 'text' in s ? String(s.text).slice(0, 160) : ''
    );
    // What really happened, for the voice to report honestly: the stop/error, and every step that failed.
    const stop = [...req].reverse().find((s) => s.kind === 'stop');
    const failed = req
      .filter((s) => s.kind === 'tool' && s.state === 'failed')
      .map((s: any) => `${LIVE_TOOL_VERBS[s.name] || s.name} (${String(s.error || '').slice(0, 140)})`);
    return {
      running: busy,
      runId: runCounter.current,
      task: userStep && 'text' in userStep ? String(userStep.text) : '',
      recent: recent.filter(Boolean),
      final: texts[texts.length - 1] || '',
      error: stop && 'text' in stop ? String(stop.text) : '',
      failed,
    };
  };
  // Each run of the agent gets a number, so the call knows when the run it started has really finished.
  const runCounter = useRef(0);
  useEffect(() => {
    if (busy) runCounter.current += 1;
  }, [busy]);
  useEffect(() => {
    if (!window.heq.liveOpen) return;
    if (liveOn) void window.heq.liveOpen(liveVoice);
    else void window.heq.liveClose?.();
  }, [liveOn]);
  useEffect(() => {
    const offs = [
      window.heq.onLive?.('live:task', (task: string) => sendTextRef.current(task)),
      window.heq.onLive?.('live:stopAgent', () => void window.heq.abort()),
      window.heq.onLive?.('live:closed', () => setLiveOn(false)),
    ];
    return () => offs.forEach((off) => off?.());
  }, []);
  // The agent's progress goes to the main process always: the live call and the phone remote both read it there.
  useEffect(() => {
    window.heq.liveAgentUpdate?.(liveStatus());
  }, [liveOn, busy, steps, awayTick]);
  useEffect(() => {
    void window.heq
      .credits?.()
      .then((c: any) => setIsPaidPlan(Boolean(c?.usage?.plan && c.usage.plan !== 'free')))
      .catch(() => {});
  }, []);
  // Browser element picker ("حدّد جزءاً لتعديله")
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState('');
  const [mode, setMode] = useState<AgentMode>(() => rememberedStr('agent.mode', 'ask', ['plan', 'ask', 'auto'] as const));
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [pick, setPick] = useState(0);
  const [context, setContext] = useState<Meter>({ used: 0, limit: 0 });
  const [session, setSession] = useState<Meter & { credits: number }>({ used: 0, limit: 0, credits: 0 });
  const [lastRouted, setLastRouted] = useState<RoutedInfo | null>(null);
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
  const [pendingCommand, setPendingCommand] = useState<PendingCommandRequest | null>(null);
  const [pendingEmail, setPendingEmail] = useState<EmailDraft | null>(null);
  const [pendingAuthCode, setPendingAuthCode] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stepsRef = useRef<Step[]>([]);

  useEffect(() => {
    stepsRef.current = steps;
  }, [steps]);

  const openFileInInspector = async (filePath: string) => {
    if (filePath.endsWith('.mp4')) {
      setVideo(`${filePath}?t=${Date.now()}`);
      setSite('');
      setInspectorTab('preview');
      setShowInspector(true);
      return;
    }
    if (/\.html?$/i.test(filePath)) {
      setSite(`${filePath}?t=${Date.now()}`);
      setInspectorTab('preview');
      setShowInspector(true);
      return;
    }
    const res = await window.heq.readFile?.(filePath);
    if (res?.ok && typeof res.content === 'string') {
      setActiveFile({ path: filePath, content: res.content });
      setInspectorTab('code');
      setShowInspector(true);
    } else {
      setActiveFile({ path: filePath, content: '', error: res?.error || 'تعذر فتح الملف مباشرة.' });
      setInspectorTab('code');
      setShowInspector(true);
    }
  };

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
        setAuthNotice('تم إلغاء تسجيل الدخول من المتصفح. يمكنك المحاولة مجدداً.');
      } else if (event.type === 'expired') {
        setPendingAuthCode('');
        setAuthNotice('انتهت صلاحية رمز الدخول. اطلب رمزاً جديداً.');
      }
    });
    window.heq.onBrowser?.((next) => {
      setBrowserState((prev) => ({ ...prev, ...next }));
      if (next.url) setBrowserUrlInput(next.url);
    });
    window.heq.onTerminal?.((ev) => {
      if (ev.type === 'start') {
        setTermRunning(true);
        setManualTerms((list) => [...list, { id: ev.id, command: ev.command, output: '', state: 'running', source: 'user' }]);
      } else if (ev.type === 'chunk') {
        setManualTerms((list) =>
          list.map((item) => (item.id === ev.id ? { ...item, output: ((item.output || '') + String(ev.chunk || '')).slice(-14_000) } : item))
        );
      } else if (ev.type === 'done') {
        setTermRunning(false);
        setManualTerms((list) =>
          list.map((item) =>
            item.id === ev.id
              ? {
                  ...item,
                  state: ev.result?.ok === false ? 'failed' : 'done',
                  exitCode: typeof ev.result?.exitCode === 'number' ? ev.result.exitCode : 0,
                  durationMs: ev.result?.durationMs,
                  output: ev.result?.output ?? item.output,
                }
              : item
          )
        );
      } else if (ev.type === 'error') {
        setTermRunning(false);
        setManualTerms((list) =>
          list.map((item) => (item.id === ev.id ? { ...item, state: 'failed', exitCode: 1, output: item.output ? `${item.output}\n${ev.error}` : ev.error } : item))
        );
      }
    });
    window.heq.onAgent((event) => {
      // While the user looks at another chat, the run keeps writing into its own chat (kept aside), not the open one.
      const setRunSteps = (change: (list: Step[]) => Step[]) => {
        const away = awayRef.current;
        if (!away) return setSteps(change);
        away.steps = change(away.steps);
        setAwayTick((n) => n + 1);
      };
      const patch = (id: string, change: (step: ToolStepData) => Partial<ToolStepData>) =>
        setRunSteps((list) => list.map((step) => (step.kind === 'tool' && step.id === id ? { ...step, ...change(step) } : step)));

      if (event.type === 'text' || event.type === 'notice' || event.type === 'screen_note') {
        setRunSteps((list) => [...list, { kind: event.type, text: event.text, routed: event.routed || null }]);
      }
      if (event.type === 'tool') {
        setWorking(true);
        setRunSteps((list) => [
          ...list,
          { kind: 'tool', id: event.id, name: event.name, args: event.args || {}, state: 'running', stages: [], startedAt: Date.now() },
        ]);
        if (awayRef.current) {
          // the other chat stays as it is
        } else if (event.name === 'run_command') {
          setInspectorTab('terminal');
          setShowInspector(true);
        } else if (String(event.name || '').startsWith('browser_')) {
          setInspectorTab('browser');
          setShowInspector(true);
        }
      }
      if (event.type === 'stage') patch(event.id, (step) => ({ stages: [...step.stages, event.text] }));
      if (event.type === 'progress') patch(event.id, () => ({ progress: event.progress }));
      if (event.type === 'terminal') {
        patch(event.id, (step) => ({ output: ((step.output || '') + String(event.chunk || '')).slice(-14_000) }));
      }
      if (event.type === 'tool_done') {
        setWorking(false);
        const cmdFailed =
          event.result?.ok === false ||
          (typeof event.result?.exitCode === 'number' && event.result.exitCode !== 0);
        patch(event.id, (step) => ({
          state: cmdFailed ? 'failed' : 'done',
          progress: undefined,
          output: event.result?.output ?? step.output,
          exitCode: typeof event.result?.exitCode === 'number' ? event.result.exitCode : step.exitCode,
          durationMs: typeof event.result?.durationMs === 'number' ? event.result.durationMs : step.startedAt ? Date.now() - step.startedAt : undefined,
          diff: event.result?.diff || step.diff,
          error: cmdFailed
            ? event.result?.timedOut
              ? 'انتهت مهلة تنفيذ الأمر في الطرفية.'
              : `فشل تنفيذ الأمر (رمز الخروج ${event.result?.exitCode ?? 1})`
            : step.error,
          detail: JSON.stringify(event.result, null, 2).slice(0, 2200),
        }));
        if (event.result?.video && !awayRef.current) {
          const v = String(event.result.video);
          setVideo(v.startsWith('data:') ? v : `${v}?t=${Date.now()}`);
          setSite('');
          setInspectorTab('preview');
          setShowInspector(true);
        }
        if (event.result?.site && !awayRef.current) {
          setSite(`${event.result.site}?t=${Date.now()}`);
          setInspectorTab('preview');
          setShowInspector(true);
        }
      }
      if (event.type === 'tool_failed') {
        setWorking(false);
        patch(event.id, (step) => ({
          state: 'failed',
          progress: undefined,
          durationMs: step.startedAt ? Date.now() - step.startedAt : undefined,
          error: event.error,
          detail: event.detail,
        }));
      }
      if (event.type === 'confirm_command' && event.request) {
        setPendingCommand(event.request);
      }
      if (event.type === 'confirm_email' && event.draft) setPendingEmail(event.draft);
      if (event.type === 'email_result') setPendingEmail((d) => (d?.id === event.id ? null : d));
      if (event.type === 'command_resolved') {
        setPendingCommand(null);
      }
      if (event.type === 'confirm_publish' && event.draft) {
        setPendingPublish(event.draft);
        setPublishText(event.draft.content || '');
        setShowPublishSchedule(false);
        setPublishBusy(false);
        setPublishError('');
      }
      if (event.type === 'publish_rejected') {
        setPublishBusy(false);
        setPublishError(event.error || 'تم رفض المحتوى؛ يمكنك تعديله والمحاولة مجدداً.');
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
        if (event.routed) setLastRouted(event.routed);
        setStatus((current) => (current ? { ...current, usage: event.balance } : current));
      }
      if (event.type === 'done' || event.type === 'error') {
        setBusy(false);
        setWorking(false);
        setPendingCommand(null);
        if (event.type === 'error') setRunSteps((list) => [...list, { kind: 'stop', text: event.error }]);
        const away = awayRef.current;
        if (away) {
          // finished out of sight: saved into its own chat, and the note on screen says it is done
          away.done = true;
          if (event.chat) away.chatId = String(event.chat);
          setAwayTick((n) => n + 1);
          setTimeout(() => window.heq.saveChat(away.steps, true), 60);
        } else {
          setTimeout(() => window.heq.saveChat(stepsRef.current), 60);
          if (event.type === 'done') {
            setCheer(true);
            setTimeout(() => setCheer(false), 2000);
          }
        }
        if (event.project) setProject(event.project);
      }
    });
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (status?.signedIn) {
      window.heq.models().then(setModels);
      window.heq.recipes().then(setRecipes);
    }
  }, [status?.signedIn]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [steps, pendingCommand, pendingPublish]);
  useEffect(() => { rememberStr('agent.mode', mode); }, [mode]);
  useEffect(() => { rememberStr('agent.tone', tone); }, [tone]);
  useEffect(() => {
    rememberStr('ui.theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => { remember('panel.files', showFiles); }, [showFiles]);
  useEffect(() => { remember('panel.preview', showInspector); }, [showInspector]);
  useEffect(() => { rememberStr('panel.files.w', String(filesWidth)); }, [filesWidth]);
  useEffect(() => { rememberStr('panel.inspector.w', String(inspectorWidth)); }, [inspectorWidth]);

  const startResize = (which: 'files' | 'inspector', startX: number) => {
    const startW = which === 'files' ? filesWidth : inspectorWidth;
    const onMove = (e: MouseEvent) => {
      // RTL layout: files panel is on the right (dragging left increases width); inspector is on the left (dragging right increases width)
      const dx = e.clientX - startX;
      if (which === 'files') {
        setFilesWidth(Math.min(360, Math.max(170, Math.round(startW - dx))));
      } else {
        setInspectorWidth(Math.min(560, Math.max(230, Math.round(startW + dx))));
      }
    };
    const onUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    const latest = (project?.files || []).filter((file) => file.path.endsWith('.mp4')).pop();
    setVideo((current) => current || (latest ? `${latest.path}?t=${Date.now()}` : ''));
  }, [project]);

  // Allow `?demo=1` or `?page=account` in local Vite dev server for visual inspection.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page');
    if (p === 'account' || p === 'plans' || p === 'history') setPage(p);
    const tParam = params.get('theme');
    if (tParam === 'light' || tParam === 'dark') setTheme(tParam);
    const tabParam = params.get('tab') as InspectorTab | null;
    if (params.get('demo') === '1') {
      const t = setTimeout(() => {
        setSteps([{ kind: 'user', text: 'طوّر طبقة التوجيه الهجين في المشروع وشغّل اختبارات التحقق والبناء عبر الطرفية.' }]);
        (window as any).__heqDevDemo?.();
        setWorking(true);
        setBusy(true);
        setLastRouted({ tier: 'pro' });
        window.heq.pickAttachments?.().then((items) => {
          if (items?.length) setAttachments(items);
        });
        window.heq.readFile?.('server/providers.js').then((res) => {
          if (res?.ok && typeof res.content === 'string') setActiveFile({ path: 'server/providers.js', content: res.content });
        });
        setInspectorTab(tabParam || 'preview');
      }, 220);
      return () => clearTimeout(t);
    }
  }, []);

  const extractBrowserVideoFrames = async (file: File, count = 6): Promise<{ durationSeconds: number; width: number; height: number; frames: VideoFrameItem[] }> => {
    const objUrl = URL.createObjectURL(file);
    try {
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.muted = true;
      vid.playsInline = true;
      vid.src = objUrl;

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('video_meta_timeout')), 8000);
        vid.onloadedmetadata = () => {
          clearTimeout(timer);
          resolve();
        };
        vid.onerror = () => {
          clearTimeout(timer);
          reject(new Error('video_load_error'));
        };
      });

      const durationSeconds = Math.round((Number.isFinite(vid.duration) ? vid.duration : 0) * 100) / 100;
      const origW = vid.videoWidth || 640;
      const origH = vid.videoHeight || 360;
      const scale = Math.min(1, 640 / Math.max(origW, origH, 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(2, Math.round(origW * scale));
      canvas.height = Math.max(2, Math.round(origH * scale));
      const ctx = canvas.getContext('2d');

      const effectiveDur = durationSeconds > 0.2 ? durationSeconds : 6;
      const timestamps: number[] = [];
      for (let i = 0; i < count; i++) {
        const ratio = count === 1 ? 0.25 : 0.06 + (i / (count - 1)) * 0.86;
        const t = Math.max(0, Math.min(effectiveDur - 0.05, Math.round(effectiveDur * ratio * 100) / 100));
        if (!timestamps.includes(t)) timestamps.push(t);
      }

      const frames: VideoFrameItem[] = [];
      for (const sec of timestamps) {
        try {
          await new Promise<void>((resolve) => {
            const t = setTimeout(resolve, 1800);
            vid.onseeked = () => {
              clearTimeout(t);
              resolve();
            };
            vid.currentTime = sec;
          });
          if (ctx) {
            ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
            const comma = dataUrl.indexOf(',');
            if (comma >= 0) {
              frames.push({ second: sec, mimeType: 'image/jpeg', data: dataUrl.slice(comma + 1) });
            }
          }
        } catch {}
      }
      return { durationSeconds, width: origW, height: origH, frames };
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  };

  const readBrowserFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList).slice(0, 6 - attachments.length);
    const next: AttachmentItem[] = [];
    for (const file of arr) {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name);
      if (isVideo && file.size <= 300_000_000) {
        try {
          const extracted = await extractBrowserVideoFrames(file, 6);
          if (extracted.frames.length > 0) {
            next.push({
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: 'video',
              name: file.name || 'video.mp4',
              size: file.size,
              durationSeconds: extracted.durationSeconds,
              width: extracted.width,
              height: extracted.height,
              previewUrl: `data:image/jpeg;base64,${extracted.frames[0].data}`,
              frames: extracted.frames,
            });
          }
        } catch {}
      } else if (file.type.startsWith('image/') && file.size <= 2_000_000) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          const comma = dataUrl.indexOf(',');
          next.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'image',
            name: file.name || 'image.png',
            size: file.size,
            mimeType: file.type,
            dataBase64: comma >= 0 ? dataUrl.slice(comma + 1) : '',
            previewUrl: dataUrl,
          });
        }
      } else if (file.size <= 200_000) {
        const textContent = await file.text().catch(() => '');
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'file',
          name: file.name,
          size: file.size,
          textContent: textContent.slice(0, 20_000),
        });
      }
    }
    if (next.length) setAttachments((prev) => [...prev, ...next].slice(0, 6));
  };

  const attachFiles = async () => {
    if (typeof window.heq.pickAttachments === 'function') {
      const picked = await window.heq.pickAttachments();
      if (picked?.length) setAttachments((prev) => [...prev, ...picked].slice(0, 6));
      return;
    }
    fileInputRef.current?.click();
  };

  const runInTerminal = (command: string) => {
    const clean = String(command || '').trim();
    if (!clean) return;
    setInspectorTab('terminal');
    setShowInspector(true);
    void window.heq.runTerminal?.(clean);
  };

  const toggleVoiceInput = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';
      const rec = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const baseMime = mimeType.split(';')[0];
        const blob = new Blob(chunks, { type: baseMime });
        if (blob.size < 400) {
          setTranscribing(false);
          return;
        }
        setTranscribing(true);
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = String(reader.result || '');
            resolve(raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : '');
          };
          reader.onerror = () => resolve('');
          reader.readAsDataURL(blob);
        });
        if (base64 && window.heq.stt) {
          const res = await window.heq.stt({ audioBase64: base64, mimeType: baseMime });
          if (res?.ok && res.text) {
            setInput((prev) => (prev ? `${prev} ${res.text}` : res.text!));
          } else {
            setSteps((list) => [...list, { kind: 'notice', text: res?.error || 'تعذر تحويل الصوت إلى نص. حاول التحدث بوضوح مجدداً.' }]);
          }
        }
        setTranscribing(false);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setRecording(false);
      setTranscribing(false);
      setSteps((list) => [...list, { kind: 'notice', text: 'تعذر الوصول إلى الميكروفون على هذا الجهاز. تحقق من صلاحيات الصوت في النظام.' }]);
    }
  };

  const stopSpeaking = () => {
    ttsRunIdRef.current++;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {}
      audioRef.current = null;
    }
    if (speechCtxRef.current) {
      void speechCtxRef.current.close().catch(() => {});
      speechCtxRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    setSpeakingIdx(null);
    setTtsLoadingIdx(null);
    setVoicePulse(0);
  };

  // Split long replies into short sentence chunks so Sentence 1 synthesizes in ~1s and plays immediately while Sentence 2+ prefetch in the background!
  const splitSpeechChunks = (raw: string): string[] => {
    const sentences = raw
      .split(/(?<=[.!?؟۔\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!sentences.length) return [raw];
    const chunks: string[] = [];
    let cur = '';
    for (const s of sentences) {
      const maxLen = chunks.length === 0 ? 130 : 260;
      if (!cur) {
        cur = s;
      } else if ((cur + ' ' + s).length <= maxLen) {
        cur = `${cur} ${s}`;
      } else {
        chunks.push(cur);
        cur = s;
      }
    }
    if (cur) chunks.push(cur);
    return chunks.slice(0, 6);
  };

  const speakMessage = async (idx: number, text: string) => {
    if (speakingIdx === idx || ttsLoadingIdx === idx) {
      stopSpeaking();
      return;
    }
    stopSpeaking();

    const cleanText = text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[`*_#>-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
    if (!cleanText) return;

    const runId = ++ttsRunIdRef.current;

    // The system voice (Windows speech) reads `text`: the whole reply, or what is left when the server voice stops mid-way.
    const fallbackLocalSpeech = (text: string = cleanText) => {
      try {
        if (!('speechSynthesis' in window) || ttsRunIdRef.current !== runId) {
          stopSpeaking();
          return;
        }
        setTtsLoadingIdx(null);
        setSpeakingIdx(idx);
        const utter = new SpeechSynthesisUtterance(text);
        const arabic = /[\u0600-\u06FF]/.test(text);
        utter.lang = arabic ? 'ar-SA' : 'en-US';
        // Prefer an installed voice of that language (Windows ships Arabic voices such as "Microsoft Hoda/Naayf").
        const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(arabic ? 'ar' : 'en'));
        if (voice) utter.voice = voice;
        const pulseTimer = setInterval(() => {
          if (ttsRunIdRef.current !== runId) {
            clearInterval(pulseTimer);
            return;
          }
          setVoicePulse(0.25 + Math.random() * 0.65);
        }, 90);
        utter.onend = () => {
          clearInterval(pulseTimer);
          if (ttsRunIdRef.current === runId) stopSpeaking();
        };
        utter.onerror = () => {
          clearInterval(pulseTimer);
          if (ttsRunIdRef.current === runId) stopSpeaking();
        };
        window.speechSynthesis.speak(utter);
      } catch {
        stopSpeaking();
      }
    };

    if (!window.heq.tts || Date.now() < ttsServerDownUntilRef.current) {
      fallbackLocalSpeech();
      return;
    }

    setTtsLoadingIdx(idx);
    setSpeakingIdx(idx);

    const chunks = splitSpeechChunks(cleanText);
    const fetchChunkAudio = async (chunkText: string): Promise<string | null> => {
      const cached = ttsCacheRef.current.get(chunkText);
      if (cached) return cached;
      if (Date.now() < ttsServerDownUntilRef.current) return null;
      const res = await window.heq.tts!({ text: chunkText }).catch(() => null);
      if (!res?.ok || !res.audioBase64) {
        // voice_billing = the server's voice credits ran out: stop asking it for a while (default 30 min).
        if (res?.error === 'voice_billing') ttsServerDownUntilRef.current = Date.now() + (res.retryAfterSeconds || 1800) * 1000;
        else if (res?.error === 'tts_failed') ttsServerDownUntilRef.current = Date.now() + 30_000;
        return null;
      }
      const dataUri = `data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`;
      ttsCacheRef.current.set(chunkText, dataUri);
      return dataUri;
    };

    // Sentence 1 first; only when the server voice works, prefetch the rest in parallel
    // (otherwise a failing service would be hit once per sentence at the same time).
    const first = fetchChunkAudio(chunks[0]);
    const firstUri = await first;
    const promises: Promise<string | null>[] = [Promise.resolve(firstUri), ...(firstUri ? chunks.slice(1).map((c) => fetchChunkAudio(c)) : [])];

    // All sentences go through ONE audio engine: each is decoded and queued right after the previous one, with a
    // short soft fade at its edges and a clean digital pause between sentences. Opening a new player and audio engine
    // per sentence is what left gaps, clicks and a "shhh" between the parts of a long reply.
    const ctx = new AudioContext();
    speechCtxRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.connect(ctx.destination);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;
    const tick = () => {
      if (ttsRunIdRef.current !== runId) return;
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += freqData[i];
      setVoicePulse(Math.min(1, sum / (24 * 170)));
      rafId = requestAnimationFrame(tick);
    };
    const toBuffer = async (dataUri: string) => {
      const b64 = dataUri.slice(dataUri.indexOf(',') + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return ctx.decodeAudioData(bytes.buffer);
    };
    const GAP = 0.14; // the pause between sentences, in true silence
    const FADE_IN = 0.012;
    const FADE_OUT = 0.035;
    let nextAt = 0;
    let lastEnd: Promise<void> = Promise.resolve();

    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      const dataUri = cIdx < promises.length ? await promises[cIdx] : null;
      if (ttsRunIdRef.current !== runId) return;
      if (!dataUri) {
        // Continue with the system voice from this sentence on, once what is already queued has finished.
        await lastEnd;
        if (ttsRunIdRef.current !== runId) return;
        if (speechCtxRef.current === ctx) {
          speechCtxRef.current = null;
          void ctx.close().catch(() => {});
        }
        cancelAnimationFrame(rafId);
        fallbackLocalSpeech(chunks.slice(cIdx).join(' '));
        return;
      }
      let buffer: AudioBuffer;
      try {
        buffer = await toBuffer(dataUri);
      } catch {
        continue;
      }
      if (ttsRunIdRef.current !== runId) return;

      if (cIdx === 0 || !rafId) {
        setTtsLoadingIdx(null);
        setSpeakingIdx(idx);
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
        rafId = requestAnimationFrame(tick);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      src.connect(gain);
      gain.connect(analyser);
      const at = Math.max(ctx.currentTime + 0.03, nextAt);
      const end = at + buffer.duration;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + FADE_IN);
      gain.gain.setValueAtTime(1, Math.max(at + FADE_IN, end - FADE_OUT));
      gain.gain.linearRampToValueAtTime(0, end);
      src.start(at);
      nextAt = end + GAP;
      lastEnd = new Promise<void>((resolve) => {
        src.onended = () => resolve();
      });
    }

    await lastEnd;
    cancelAnimationFrame(rafId);
    if (ttsRunIdRef.current === runId) {
      stopSpeaking();
    }
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${bytes} B`;
  };

  const filteredFiles = useMemo(() => {
    const all = project?.files || [];
    const q = fileQuery.trim().toLowerCase();
    return q ? all.filter((f) => f.path.toLowerCase().includes(q)) : all;
  }, [project, fileQuery]);

  const usage = status?.usage;
  const total = usage ? usage.limit + usage.bonus : 0;
  const left = usage ? usage.remaining + usage.bonus : 0;
  const limits = models?.limits;
  const allTools = steps.filter((step): step is ToolStepData => step.kind === 'tool');
  const terminalTools = allTools.filter((step) => step.name === 'run_command');
  const availableModels = models?.models?.length ? models.models : DEFAULT_MODELS;
  const currentModelObj = availableModels.find((item) => item.id === model) || availableModels[0];

  // Opens a saved chat of this project (from the project panel or the history page).
  // Leaving the chat of a running task: its steps go aside and keep updating there.
  const leaveRun = () => {
    if (busy && !awayRef.current) {
      awayRef.current = { steps: stepsRef.current, chatId: openChatId, done: false };
      setAwayTick((n) => n + 1);
    }
  };
  // Back to the task's chat, running or finished.
  const backToRun = async () => {
    const away = awayRef.current;
    if (!away) return;
    awayRef.current = null;
    setAwayTick((n) => n + 1);
    if (away.done && away.chatId) await window.heq.openChat(away.chatId);
    else await window.heq.resumeRun?.();
    setSteps(away.steps);
    setOpenChatId(away.chatId);
    setPage('chat');
  };
  const openSavedChat = async (id: string) => {
    if (awayRef.current && id && id === awayRef.current.chatId) return backToRun();
    leaveRun();
    const chat = await window.heq.openChat(id);
    if (!chat) return;
    setSteps(chat.steps.map((step: Step) => (step.kind === 'tool' && step.state === 'running' ? { ...step, state: 'failed', error: 'توقفت الخطوة عند إغلاق التطبيق.' } : step)));
    setContext({ used: 0, limit: 0 });
    setSession({ used: 0, limit: 0, credits: 0 });
    setOpenChatId(id);
    setPage('chat');
  };

  if (!status) return <div className="center muted">جارٍ التحميل…</div>;
  if (!status.signedIn) return <SignIn initialCode={pendingAuthCode} authNotice={authNotice} />;

  const slash = input.match(/^\/(\S*)$/);
  const matches = slash ? recipes.filter((item) => item.name.includes(slash[1]) || item.title.includes(slash[1])) : [];
  const choose = (item: Recipe) => {
    setRecipe(item);
    setInput('');
    setPick(0);
  };

  const sendText = (override?: string) => {
    const text = (override ?? input).trim();
    const hasAtt = !override && attachments.length > 0;
    if ((!text && !hasAtt) || busy || (!override && slash)) return;
    const sentAttachments = override ? [] : attachments;
    if (!override) {
      setInput('');
      setAttachments([]);
    }
    setBusy(true);
    setSteps((list) => [
      ...list,
      {
        kind: 'user',
        text: recipe ? `/${recipe.name}  ${text}` : text || 'مرفقات مرسلة للتحليل',
        ...(sentAttachments.length ? { attachments: sentAttachments } : {}),
      },
    ]);
    window.heq.send(text || 'حلّل المرفقات التالية وساعدني بها.', model, {
      mode,
      tone,
      recipe: recipe?.name,
      attachments: sentAttachments,
    });
    setRecipe(null);
  };

  const newChat = () => {
    // While a task runs, a new chat must not stop it: it gets fresh memory, and the task carries on in its own chat.
    if (busy) {
      leaveRun();
      void window.heq.detachChat?.();
    } else window.heq.reset();
    setOpenChatId('');
    setSteps([]);
    setPendingCommand(null);
    setPendingPublish(null);
    setLastRouted(null);
    setContext({ used: 0, limit: 0 });
    setSession({ used: 0, limit: 0, credits: 0 });
  };

  // The live window's tasks go through the latest sendText (the hooks that use it sit near the live state above).
  sendTextRef.current = (task: string) => sendText(task);

  const mood = working ? 'generating' : busy ? 'thinking' : cheer ? 'success' : 'idle';
  const firstUserMsg = steps.find((s): s is Extract<Step, { text: string }> => s.kind === 'user')?.text?.trim() || '';
  const topContextLabel =
    page === 'chat'
      ? [project?.name, firstUserMsg ? firstUserMsg.slice(0, 42) + (firstUserMsg.length > 42 ? '…' : '') : ''].filter(Boolean).join(' · ')
      : PAGE_TITLES[page];

  return (
    <div className="shell">
      <header className="top">
        <div className="top-side">
          <Menu
            className="brand-button"
            alignStart
            label={
              <span className="brand">
                <Mark size={22} />
                <span>HEQ Run</span>
              </span>
            }
          >
            {(close) => (
              <nav className="app-menu" aria-label="الصفحات">
                {(
                  [
                    ['chat', 'مساحة العمل والمحادثة', 'برمجة، طرفية، مواقع، وفيديوهات مع هجين'],
                    ['history', 'المحادثات والمشاريع', 'العودة إلى محادثة سابقة أو مشروع آخر'],
                    ['plans', 'الخطط والرصيد', 'رصيدك اليومي ومزايا باقات منظومة HEQ'],
                    ['account', 'الإعدادات والمهارات', 'الحساب، المظهر، أسلوب هجين، والمهارات المخصصة'],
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

          {topContextLabel && (
            <span className="top-context-name" title={project?.dir || topContextLabel}>
              {topContextLabel}
            </span>
          )}
        </div>

        <div className="top-side end">
          <Menu
            hideChevron
            className="top-menu-trigger"
            title="القائمة والحساب"
            label={<Icon d={ICONS.menu} size={18} />}
          >
            {(close) => (
              <div className="account-menu">
                <button
                  type="button"
                  className="account-menu-head account-menu-head-btn"
                  onClick={() => (close(), setPage('account'))}
                >
                  {status.user?.avatar ? (
                    <img src={status.user.avatar} alt="" className="avatar-img md" />
                  ) : (
                    <span className="avatar-fallback md">{(status.user?.name || status.user?.email || 'H').charAt(0).toUpperCase()}</span>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="account-menu-name">
                      <span>{status.user?.name || 'حساب HEQ Run'}</span>
                      <span className="pill">{PLAN_NAMES[usage?.plan || 'free'] || usage?.plan}</span>
                    </div>
                    <div className="muted small" dir="ltr" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {status.user?.heq_id ? `@${status.user.heq_id}` : status.user?.email}
                    </div>
                  </div>
                </button>

                {usage && (
                  <button
                    type="button"
                    className="menu-credit-card"
                    onClick={() => (close(), setPage('plans'))}
                  >
                    <div className="menu-credit-row">
                      <span className="credit-chip">
                        <CreditSymbol state={total && left <= total * 0.2 ? 'low' : 'idle'} size={18} />
                        <span>الرصيد اليومي</span>
                      </span>
                      <span dir="ltr" className="menu-credit-num">
                        {left} / {total}
                      </span>
                    </div>
                    <div className="bar thin">
                      <div style={{ width: `${total ? Math.round((left / total) * 100) : 0}%` }} />
                    </div>
                    <div className="muted small" style={{ fontSize: 10.5 }}>
                      يتجدد بعد {untilRenewal(now)} · الجلسة: {session.credits} رصيد
                    </div>
                  </button>
                )}

                <div className="menu-divider" />

                {/* Icons with their names on hover: the chat's tools, then the account's. */}
                <div className="menu-icon-row">
                  <button
                    type="button"
                    className="menu-icon-btn"
                    disabled={busy}
                    title="محادثة جديدة"
                    aria-label="محادثة جديدة"
                    onClick={() => {
                      close();
                      newChat();
                      setPage('chat');
                    }}
                  >
                    <Icon d={ICONS.plus} size={18} />
                  </button>
                  {page === 'chat' && (
                    <>
                      <button
                        type="button"
                        className={`menu-icon-btn ${showFiles ? 'on' : ''}`}
                        title={showFiles ? 'إخفاء لوحة المشروع' : 'إظهار لوحة المشروع'}
                        aria-label="لوحة المشروع"
                        aria-pressed={showFiles}
                        onClick={() => (close(), setShowFiles((v) => !v))}
                      >
                        <Icon d={ICONS.folder} size={18} />
                      </button>
                      <button
                        type="button"
                        className={`menu-icon-btn ${showInspector ? 'on' : ''}`}
                        title={showInspector ? 'إخفاء لوحة المعاينة' : 'إظهار لوحة المعاينة'}
                        aria-label="لوحة المعاينة"
                        aria-pressed={showInspector}
                        onClick={() => (close(), setShowInspector((v) => !v))}
                      >
                        <Icon d={ICONS.panel} size={18} />
                      </button>
                    </>
                  )}
                </div>
                <div className="menu-icon-row">
                  <button type="button" className="menu-icon-btn" title="الخطط والرصيد" aria-label="الخطط والرصيد" onClick={() => (close(), setPage('plans'))}>
                    <Icon d="M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 18M15 3l-3 18" size={18} />
                  </button>
                  <button type="button" className="menu-icon-btn" title="الإعدادات" aria-label="الإعدادات" onClick={() => (close(), setPage('account'))}>
                    <Icon d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" size={18} />
                  </button>
                  <button
                    type="button"
                    className="menu-icon-btn"
                    title={theme === 'dark' ? 'المظهر الفاتح' : 'المظهر الداكن'}
                    aria-label="تبديل المظهر"
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  >
                    <Icon d={theme === 'dark' ? ICONS.sun : ICONS.moon} size={18} />
                  </button>
                  <button type="button" className="menu-icon-btn" title="تبديل الحساب" aria-label="تبديل الحساب" onClick={() => (close(), void window.heq.switchAccount())}>
                    <Icon d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5" size={18} />
                  </button>
                  <button type="button" className="menu-icon-btn is-danger" title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={() => (close(), void window.heq.signOut().then(setStatus))}>
                    <Icon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" size={18} />
                  </button>
                </div>
              </div>
            )}
          </Menu>
        </div>
      </header>

      {status.updateAvailable && (
        <div className="glass update-banner">
          <span>
            يتوفر إصدار جديد من HEQ Run Desktop (<b>v{status.updateAvailable.latestVersion}</b>) — الإصدار الحالي v{status.updateAvailable.currentVersion}.
          </span>
          <button type="button" className="btn-primary compact-primary" onClick={() => window.heq.openExternal(status.updateAvailable!.downloadUrl)}>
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
          onOpenChat={openSavedChat}
          onOpenProject={async (dir) => {
            const next = await window.heq.openProject(dir);
            setProject(next);
            newChat();
            setVideo('');
            setSite('');
            setActiveFile(null);
            setPage('chat');
          }}
        />
      ) : page === 'account' ? (
        <Account
          email={status.user?.email}
          user={status.user}
          server={status.server}
          appVersion={status.appVersion}
          planName={PLAN_NAMES[usage?.plan || 'free'] || usage?.plan || ''}
          usage={usage}
          tone={tone}
          onToneChange={setTone}
          defaultMode={mode}
          onDefaultModeChange={setMode}
          theme={theme}
          onThemeChange={setTheme}
          onPlans={() => setPage('plans')}
          onSignOut={() => void window.heq.signOut().then(setStatus)}
          onSwitchAccount={() => void window.heq.switchAccount()}
          onStatusUpdated={() => {
            window.heq.status().then(setStatus);
            window.heq.models().then(setModels);
          }}
          onSkillsChanged={() => window.heq.recipes().then(setRecipes)}
        />
      ) : lmSession ? (
        <DesktopLightMotionStudio
          media={lmSession.media}
          action={lmSession.action}
          onExit={() => setLmSession(null)}
        />
      ) : (
        <div className="app">
          {showFiles && (
            <>
              <aside className="side glass" style={{ width: filesWidth }}>
                <div className="panel-head">
                  <span className="panel-title">المشروع</span>
                  <button className="icon-button small" onClick={() => setShowFiles(false)} title="إغلاق اللوحة">
                    <Icon d={ICONS.close} size={13} />
                  </button>
                </div>

                {/* Project card: name, where it lives, and a quiet way to switch */}
                <button
                  type="button"
                  className="project-card"
                  onClick={() => window.heq.chooseProject().then((p) => (setProject(p), newChat(), setVideo(''), setActiveFile(null)))}
                  title={`${project?.dir || ''}\nاضغط لاختيار مجلد آخر`}
                >
                  <span className="project-card-icon">
                    <Icon d={ICONS.folder} size={16} />
                  </span>
                  <span className="project-card-text">
                    <b>{project?.name || 'اختر مجلد مشروع'}</b>
                    <span dir="ltr">{project?.dir || 'لا يوجد مجلد مفتوح'}</span>
                  </span>
                  <span className="project-card-switch">تغيير</span>
                </button>

                <div className="side-tabs" role="tablist" aria-label="المحادثات والملفات">
                  <button type="button" role="tab" aria-selected={sideTab === 'chats'} className={sideTab === 'chats' ? 'on' : ''} onClick={() => setSideTab('chats')} title="المحادثات">
                    <Icon d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" size={15} />
                    {sideTab === 'chats' && <span>المحادثات</span>}
                  </button>
                  <button type="button" role="tab" aria-selected={sideTab === 'files'} className={sideTab === 'files' ? 'on' : ''} onClick={() => setSideTab('files')} title="الملفات">
                    <Icon d={ICONS.file} size={15} />
                    {sideTab === 'files' && <span>الملفات</span>}
                  </button>
                  <button
                    type="button"
                    className="side-tab-new"
                    disabled={busy}
                    onClick={() => (newChat(), setPage('chat'))}
                    title="محادثة جديدة"
                    aria-label="محادثة جديدة"
                  >
                    <Icon d={ICONS.plus} size={15} />
                  </button>
                </div>

                <div className="file-search-wrap">
                  <Icon d={ICONS.search} size={13} />
                  <input
                    className="file-search"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder={sideTab === 'chats' ? 'ابحث بالمحادثات…' : 'ابحث عن ملف…'}
                  />
                  {sideTab === 'files' && project?.files.length ? <span className="file-total">{fileQuery ? filteredFiles.length : project.files.length}</span> : null}
                </div>

                {sideTab === 'files' ? (
                  <FileTree files={project?.files || []} query={fileQuery} selected={activeFile?.path} onOpen={openFileInInspector} />
                ) : (
                  <ChatList chats={chatList} query={fileQuery} openId={openChatId} onOpen={(id) => void openSavedChat(id)} />
                )}
              </aside>
              <div
                className="resize-handle"
                onMouseDown={(e) => startResize('files', e.clientX)}
                title="اسحب لتغيير عرض لوحة الملفات"
              />
            </>
          )}

          <main className="chat">
            <div className="steps">
              {!steps.length && (
                // The welcome screen is the showcase alone (five starters, the first one for a video); a video
                // dropped anywhere here, or chosen from that card, opens its Light Motion options.
                <div
                  className={`hello hello-show ${welcomeDragging ? 'is-dragging' : ''}`}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return;
                    e.preventDefault();
                    setWelcomeDragging(true);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setWelcomeDragging(false);
                  }}
                  onDrop={(e) => {
                    const file = e.dataTransfer.files?.[0] as (File & { path?: string }) | undefined;
                    setWelcomeDragging(false);
                    if (!file?.path) return;
                    e.preventDefault();
                    void pickDesktopMedia(file.path).then((r) => (r.media ? setWelcomeMedia(r.media) : r.error && setWelcomeError(r.error)));
                  }}
                >
                  {welcomeMedia ? (
                    <DesktopVideoDropZone
                      initialMedia={welcomeMedia}
                      onReset={() => setWelcomeMedia(null)}
                      onStart={(media, action) => {
                        setWelcomeMedia(null);
                        setLmSession({ media, action });
                      }}
                    />
                  ) : (
                    <WelcomeShowcase
                      onPick={(prompt) => sendText(prompt)}
                      dragging={welcomeDragging}
                      onDropVideo={() => {
                        setWelcomeError('');
                        void pickDesktopMedia().then((r) => (r.media ? setWelcomeMedia(r.media) : r.error && setWelcomeError(r.error)));
                      }}
                    />
                  )}
                  {welcomeError && <p className="error small">{welcomeError}</p>}
                  {status.motionReady === false && <p className="error small">ملاحظة: محرك تصدير الفيديو غير متوفر على هذا الجهاز حالياً.</p>}
                </div>
              )}

              {steps.map((step, index) =>
                step.kind === 'tool' ? (
                  <ToolStep
                    key={step.id}
                    step={step}
                    onOpenFile={openFileInInspector}
                    onOpenTerminal={() => {
                      setInspectorTab('terminal');
                      setShowInspector(true);
                    }}
                    onOpenBrowser={() => {
                      setInspectorTab('browser');
                      setShowInspector(true);
                    }}
                  />
                ) : step.kind === 'screen_note' ? (
                  <details key={index} className="screen-note">
                    <summary>تفاصيل ما رآه هجين على الشاشة</summary>
                    <div className="screen-note-body">{step.text}</div>
                  </details>
                ) : (
                  <div key={index} className={`msg ${step.kind}`}>
                    {step.kind === 'user' && step.attachments && step.attachments.length > 0 && (
                      <div className="msg-attachments">
                        {step.attachments.map((att) =>
                          att.kind === 'image' && att.previewUrl ? (
                            <img key={att.id} src={att.previewUrl} alt={att.name} className="msg-att-img" />
                          ) : att.kind === 'video' ? (
                            <div key={att.id} className="msg-att-video">
                              <div className="msg-att-video-head">
                                <span className="msg-att-file" dir="ltr">🎬 {att.name}</span>
                                <span className="msg-att-video-meta">
                                  {att.durationSeconds ? `${Math.round(att.durationSeconds)}s · ` : ''}
                                  {att.frames?.length || 0} لقطات مقصوصة محلياً
                                </span>
                              </div>
                              {att.frames && att.frames.length > 0 && (
                                <div className="msg-video-strip">
                                  {att.frames.slice(0, 6).map((fr, fIdx) => (
                                    <img
                                      key={fIdx}
                                      src={`data:${fr.mimeType || 'image/jpeg'};base64,${fr.data}`}
                                      alt={`${att.name} @ ${fr.second}s`}
                                      title={`${fr.second}s`}
                                      className="msg-video-frame"
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span key={att.id} className="msg-att-file" dir="ltr">
                              {att.name}
                            </span>
                          )
                        )}
                      </div>
                    )}
                    {step.kind === 'user' ? step.text : <Rich text={step.text} onRunCommand={runInTerminal} />}
                    {step.kind === 'text' && isRequestEnd(steps, index, working) && (
                      <div className="msg-foot-actions">
                        <button
                          type="button"
                          className={`msg-icon-btn ${speakingIdx === index ? 'active' : ''}`}
                          onClick={() => void speakMessage(index, step.text)}
                          title={speakingIdx === index ? 'إيقاف الصوت' : 'استماع للرد'}
                          aria-label={speakingIdx === index ? 'إيقاف الصوت' : 'استماع للرد'}
                        >
                          {ttsLoadingIdx === index ? (
                            <span className="spinner-ring" />
                          ) : (
                            <Icon d={speakingIdx === index ? ICONS.stop : ICONS.volume} size={13} />
                          )}
                        </button>
                        <button
                          type="button"
                          className={`msg-icon-btn ${copiedMsgIdx === index ? 'active' : ''}`}
                          onClick={() => {
                            // Copy the whole answer of this request (all its messages), not only the last one.
                            navigator.clipboard?.writeText(requestText(steps, index));
                            setCopiedMsgIdx(index);
                            setTimeout(() => setCopiedMsgIdx((cur) => (cur === index ? null : cur)), 1600);
                          }}
                          title="نسخ الرد"
                          aria-label="نسخ الرد"
                        >
                          <Icon d={copiedMsgIdx === index ? ICONS.check : ICONS.copy} size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}

              {pendingEmail && <EmailCard key={pendingEmail.id} draft={pendingEmail} />}

              {pendingCommand && (() => {
                const p = pendingCommand;
                const isControl = p.open?.kind === 'control';
                const isEmail = p.open?.kind === 'email';
                const isOpen = Boolean(p.open) && !isControl && !isEmail;
                const danger = p.risk === 'dangerous';
                const title = isControl
                  ? 'هجين بدّه يتحكم بالماوس والكيبورد'
                  : isEmail
                    ? 'هجين بدّه يقرأ إيميلاتك'
                  : isOpen
                    ? `هجين بدّه يفتح ${p.open!.kindName}`
                    : danger
                      ? 'هجين بدّه يشغّل أمر حساس'
                      : 'هجين بدّه يشغّل أمر على جهازك';
                const hint = isControl
                  ? 'بيشوف الشاشة وبيكبس وبيكتب لهالمهمة. بتوقفه بأي لحظة من شريط «إيقاف» فوق الشاشة.'
                  : isEmail
                    ? 'بيقرأ بس لهالمهمة. وأي إيميل بدّه يبعته بيطلعلك تراجعه قبل.'
                  : isOpen
                    ? 'بيفتح بس، ما بيعدّل ولا بيحذف.'
                    : danger
                      ? 'تأكد منه منيح قبل ما تسمح.'
                      : 'بيشتغل داخل مجلد المشروع.';
                const icon = isControl ? ICONS.target : isEmail ? 'M4 6h16v12H4zM4 7l8 6 8-6' : p.open?.kind === 'folder' ? ICONS.folder : p.open?.kind === 'url' ? ICONS.globe : p.open?.kind === 'app' ? ICONS.panel : p.open ? ICONS.file : ICONS.terminal;
                const answer = (action: 'allow' | 'always' | 'deny') => window.heq.confirmCommand(p.id, { action });
                return (
                  <div className={`ask-card ${danger ? 'is-danger' : ''}`} role="group" aria-label={title}>
                    <span className="ask-icon" aria-hidden="true">
                      <Icon d={icon} size={18} />
                    </span>
                    <div className="ask-body">
                      <div className="ask-title">{title}</div>
                      <div className={`ask-target ${p.open ? '' : 'is-code'}`} dir={p.open ? 'auto' : 'ltr'} title={p.open ? p.open.label : p.command}>
                        {p.open ? p.open.label : `$ ${p.command}`}
                      </div>
                      <div className="ask-hint">{hint}</div>
                    </div>
                    <div className="ask-actions">
                      <button type="button" className="ask-btn is-yes" onClick={() => answer('allow')} title="اسمح هالمرة" aria-label="اسمح هالمرة">
                        <Icon d={ICONS.check} size={17} />
                      </button>
                      {p.open && (
                        <button type="button" className="ask-btn" onClick={() => answer('always')} title={isControl ? 'اسمح دايماً بالتحكم' : isEmail ? 'اسمح دايماً بقراءة الإيميل' : 'اسمح دايماً بفتح أي شي'} aria-label="اسمح دايماً">
                          <Icon d="M2 12l5 5L17 7M9 15l2 2L22 6" size={17} />
                        </button>
                      )}
                      <button type="button" className="ask-btn is-no" onClick={() => answer('deny')} title="لا" aria-label="رفض">
                        <Icon d={ICONS.close} size={16} />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {pendingPublish && (() => {
                const canSchedule = models?.heqLinkPublish?.scheduleMode === 'manual' || models?.heqLinkPublish?.scheduleMode === 'auto';
                const who = status?.user?.name || 'حسابك';
                const images = Array.isArray(pendingPublish.image_paths) ? pendingPublish.image_paths.slice(0, 4) : [];
                return (
                  <div className="publish-card">
                    <div className="publish-head">
                      <span className="publish-badge">
                        <Icon d={ICONS.paperPlane} size={13} />
                        نشر على HEQ Link
                      </span>
                      {models?.heqLinkPublish && (
                        <span className="publish-quota">
                          {models.heqLinkPublish.remainingToday} من {models.heqLinkPublish.dailyLimit} منشورات متبقية اليوم
                        </span>
                      )}
                    </div>

                    {/* What the post will look like on HEQ Link; the text stays editable in place. */}
                    <div className="publish-post">
                      <div className="publish-author">
                        {status?.user?.avatar ? (
                          <img src={status.user.avatar} alt="" className="avatar-img md" />
                        ) : (
                          <span className="avatar-fallback md">{who.charAt(0).toUpperCase()}</span>
                        )}
                        <div className="publish-author-text">
                          <b>{who}</b>
                          <span>الآن · عبر HEQ Run</span>
                        </div>
                      </div>
                      <textarea
                        className="publish-text"
                        value={publishText}
                        onChange={(e) => setPublishText(e.target.value)}
                        rows={Math.min(8, Math.max(3, publishText.split('\n').length + 1))}
                        placeholder="اكتب نص المنشور…"
                      />
                      {pendingPublish.video_path && <video className="publish-media" src={`heq-file://project/${pendingPublish.video_path}`} controls />}
                      {images.length > 0 && (
                        <div className={`publish-images n${images.length}`}>
                          {images.map((p) => (
                            <img key={p} src={`heq-file://project/${p}`} alt="" />
                          ))}
                        </div>
                      )}
                    </div>

                    {showPublishSchedule && canSchedule && (
                      <div className="publish-schedule">
                        <Icon d={ICONS.calendar} size={14} />
                        <input type="datetime-local" dir="ltr" value={publishScheduleVal} onChange={(e) => setPublishScheduleVal(e.target.value)} />
                        <button
                          type="button"
                          className="btn-primary compact-primary"
                          disabled={publishBusy || !publishScheduleVal}
                          onClick={() => {
                            const d = new Date(publishScheduleVal);
                            if (Number.isNaN(d.getTime())) return;
                            setPublishBusy(true);
                            window.heq.confirmPublish(pendingPublish.id, { action: 'publish', content: publishText, publish_at: d.toISOString() });
                          }}
                        >
                          تأكيد الموعد
                        </button>
                      </div>
                    )}

                    {publishError && <p className="publish-error">{publishError} — عدّل المنشور وحاول مجدداً.</p>}

                    <div className="publish-actions">
                      <span className="publish-count">{publishText.trim().length} حرف</span>
                      <div className="publish-buttons">
                        <button
                          type="button"
                          className="publish-cancel"
                          disabled={publishBusy}
                          onClick={() => {
                            setPublishBusy(true);
                            window.heq.confirmPublish(pendingPublish.id, { action: 'cancel' });
                          }}
                        >
                          إلغاء
                        </button>
                        {canSchedule && (
                          <button type="button" className={`btn-ghost compact-btn ${showPublishSchedule ? 'active' : ''}`} disabled={publishBusy} onClick={() => setShowPublishSchedule((v) => !v)}>
                            <Icon d={ICONS.calendar} size={13} />
                            جدولة
                          </button>
                        )}
                        {models?.heqLinkPublish?.scheduleMode === 'auto' && (
                          <button
                            type="button"
                            className="btn-ghost compact-btn"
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
                          className="btn-primary compact-primary publish-now"
                          disabled={publishBusy || !publishText.trim()}
                          onClick={() => {
                            setPublishBusy(true);
                            window.heq.confirmPublish(pendingPublish.id, { action: 'publish', content: publishText, publish_at: null });
                          }}
                        >
                          {publishBusy ? <span className="spinner-ring" /> : <Icon d={ICONS.paperPlane} size={13} />}
                          نشر الآن
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {busy && !awayRef.current && (() => {
                const runningTool = [...allTools].reverse().find((t) => t.state === 'running');
                const liveVerb = runningTool
                  ? runningTool.stages[runningTool.stages.length - 1] || LIVE_TOOL_VERBS[runningTool.name] || 'يعمل هجين الآن…'
                  : 'يفكّر…';
                const liveSub = runningTool
                  ? String(runningTool.args.url || runningTool.args.path || runningTool.args.command || runningTool.args.query || '')
                  : '';
                return (
                  <div className="hajeen-live-presence">
                    <div className="hajeen-orb-stage">
                      {/* Hajeen with the object of what he is doing now: a pen when writing, a book when reading… */}
                      <HajeenAtWork persona={liveVoice} icon={runningTool ? iconForTool(runningTool.name) : 'think'} size={76} />
                    </div>
                    <div className="hajeen-live-copy">
                      <div className="hajeen-live-verb">{liveVerb}</div>
                      {liveSub && <code className="hajeen-live-sub">{liveSub}</code>}
                    </div>
                  </div>
                );
              })()}
              <div ref={end} />
            </div>

            <footer className="composer-wrap">
              {awayRef.current && (
                // the task the user left keeps going in its own chat; one click goes back to it
                <button type="button" className="away-run" onClick={() => void backToRun()} data-tick={awayTick}>
                  {awayRef.current.done ? <Icon d={ICONS.check} size={14} /> : <span className="spinner-ring" />}
                  <span>{awayRef.current.done ? 'خلص الشغل بالمحادثة التانية' : 'هجين لسا شغّال بالمحادثة التانية'}</span>
                  <b>ارجع لها</b>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.length) void readBrowserFiles(e.target.files);
                  e.target.value = '';
                }}
              />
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

              {/* Layout: context (project, skill, attachments) above, the text field alone in the box, every tool below it. */}
              <div
                className={`composer-stack ${dragOver ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer?.files?.length) void readBrowserFiles(e.dataTransfer.files);
                }}
              >
                {/* Top Context & Attachments Bar: local project switcher, active skill, image & file attachments */}
                <div className="composer-context-bar">
                  <button
                    type="button"
                    className="ctx-folder-pill"
                    onClick={() => window.heq.chooseProject().then((p) => (setProject(p), newChat(), setVideo(''), setActiveFile(null)))}
                    title={project?.dir || 'اختر مجلد مشروع محلي من جهازك'}
                  >
                    <Icon d={ICONS.folder} size={13} />
                    <span>{project?.name || 'اختر مشروعاً محلياً'}</span>
                    <Icon d={ICONS.chevron} size={11} />
                  </button>

                  {recipe && (
                    <span className="recipe-chip">
                      <Icon d={ICONS.spark} size={11} />
                      <span>/{recipe.name}</span>
                      <button type="button" onClick={() => setRecipe(null)} aria-label="إزالة المهارة">
                        <Icon d={ICONS.close} size={10} />
                      </button>
                    </span>
                  )}

                  {attachments.map((att) =>
                    (att.kind === 'image' || att.kind === 'video') && att.previewUrl ? (
                      <span key={att.id} className="att-chip is-image">
                        <img src={att.previewUrl} alt={att.name} className="att-thumb" />
                        <span className="att-info">
                          <span className="att-name" dir="ltr">{att.name}</span>
                          <span className="att-size">
                            {att.kind === 'video'
                              ? `${att.durationSeconds ? `${Math.round(att.durationSeconds)}s • ` : ''}${att.frames?.length || 0} لقطات`
                              : att.size
                              ? formatBytes(att.size)
                              : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="att-remove"
                          onClick={() => setAttachments((list) => list.filter((x) => x.id !== att.id))}
                          aria-label="إزالة المرفق"
                        >
                          <Icon d={ICONS.close} size={10} />
                        </button>
                      </span>
                    ) : (
                      <span key={att.id} className="att-chip">
                        <span className={`ext-badge ${fileBadge(att.name).cls}`}>{fileBadge(att.name).label}</span>
                        <span className="att-info">
                          <span className="att-name" dir="ltr">{att.name}</span>
                          {att.size ? <span className="att-size" dir="ltr">{formatBytes(att.size)}</span> : null}
                        </span>
                        <button
                          type="button"
                          className="att-remove"
                          onClick={() => setAttachments((list) => list.filter((x) => x.id !== att.id))}
                          aria-label="إزالة الملف"
                        >
                          <Icon d={ICONS.close} size={10} />
                        </button>
                      </span>
                    )
                  )}
                </div>

                {/* Hajeen first: his face opens the box (tap to talk live), then the text, then attach, one settings
                    button (persona, voice typing, mode, model, skills) and send. */}
                <div className="composer-field cf3">
                <button
                  type="button"
                  className={`cf3-face ${liveOn ? 'is-on' : ''}`}
                  onClick={() => setLiveOn((v) => !v)}
                  title={liveOn ? 'إنهاء المكالمة' : `احكِ مع هجين بصوت ${personaById(liveVoice).nameAr}`}
                  aria-label={liveOn ? 'إنهاء المكالمة' : 'ابدأ مكالمة مع هجين'}
                >
                  <PersonaArt id={liveVoice} size={58} still={!liveOn} state={liveOn ? 'listening' : 'idle'} />
                </button>
                <textarea
                  value={input}
                  placeholder={recipe ? `اشرح طلبك وسيعمل هجين وفق مهارة «${recipe.title}»…` : liveOn ? 'هجين يسمعك الآن، أو اكتب له هنا' : 'اكتب لهجين، أو اضغط على وجهه لتحكي معه'}
                  rows={1}
                  ref={(el) => {
                    // Grows with the text (one line when empty, so the placeholder sits in the middle of the field).
                    if (!el) return;
                    el.style.height = 'auto';
                    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
                  }}
                  onPaste={(e) => {
                    const files = Array.from(e.clipboardData?.files || []);
                    if (files.length) {
                      e.preventDefault();
                      void readBrowserFiles(files);
                    }
                  }}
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
                      sendText();
                    }
                  }}
                />

                <div className="cf3-tools">
                  {(recording || transcribing) && (
                    <button
                      type="button"
                      className="cb-icon is-rec"
                      onClick={() => void toggleVoiceInput()}
                      disabled={transcribing}
                      title={transcribing ? 'جارٍ تحويل الصوت إلى نص…' : 'إيقاف التسجيل الصوتي'}
                      aria-label="إيقاف التسجيل الصوتي"
                    >
                      <Icon d={ICONS.mic} size={15} />
                    </button>
                  )}
                  <button type="button" className="cb-icon" onClick={attachFiles} title="إرفاق صور أو ملفات (أو اسحبها وأفلتها هنا)" aria-label="إرفاق ملفات">
                    <Icon d={ICONS.attach} size={15} />
                  </button>
                  <Menu up hideChevron className="cb-icon cf3-settings" title="الإعدادات: الشخصية، الوضع، النموذج" label={<Icon d={ICONS.sliders} size={15} />}>
                    {(close) => (
                      <div className="cf3-menu" dir="rtl">
                        <button
                          type="button"
                          className="menu-item cf3-persona"
                          onClick={() => {
                            close();
                            setPersonaPickerOpen(true);
                          }}
                        >
                          <span className="cf3-mini-face"><PersonaArt id={liveVoice} size={40} still /></span>
                          <span className="cb-mode-text">
                            <span>شخصية هجين: {personaById(liveVoice).nameAr}</span>
                            <span className="muted small">اختر صوته وشكله</span>
                          </span>
                          <Icon d={ICONS.chevron} size={13} />
                        </button>
                        <button
                          type="button"
                          className="menu-item cb-mode-item"
                          onClick={() => {
                            close();
                            void toggleVoiceInput();
                          }}
                        >
                          <Icon d={ICONS.mic} size={15} />
                          <span className="cb-mode-text">
                            <span>اكتب بصوتك</span>
                            <span className="muted small">تحكي ويتحوّل كلامك لنص في الصندوق</span>
                          </span>
                        </button>
                        <div className="cf3-sep">طريقة العمل</div>
                        {(
                          [
                            ['auto', 'تلقائي', 'ينفّذ المهمة كاملة وحده', ICONS.bolt],
                            ['ask', 'موافقة ذكية', 'يسألك قبل الخطوات الحساسة', ICONS.shield],
                            ['plan', 'تخطيط', 'يكتب الخطة أولاً وينتظر موافقتك', ICONS.map],
                          ] as const
                        ).map(([id, label, hint, icon]) => (
                          <button
                            key={id}
                            type="button"
                            className={`menu-item cb-mode-item ${mode === id ? 'active' : ''}`}
                            onClick={() => {
                              close();
                              setMode(id);
                            }}
                          >
                            <Icon d={icon} size={15} />
                            <span className="cb-mode-text">
                              <span>{label}</span>
                              <span className="muted small">{hint}</span>
                            </span>
                            {mode === id && <Icon d={ICONS.check} size={14} />}
                          </button>
                        ))}
                        <div className="cf3-sep" />
                        <button
                          type="button"
                          className="menu-item cb-mode-item"
                          onClick={() => {
                            close();
                            setInput('/');
                          }}
                        >
                          <span className="cf3-slash">/</span>
                          <span className="cb-mode-text">
                            <span>المهارات</span>
                            <span className="muted small">اختر مهارة يشتغل هجين وفقها</span>
                          </span>
                        </button>
                      </div>
                    )}
                  </Menu>
                  {busy ? (
                    <button type="button" className="send-icon stop" onClick={() => window.heq.abort?.()} aria-label="إيقاف التنفيذ" title="إيقاف التنفيذ">
                      <Icon d={ICONS.stop} size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="send-icon"
                      disabled={(!input.trim() && attachments.length === 0) || Boolean(slash)}
                      onClick={() => sendText()}
                      aria-label="إرسال"
                      title="إرسال"
                    >
                      <Icon d={ICONS.send} size={17} />
                    </button>
                  )}
                </div>
                </div>
              </div>
            </footer>
          </main>

          {showInspector && (
            <>
              <div
                className="resize-handle"
                onMouseDown={(e) => startResize('inspector', e.clientX)}
                title="اسحب لتغيير عرض اللوحة"
              />
              <section className="inspector glass insp-a" style={{ width: inspectorWidth }}>
              {/* A column of icons inside the panel (names on hover), and the open view beside it. */}
              <nav className="insp-rail" role="tablist" aria-label="أدوات اللوحة">
                {INSPECTOR_TABS.map(([id, label, icon]) => {
                  const count = id === 'tasks' ? allTools.length : id === 'terminal' ? terminalTools.length + manualTerms.length : 0;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={inspectorTab === id}
                      aria-label={label}
                      className={`insp-rail-btn ${inspectorTab === id ? 'on' : ''}`}
                      onClick={() => setInspectorTab(id)}
                      title={label}
                    >
                      <Icon d={icon} size={17} />
                      {count > 0 && <span className="insp-count">{count > 99 ? '99+' : count}</span>}
                      {id === 'browser' && browserState.open && <span className="insp-live" />}
                    </button>
                  );
                })}
                <span className="insp-rail-gap" />
                <button type="button" className="insp-rail-btn" onClick={() => setShowInspector(false)} title="إغلاق اللوحة" aria-label="إغلاق اللوحة">
                  <Icon d={ICONS.close} size={15} />
                </button>
              </nav>

              <div className="insp-main">
              <div className="insp-title">{INSPECTOR_TABS.find(([id]) => id === inspectorTab)?.[1]}</div>
              <div className="inspector-body">
                {inspectorTab === 'browser' && (
                  <div className="browser-pane">
                    <form
                      className="browser-addr-bar"
                      dir="ltr"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const raw = browserUrlInput.trim();
                        if (!raw) return;
                        const targetUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                        window.heq.browserOpen?.(targetUrl);
                      }}
                    >
                      <span className={`browser-status-dot ${browserState.loading ? 'loading' : browserState.open ? 'live' : ''}`} />
                      <input
                        className="browser-url-input"
                        value={browserUrlInput}
                        onChange={(e) => setBrowserUrlInput(e.target.value)}
                        placeholder="http://localhost:3000 أو https://..."
                      />
                      <button type="submit" className="btn-ghost compact-btn" dir="rtl">
                        فتح
                      </button>
                    </form>

                    {browserState.screenshot ? (
                      <>
                        <div className="browser-meta-row">
                          <span className="browser-page-title">{browserState.title || browserState.url}</span>
                          <span className={`state-chip ${browserState.consoleCount > 0 ? 'failed' : 'done'}`}>
                            {browserState.consoleCount > 0 ? `${browserState.consoleCount} أخطاء Console` : 'Console سليم'}
                          </span>
                        </div>
                        <div className="browser-viewport">
                          {browserState.agentActive && (
                            <div className="browser-agent-banner">
                              <span className="browser-agent-dot" />
                              هجين يعمل على المتصفح
                              <span className="browser-agent-wrench">
                                <Icon d={ICONS.wrench} size={13} />
                              </span>
                            </div>
                          )}
                          <img src={browserState.screenshot} alt={browserState.title || 'معاينة المتصفح'} className="browser-shot" />
                        </div>
                        {pickError && <p className="error small">{pickError}</p>}
                        <div className="browser-actions">
                          <button
                            type="button"
                            className="btn-primary compact-primary"
                            disabled={picking}
                            title="اضغط على أي جزء من الصفحة ليُضاف إلى رسالتك فيعدّله هجين"
                            onClick={async () => {
                              setPickError('');
                              setPicking(true);
                              const res = await window.heq.browserPick?.().catch(() => null);
                              setPicking(false);
                              if (!res?.ok) {
                                if (res?.error) setPickError(res.error);
                                return;
                              }
                              // The picked part goes into the message box as a reference Hajeen can find in the code.
                              const ref = `[الجزء المحدد في ${res.url}: \`${res.selector}\` <${res.tag}>${res.text ? ` «${res.text.slice(0, 80)}»` : ''}]`;
                              setInput((cur) => (cur.trim() ? `${cur.trim()}\n${ref}\n` : `${ref}\n`));
                            }}
                          >
                            <Icon d={ICONS.target} size={13} />
                            {picking ? 'اضغط على جزء في نافذة المتصفح…' : 'حدّد جزءاً لتعديله'}
                          </button>
                          <button type="button" className="btn-ghost compact-btn" onClick={() => window.heq.browserShow?.()}>
                            فتح نافذة التحكم
                          </button>
                          <button type="button" className="btn-ghost compact-btn" onClick={() => window.heq.browserClose?.()}>
                            إغلاق المتصفح
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="empty-pane">
                        <Icon d={ICONS.globe} size={28} />
                        <p>متصفح هجين المدمج جاهز: اطلب من هجين فتح موقعك على localhost أو أي رابط، وسيتصفّحه وينقر ويفحص الأخطاء أمامك محلياً.</p>
                        <button type="button" className="btn-ghost compact-btn" onClick={() => window.heq.browserShow?.()}>
                          فتح نافذة المتصفح يدوياً
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {inspectorTab === 'tasks' && (
                  <div className="tasks-pane">
                    {allTools.length === 0 ? (
                      <div className="empty-pane">
                        <Icon d={ICONS.tasks} size={26} />
                        <p>ستظهر هنا خطوات التنفيذ الحيّة، الفروقات البرمجية، وتقدم المهام لحظة بلحظة.</p>
                      </div>
                    ) : (
                      <div className="task-timeline">
                        {allTools.map((step) => {
                          const target = String(step.args.command || step.args.path || step.args.query || step.args.spec || step.args.name || '');
                          const isCmd = step.name === 'run_command';
                          return (
                            <button
                              key={step.id}
                              type="button"
                              className={`task-card ${step.state}`}
                              onClick={() => {
                                if (isCmd) setInspectorTab('terminal');
                                else if (typeof step.args.path === 'string') openFileInInspector(step.args.path);
                              }}
                            >
                              <div className="task-card-top">
                                <span className={`tool-badge-icon ${step.state}`}>
                                  <StepIcon id={iconForTool(step.name)} state={step.state === 'running' ? 'running' : step.state === 'failed' ? 'failed' : 'done'} size={16} />
                                </span>
                                <span className="task-card-title">
                                  {step.state === 'running' ? step.stages[step.stages.length - 1] || TOOL_NAMES[step.name] || step.name : TOOL_NAMES[step.name] || step.name}
                                </span>
                                <StepIcon
                                  id={step.state === 'running' ? 'result-running' : step.state === 'done' ? 'result-done' : 'result-failed'}
                                  state={step.state === 'running' ? 'running' : step.state === 'done' ? 'done' : 'failed'}
                                  size={16}
                                  label={step.state === 'running' ? 'قيد التنفيذ' : step.state === 'done' ? 'تم' : 'فشل'}
                                />
                              </div>
                              {target && <code className="task-card-target">{target}</code>}
                              {step.diff && (
                                <div className="diff-pills" dir="ltr" style={{ marginTop: 4 }}>
                                  <span className="diff-pill-add">+{step.diff.added}</span>
                                  <span className="diff-pill-del">-{step.diff.removed}</span>
                                </div>
                              )}
                              {step.state === 'running' && (
                                <div className={`bar thin ${step.progress === undefined ? 'indeterminate' : ''}`} style={{ marginTop: 8 }}>
                                  <div style={{ width: step.progress !== undefined ? `${step.progress * 100}%` : '45%' }} />
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {inspectorTab === 'terminal' && (
                  <div className="terminal-wrap">
                    <div className="terminal-pane" dir="ltr">
                      {terminalTools.length === 0 && manualTerms.length === 0 ? (
                        <div className="empty-pane" dir="rtl">
                          <Icon d={ICONS.terminal} size={26} />
                          <p>اكتب أي أمر بالأسفل لتشغيله مباشرة داخل مجلد مشروعك، أو اضغط «تشغيل في الطرفية» بجانب أي أمر يقترحه هجين.</p>
                        </div>
                      ) : (
                        <>
                          {terminalTools.map((step) => (
                            <div key={step.id} className={`term-session ${step.state}`}>
                              <div className="term-session-head">
                                <span className="term-prompt">$</span>
                                <span className="term-cmd">{String(step.args.command || '')}</span>
                                <span className="term-src-tag" dir="rtl">هجين</span>
                                {step.state === 'running' ? (
                                  <span className="state-chip running">RUNNING</span>
                                ) : (
                                  <span className={`exit-pill ${step.exitCode === 0 ? 'ok' : 'bad'}`}>
                                    {step.exitCode === 0 ? '✓ 0' : `✕ ${step.exitCode ?? 1}`}
                                  </span>
                                )}
                              </div>
                              <pre className="term-session-out">{step.output || (step.state === 'running' ? '…' : '(no output)')}</pre>
                            </div>
                          ))}
                          {manualTerms.map((entry) => (
                            <div key={entry.id} className={`term-session ${entry.state}`}>
                              <div className="term-session-head">
                                <span className="term-prompt">$</span>
                                <span className="term-cmd">{entry.command}</span>
                                {entry.state === 'running' ? (
                                  <span className="state-chip running">RUNNING</span>
                                ) : (
                                  <span className={`exit-pill ${entry.exitCode === 0 ? 'ok' : 'bad'}`}>
                                    {entry.exitCode === 0 ? '✓ 0' : `✕ ${entry.exitCode ?? 1}`}
                                  </span>
                                )}
                              </div>
                              <pre className="term-session-out">{entry.output || (entry.state === 'running' ? '…' : '(no output)')}</pre>
                            </div>
                          ))}
                        </>
                      )}
                    </div>

                    <form
                      className="term-input-bar"
                      dir="ltr"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const cmd = termInput.trim();
                        if (!cmd || termRunning) return;
                        setTermInput('');
                        runInTerminal(cmd);
                      }}
                    >
                      <span className="term-prompt">$</span>
                      <input
                        className="term-cmd-input"
                        value={termInput}
                        onChange={(e) => setTermInput(e.target.value)}
                        placeholder="npm run dev, git status, node ..."
                        disabled={termRunning}
                      />
                      {termRunning ? (
                        <button type="button" className="btn-ghost compact-btn danger-text" dir="rtl" onClick={() => window.heq.abortTerminal?.()}>
                          إيقاف
                        </button>
                      ) : (
                        <button type="submit" className="btn-primary compact-primary" dir="rtl" disabled={!termInput.trim()}>
                          تشغيل
                        </button>
                      )}
                      {manualTerms.length > 0 && !termRunning && (
                        <button type="button" className="btn-ghost compact-btn" dir="rtl" onClick={() => setManualTerms([])}>
                          مسح
                        </button>
                      )}
                    </form>
                  </div>
                )}

                {inspectorTab === 'code' && (
                  <div className="code-pane">
                    {!activeFile ? (
                      <div className="empty-pane">
                        <Icon d={ICONS.code} size={26} />
                        <p>اختر أي ملف من مستكشف المشروع على اليمين لعرض محتواه هنا.</p>
                      </div>
                    ) : activeFile.error ? (
                      <div className="empty-pane">
                        <p className="error small">{activeFile.error}</p>
                        <button type="button" className="btn-ghost" onClick={() => window.heq.reveal(activeFile.path)}>
                          فتح موقع الملف في النظام
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="code-pane-head" dir="ltr">
                          <code>{activeFile.path}</code>
                          <div className="code-pane-actions" dir="rtl">
                            <button
                              type="button"
                              className="btn-ghost compact-btn"
                              onClick={() => navigator.clipboard?.writeText(activeFile.content)}
                            >
                              نسخ
                            </button>
                            <button type="button" className="btn-ghost compact-btn" onClick={() => window.heq.reveal(activeFile.path)}>
                              إظهار بالمجلد
                            </button>
                          </div>
                        </div>
                        <div className="code-viewer" dir="ltr">
                          {activeFile.content.split(/\r?\n/).map((line, i) => (
                            <div key={i} className="code-line">
                              <span className="code-ln">{i + 1}</span>
                              <span className="code-txt">{line || ' '}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {inspectorTab === 'preview' && (
                  <div className="preview-pane">
                    {site ? (
                      <>
                        <iframe key={site} className="site" src={`heq-file://project/${site}`} sandbox="allow-scripts allow-forms" title="معاينة الموقع" />
                        <div className="site-actions">
                          <button className="btn-ghost" onClick={() => window.heq.openPage(site.split('?')[0])}>
                            فتح في المتصفح
                          </button>
                          <button className="btn-ghost" onClick={() => setSite('')} disabled={!video}>
                            عرض الفيديو
                          </button>
                        </div>
                      </>
                    ) : video ? (
                      <div className="video-stage">
                        {video.startsWith('data:image/') ? (
                          <img src={video} alt="معاينة الفيديو" className="video-frame" />
                        ) : (
                          <video key={video} src={`heq-file://project/${video}`} controls className="video-frame" />
                        )}
                        <DesktopShareToHeqLink videoPath={video} user={status.user} />
                      </div>
                    ) : (
                      <div className="empty-pane">
                        <Icon d={ICONS.play} size={26} />
                        <p>تظهر هنا المعاينة الحية لمواقع الويب وفيديوهات الموشن المصدّرة.</p>
                      </div>
                    )}
                    {(site || video) && (
                      <button className="reveal" onClick={() => window.heq.reveal((site || video).split('?')[0])}>
                        فتح موقع الملف على الجهاز
                      </button>
                    )}
                  </div>
                )}
              </div>
              </div>
            </section>
            </>
          )}
        </div>
      )}

      {personaPickerOpen && (
        <PersonaPicker
          current={liveVoice}
          paid={isPaidPlan}
          onPick={(id) => {
            setLiveVoice(id);
            saveVoice(id);
          }}
          onClose={() => setPersonaPickerOpen(false)}
        />
      )}

      {speakingIdx !== null && (
        <div
          className="hajeen-voice-floater"
          style={{
            left: floaterPos.x,
            top: floaterPos.y,
            ['--voice-pulse' as any]: voicePulse.toFixed(3),
          }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('.floater-stop-btn')) return;
            const startX = e.clientX - floaterPos.x;
            const startY = e.clientY - floaterPos.y;
            const onMove = (ev: PointerEvent) => {
              setFloaterPos({
                x: Math.max(12, Math.min(window.innerWidth - 110, ev.clientX - startX)),
                y: Math.max(12, Math.min(window.innerHeight - 110, ev.clientY - startY)),
              });
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
          title="اسحب لتحريك هجين في أي مكان على الشاشة"
        >
          <div className="floater-wave-ring ring-outer" />
          <div className="floater-wave-ring ring-inner" />
          <div className="floater-orb-wrap">
            <CoreOrb mode={ttsLoadingIdx !== null ? 'thinking' : 'generating'} size={74} />
          </div>
          <button
            type="button"
            className="floater-stop-btn"
            onClick={stopSpeaking}
            title="إيقاف الصوت"
            aria-label="إيقاف الصوت"
          >
            <Icon d={ICONS.stop} size={11} />
          </button>
        </div>
      )}
    </div>
  );
}
