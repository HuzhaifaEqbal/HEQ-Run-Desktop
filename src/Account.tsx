import { useEffect, useState } from 'react';

type Skill = { name: string; title: string; description: string; own: boolean };
type Draft = { name: string; title: string; description: string; body: string; previous?: string };
const EMPTY: Draft = { name: '', title: '', description: '', body: '' };

type HeqUser = {
  email: string;
  name?: string;
  avatar?: string;
  heq_id?: string | null;
  heq_link_linked?: boolean;
  heq_link_needs_relink?: boolean;
  heq_link_settings?: {
    agent_publish?: boolean;
    agent_publish_direct?: boolean;
    share_stats_with_run?: boolean;
  };
  heq_link_settings_url?: string;
};

// Settings are icons first: a vertical bar of sections, and inside each one rows with an icon, a short line and a
// switch or an icon button. Words only where an icon cannot say it.
type SettingsSection = 'account' | 'permissions' | 'connections' | 'hajeen' | 'skills';
const SI = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
  plug: 'M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0zM12 16v5',
  palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1 .2-2.2 1.3-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10zM7.5 11h.01M10 7h.01M14.5 7h.01M17 11h.01',
  sparkles: 'M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9zM19 3v3M17.5 4.5h3',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z',
  diamond: 'M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 18M15 3l-3 18',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  terminal: 'M4 17l6-6-6-6M12 19h8',
  arrow: 'M15 18l-6-6 6-6',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z',
  sun: 'M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5L19 7',
  edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v6M9 13h6',
  pointer: 'M5 3l6 16 2.2-6.8L20 10z',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  phone: 'M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2',
};
function SvgIcon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
// Gmail's own mark, so the row is recognised at a glance.
function GmailLogo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 18) / 24} viewBox="0 0 24 18" aria-hidden="true">
      <path fill="#4285F4" d="M1.6 18h3.8V8.8L0 4.7v11.7C0 17.3.7 18 1.6 18z" />
      <path fill="#34A853" d="M18.6 18h3.8c.9 0 1.6-.7 1.6-1.6V4.7l-5.4 4.1z" />
      <path fill="#FBBC04" d="M18.6 1.7v7.1L24 4.7V2.5c0-2-2.3-3.2-3.9-2z" />
      <path fill="#EA4335" d="M5.4 8.8V1.7L12 6.6l6.6-4.9v7.1L12 13.7z" />
      <path fill="#C5221F" d="M0 2.5v2.2l5.4 4.1V1.7L3.9.5C2.3-.7 0 .5 0 2.5z" />
    </svg>
  );
}
function IconAction({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`set2-action ${danger ? 'is-danger' : ''}`} onClick={onClick} title={label} aria-label={label}>
      <SvgIcon d={icon} size={20} />
    </button>
  );
}
function Choice({ on, icon, label, hint, onClick }: { on: boolean; icon: string; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" className={`set2-choice ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on} title={hint || label}>
      <SvgIcon d={icon} size={20} />
      <span>{label}</span>
    </button>
  );
}
function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`set2-switch ${on ? 'on' : ''}`} onClick={onChange} />;
}

// What Hajeen may do on this computer without asking. Opening (files, folders, apps, links) is one switch.
const OPEN_ALL = ['file', 'folder', 'app', 'url'];
function PermissionToggles() {
  const heq = (window as any).heq;
  const [always, setAlways] = useState<string[]>([]);
  useEffect(() => {
    void heq?.openPermissions?.().then((p: any) => setAlways(Array.isArray(p?.always) ? p.always : [])).catch(() => {});
  }, []);
  const set = async (kinds: string[], on: boolean) => {
    let next: any = null;
    for (const k of kinds) next = await heq?.setOpenAlways?.(k, on).catch(() => null);
    if (next?.always) setAlways(next.always);
  };
  const openOn = OPEN_ALL.every((k) => always.includes(k));
  const rows = [
    { icon: SI.open, title: 'فتح الملفات والتطبيقات والروابط', hint: 'بيفتح بس، ما بيعدّل ولا بيحذف', on: openOn, toggle: () => set(OPEN_ALL, !openOn) },
    { icon: SI.pointer, title: 'الماوس والكيبورد', hint: 'يشوف الشاشة ويكبس ويكتب بأي تطبيق', on: always.includes('control'), toggle: () => set(['control'], !always.includes('control')) },
    { icon: SI.mail, title: 'قراءة الإيميل', hint: 'الإرسال دايماً بعد ما تراجعه', on: always.includes('email'), toggle: () => set(['email'], !always.includes('email')) },
  ];
  return (
    <>
      {rows.map((r) => (
        <div key={r.title} className="set2-card set2-row">
          <span className="set2-tile">
            <SvgIcon d={r.icon} size={18} />
          </span>
          <div className="set2-row-text">
            <b>{r.title}</b>
            <span className="set2-muted">{r.hint}</span>
          </div>
          <Switch on={r.on} onChange={() => void r.toggle()} label={r.title} />
        </div>
      ))}
    </>
  );
}

// Phone remote: when on, HEQ Run on the phone (same account) sees what Hajeen is doing here, answers his permissions
// and emails, and hands him tasks, also from a call. Off by default.
function PhoneRemoteRow() {
  const heq = (window as any).heq;
  const [state, setState] = useState<{ enabled: boolean; online: boolean }>({ enabled: false, online: false });
  useEffect(() => {
    void heq?.remoteGet?.().then((s: any) => s && setState(s)).catch(() => {});
    return heq?.onRemote?.((s: any) => s && setState(s));
  }, []);
  const toggle = async () => {
    const s = await heq?.remoteSet?.(!state.enabled).catch(() => null);
    if (s) setState(s);
  };
  return (
    <div className="set2-card set2-row">
      <span className="set2-tile">
        <SvgIcon d={SI.phone} size={18} />
      </span>
      <div className="set2-row-text">
        <b>
          التحكم من الجوال{' '}
          {state.enabled && <span className={`set2-dot ${state.online ? 'ok' : 'off'}`} title={state.online ? 'متصل' : 'عم يتصل'} />}
        </b>
        <span className="set2-muted">
          {state.enabled
            ? 'من تبويب «الكمبيوتر» بتطبيق الجوال: تشوف الشغل، توافق، وتبعت مهام، حتى بالمكالمة'
            : 'شغّله لتتابع هجين وتوافق على طلباته وتبعتله مهام من جوالك'}
        </span>
      </div>
      <Switch on={state.enabled} onChange={() => void toggle()} label="التحكم من الجوال" />
    </div>
  );
}

// Gmail: connect once with Google's own sign-in; the mail stays between this computer and Google.
function GmailRow() {
  const heq = (window as any).heq;
  const [state, setState] = useState<{ connected: boolean; email?: string; error?: string; busy?: boolean }>({ connected: false });
  useEffect(() => {
    void heq?.gmailStatus?.().then((s: any) => s && setState(s)).catch(() => {});
  }, []);
  const connect = async () => {
    setState((s) => ({ ...s, busy: true, error: '' }));
    const s = await heq?.gmailConnect?.().catch((e: any) => ({ connected: false, error: e?.message }));
    setState({ ...(s || { connected: false }), busy: false });
  };
  const disconnect = async () => {
    setState((s) => ({ ...s, busy: true }));
    const s = await heq?.gmailDisconnect?.().catch(() => ({ connected: false }));
    setState({ ...(s || { connected: false }), busy: false });
  };
  return (
    <div className="set2-card set2-row">
      <span className="set2-tile set2-tile-logo">
        <GmailLogo />
      </span>
      <div className="set2-row-text">
        <b>
          Gmail <span className={`set2-dot ${state.connected ? 'ok' : 'off'}`} title={state.connected ? 'مربوط' : 'غير مربوط'} />
        </b>
        <span className="set2-muted" dir={state.connected ? 'ltr' : undefined} style={state.connected ? { textAlign: 'start' } : undefined}>
          {state.connected ? state.email || 'مربوط' : state.busy ? 'كمّل بصفحة Google اللي انفتحت…' : 'هجين بيقرأ ويحضّر، وإنت بتبعت'}
        </span>
        {state.error && <span className="set2-error">{state.error}</span>}
      </div>
      {state.connected ? (
        <button type="button" className="set2-icon-btn is-danger" onClick={() => void disconnect()} disabled={state.busy} title="فصل الربط" aria-label="فصل الربط">
          <SvgIcon d={SI.close} size={16} />
        </button>
      ) : (
        <button type="button" className="set2-icon-btn is-primary" onClick={() => void connect()} disabled={state.busy} title="ربط Gmail" aria-label="ربط Gmail">
          <SvgIcon d={SI.plug} size={16} />
        </button>
      )}
    </div>
  );
}

export type TonePreference = 'auto' | 'msa' | 'dialect';
export type DefaultAgentMode = 'plan' | 'ask' | 'auto';
export type ThemeMode = 'dark' | 'light';

function buildHeqLinkSettingsUrl(rawUrl?: string, heqId?: string | null) {
  const base = (rawUrl || 'https://hajen-app.onrender.com/settings').trim();
  const cleanId = heqId ? String(heqId).trim() : '';
  try {
    const u = new URL(base);
    u.searchParams.set('app', 'heqrun');
    if (cleanId) u.searchParams.set('expect', cleanId);
    return u.toString();
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}app=heqrun${cleanId ? `&expect=${encodeURIComponent(cleanId)}` : ''}`;
  }
}

type Props = {
  email?: string;
  user?: HeqUser;
  server?: string;
  appVersion?: string;
  planName: string;
  usage?: { remaining: number; limit: number; bonus?: number };
  tone: TonePreference;
  onToneChange: (tone: TonePreference) => void;
  defaultMode: DefaultAgentMode;
  onDefaultModeChange: (mode: DefaultAgentMode) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onPlans: () => void;
  onSignOut: () => void;
  onSwitchAccount: () => void;
  onStatusUpdated?: () => void;
  onSkillsChanged: () => void;
};

export function Account({
  email,
  user,
  server = 'https://app.heqrun.com',
  appVersion,
  planName,
  usage,
  tone,
  onToneChange,
  defaultMode,
  onDefaultModeChange,
  theme,
  onThemeChange,
  onPlans,
  onSignOut,
  onSwitchAccount,
  onStatusUpdated,
  onSkillsChanged,
}: Props) {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saved, setSaved] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [section, setSection] = useState<SettingsSection>('account');

  const syncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMsg('');
    const res = await window.heq.syncHeqLink();
    if (res?.ok) {
      setSyncMsg('تم تحديث حالة حساب HEQ Link والاشتراك بنجاح.');
      onStatusUpdated?.();
    } else {
      setSyncMsg(res?.error || 'تعذرت المزامنة حالياً.');
    }
    setSyncing(false);
  };

  const load = () => window.heq.recipes().then(setSkills);
  useEffect(() => {
    load();
  }, []);

  const edit = async (skill: Skill) => {
    const full = await window.heq.readRecipe(skill.name);
    setError('');
    setDraft({
      name: skill.name,
      title: skill.title,
      description: skill.description,
      body: full?.body?.trim() || '',
      previous: skill.own ? skill.name : undefined,
    });
  };

  const save = async () => {
    if (!draft) return;
    const result = await window.heq.saveRecipe(draft, draft.previous);
    if (result?.error) return setError(result.error);
    setDraft(null);
    setSaved(result.name);
    setTimeout(() => setSaved(''), 2500);
    await load();
    onSkillsChanged();
  };

  const remove = async (name: string) => {
    if (confirm !== name) return setConfirm(name);
    const result = await window.heq.deleteRecipe(name);
    setConfirm('');
    if (result?.error) return setError(result.error);
    await load();
    onSkillsChanged();
  };

  const total = usage ? usage.limit + (usage.bonus || 0) : 0;
  const left = usage ? usage.remaining + (usage.bonus || 0) : 0;
  const SECTIONS: { id: SettingsSection; label: string; icon: string }[] = [
    { id: 'account', label: 'الحساب', icon: SI.user },
    { id: 'permissions', label: 'الصلاحيات', icon: SI.shield },
    { id: 'connections', label: 'الربط', icon: SI.plug },
    { id: 'hajeen', label: 'هجين والمظهر', icon: SI.palette },
    { id: 'skills', label: 'المهارات', icon: SI.sparkles },
  ];
  const current = SECTIONS.find((s) => s.id === section) || SECTIONS[0];

  return (
    <div className="page settings-page set2">
      <nav className="set2-rail" aria-label="أقسام الإعدادات">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" className={`set2-rail-btn ${section === s.id ? 'on' : ''}`} onClick={() => setSection(s.id)} title={s.label} aria-label={s.label} aria-current={section === s.id ? 'page' : undefined}>
            <SvgIcon d={s.icon} size={19} />
          </button>
        ))}
        {appVersion && (
          <span className="set2-version" dir="ltr" title={`HEQ Run Desktop v${appVersion}`}>
            v{appVersion}
          </span>
        )}
      </nav>

      <div className="set2-body">
        <h1 className="set2-title">{current.label}</h1>

        {section === 'account' && (
          <div className="set2-stack">
            <div className="set2-card set2-profile">
              {user?.avatar ? <img src={user.avatar} alt="" className="set2-avatar" /> : <div className="set2-avatar set2-avatar-fallback">{(user?.name || email || 'H').charAt(0).toUpperCase()}</div>}
              <div className="set2-profile-meta">
                <div className="set2-profile-name">
                  <span>{user?.name || email}</span>
                  <span className="set2-plan">
                    <SvgIcon d={SI.crown} size={13} />
                    {planName}
                  </span>
                </div>
                {user?.heq_id && <span className="set2-handle" dir="ltr">@{user.heq_id}</span>}
                <span className="set2-muted" dir="ltr">{email || user?.email}</span>
              </div>
            </div>
            {usage && (
              <div className="set2-card">
                <div className="set2-credit-line">
                  <span className="set2-muted">الرصيد اليوم</span>
                  <b dir="ltr">
                    {left.toLocaleString('en')} / {total.toLocaleString('en')}
                  </b>
                </div>
                <div className="set2-bar">
                  <div style={{ width: `${total ? Math.min(100, (left / total) * 100) : 0}%` }} />
                </div>
              </div>
            )}
            <div className="set2-actions">
              <IconAction icon={SI.diamond} label="الخطط والرصيد" onClick={onPlans} />
              <IconAction icon={SI.users} label="تبديل الحساب" onClick={onSwitchAccount} />
              <IconAction icon={SI.logout} label="تسجيل الخروج" onClick={onSignOut} danger />
            </div>
          </div>
        )}

        {section === 'permissions' && (
          <div className="set2-stack">
            <p className="set2-lead">ما تشغّله هنا يعمله هجين بدون ما يسألك. الباقي بيسألك عنه أول مرة بكل مهمة.</p>
            <PermissionToggles />
            <div className="set2-card set2-row">
              <span className="set2-tile">
                <SvgIcon d={SI.terminal} size={18} />
              </span>
              <div className="set2-row-text">
                <b>أوامر الطرفية</b>
                <span className="set2-muted">بتتحدد من «طريقة العمل» بقسم هجين والمظهر</span>
              </div>
              <button type="button" className="set2-icon-btn" onClick={() => setSection('hajeen')} title="افتح طريقة العمل" aria-label="افتح طريقة العمل">
                <SvgIcon d={SI.arrow} size={16} />
              </button>
            </div>
          </div>
        )}

        {section === 'connections' && (
          <div className="set2-stack">
            <PhoneRemoteRow />
            <GmailRow />
            <div className="set2-card set2-row">
              <span className="set2-tile">
                <SvgIcon d={SI.link} size={18} />
              </span>
              <div className="set2-row-text">
                <b>
                  HEQ Link <span className={`set2-dot ${user?.heq_link_linked ? 'ok' : 'bad'}`} title={user?.heq_link_linked ? 'متصل' : 'غير مرتبط'} />
                </b>
                <span className="set2-muted">
                  {user?.heq_link_linked
                    ? `النشر: ${!user.heq_link_settings?.agent_publish ? 'متوقف' : user.heq_link_settings?.agent_publish_direct ? 'مباشر' : 'بمراجعة'}`
                    : user?.heq_link_needs_relink
                      ? 'انفك الربط، أعد الربط لترجع الخطة والنشر'
                      : 'غير مرتبط'}
                </span>
                {syncMsg && <span className="set2-muted">{syncMsg}</span>}
              </div>
              {user?.heq_link_linked ? (
                <>
                  <button type="button" className={`set2-icon-btn ${syncing ? 'spin' : ''}`} onClick={syncNow} disabled={syncing} title="مزامنة الآن" aria-label="مزامنة الآن">
                    <SvgIcon d={SI.refresh} size={16} />
                  </button>
                  <button
                    type="button"
                    className="set2-icon-btn"
                    onClick={() => window.heq.openExternal(buildHeqLinkSettingsUrl(user.heq_link_settings_url, user.heq_id))}
                    title="إعدادات HEQ Link"
                    aria-label="إعدادات HEQ Link"
                  >
                    <SvgIcon d={SI.external} size={16} />
                  </button>
                </>
              ) : (
                <button type="button" className="set2-icon-btn is-primary" onClick={() => window.heq.openExternal(`${server}/auth/heqlink/start?mode=link`)} title="ربط HEQ Link" aria-label="ربط HEQ Link">
                  <SvgIcon d={SI.plug} size={16} />
                </button>
              )}
            </div>
          </div>
        )}

        {section === 'hajeen' && (
          <div className="set2-stack">
            <div className="set2-card">
              <div className="set2-sub">المظهر</div>
              <div className="set2-choices">
                <Choice on={theme === 'dark'} icon={SI.moon} label="داكن" onClick={() => onThemeChange('dark')} />
                <Choice on={theme === 'light'} icon={SI.sun} label="فاتح" onClick={() => onThemeChange('light')} />
              </div>
            </div>
            <div className="set2-card">
              <div className="set2-sub">طريقة العمل</div>
              <div className="set2-choices">
                <Choice on={defaultMode === 'auto'} icon={SI.bolt} label="تلقائي" hint="ينفّذ المهمة كاملة" onClick={() => onDefaultModeChange('auto')} />
                <Choice on={defaultMode === 'ask'} icon={SI.shield} label="موافقة ذكية" hint="يسأل قبل الحساس" onClick={() => onDefaultModeChange('ask')} />
                <Choice on={defaultMode === 'plan'} icon={SI.map} label="تخطيط" hint="الخطة أولاً" onClick={() => onDefaultModeChange('plan')} />
              </div>
            </div>
            <div className="set2-card">
              <div className="set2-sub">أسلوب الحديث</div>
              <div className="set2-choices">
                <Choice on={tone === 'auto'} icon={SI.sparkles} label="متكيّف" onClick={() => onToneChange('auto')} />
                <Choice on={tone === 'msa'} icon={SI.book} label="فصحى" onClick={() => onToneChange('msa')} />
                <Choice on={tone === 'dialect'} icon={SI.chat} label="لهجتي" onClick={() => onToneChange('dialect')} />
              </div>
            </div>
          </div>
        )}

        {section === 'skills' && (
          <div className="set2-stack">
            <div className="set2-row-end">
              <p className="set2-lead">اكتب / بصندوق المحادثة لتشغّل أي مهارة.</p>
              <button type="button" className="set2-icon-btn" onClick={() => window.heq.openRecipesFolder()} title="فتح مجلد المهارات" aria-label="فتح مجلد المهارات">
                <SvgIcon d={SI.folder} size={16} />
              </button>
              <button type="button" className="set2-icon-btn is-primary" onClick={() => (setError(''), setDraft({ ...EMPTY }))} title="مهارة جديدة" aria-label="مهارة جديدة">
                <SvgIcon d={SI.plus} size={16} />
              </button>
            </div>

            {draft && (
              <div className="set2-card skill-editor">
                <div className="field-row">
                  <label className="field">
                    <span>الاسم بعد /</span>
                    <input dir="auto" value={draft.name} placeholder="مراجعة-كود" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                  </label>
                  <label className="field">
                    <span>العنوان</span>
                    <input value={draft.title} placeholder="مراجعة كود شاملة" onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
                  </label>
                </div>
                <label className="field">
                  <span>وصف بسطر واحد</span>
                  <input value={draft.description} placeholder="يفحص الأداء والأمان ويقترح إصلاحات" onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                </label>
                <label className="field">
                  <span>تعليمات المهارة لهجين</span>
                  <textarea dir="auto" value={draft.body} placeholder="الخطوات والقواعد اللي بدك هجين يتبعها…" onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
                </label>
                {error && <p className="error small">{error}</p>}
                <div className="set2-row-end">
                  <button type="button" className="set2-icon-btn" onClick={() => setDraft(null)} title="إلغاء" aria-label="إلغاء">
                    <SvgIcon d={SI.close} size={16} />
                  </button>
                  <button type="button" className="set2-icon-btn is-primary" onClick={save} title="حفظ المهارة" aria-label="حفظ المهارة">
                    <SvgIcon d={SI.check} size={16} />
                  </button>
                </div>
              </div>
            )}

            {!draft && error && <p className="error small">{error}</p>}

            <div className="skill-grid">
              {skills.map((skill) => (
                <div key={skill.name} className={`skill-card ${saved === skill.name ? 'just-saved' : ''}`}>
                  <div className="skill-card-top">
                    <code dir="ltr">/{skill.name}</code>
                    <span className={`tag ${skill.own ? '' : 'soft'}`}>{skill.own ? 'مخصّصة' : 'مدمجة'}</span>
                  </div>
                  <div className="skill-card-title">{skill.title}</div>
                  {skill.description && <p className="muted small skill-card-desc">{skill.description}</p>}
                  <div className="skill-card-actions">
                    <button type="button" className="set2-icon-btn sm" onClick={() => edit(skill)} title={skill.own ? 'تعديل' : 'تخصيص نسخة'} aria-label={skill.own ? 'تعديل' : 'تخصيص نسخة'}>
                      <SvgIcon d={SI.edit} size={14} />
                    </button>
                    {skill.own && (
                      <button
                        type="button"
                        className={`set2-icon-btn sm ${confirm === skill.name ? 'is-danger' : ''}`}
                        onClick={() => remove(skill.name)}
                        onBlur={() => setConfirm('')}
                        title={confirm === skill.name ? 'اكبس مرة ثانية للحذف' : 'حذف'}
                        aria-label="حذف"
                      >
                        <SvgIcon d={SI.trash} size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
