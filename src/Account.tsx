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

// What Hajeen may open on this computer without asking. Each kind is asked about in the chat the first time;
// "always allow" there turns it on here, and it can be turned off here.
const OPEN_KINDS = [
  ['file', 'الملفات', 'يفتح الملف بتطبيقه المعتاد'],
  ['folder', 'المجلدات', 'يفتح المجلد في مستكشف الملفات'],
  ['app', 'التطبيقات', 'يشغّل تطبيقاً مثبّتاً على جهازك بالاسم'],
  ['url', 'صفحات الويب', 'يفتح الرابط في متصفحك الافتراضي'],
  ['control', 'الماوس والكيبورد', 'يشوف الشاشة ويكبس ويكتب داخل أي تطبيق'],
  ['email', 'قراءة الإيميل', 'يقرأ إيميلاتك في Gmail (الإرسال دائماً بعد مراجعتك)'],
] as const;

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
    <div className="settings-row">
      <div className="settings-row-info">
        <div className="settings-row-title">Gmail</div>
        <div className="muted small">
          {state.connected
            ? `مربوط بـ ${state.email || 'حسابك'}. هجين يقرأ ويحضّر الإيميلات، وما بيبعت شي إلا بعد ما تراجعه وتكبس إرسال.`
            : state.busy
              ? 'كمّل تسجيل الدخول بصفحة Google اللي انفتحت بمتصفحك…'
              : 'اربط حسابك ليقدر هجين يقرأ إيميلاتك ويحضّرلك الردود. الإيميلات بتضل بين جهازك وGoogle.'}
        </div>
        {state.error && <div className="small" style={{ color: 'var(--bad)' }}>{state.error}</div>}
      </div>
      {state.connected ? (
        <button type="button" className="btn-ghost" onClick={() => void disconnect()} disabled={state.busy}>
          فصل الربط
        </button>
      ) : (
        <button type="button" className="btn-primary compact-primary" onClick={() => void connect()} disabled={state.busy}>
          ربط Gmail
        </button>
      )}
    </div>
  );
}
function OpenPermissionsRow() {
  const heq = (window as any).heq;
  const [always, setAlways] = useState<string[]>([]);
  useEffect(() => {
    void heq?.openPermissions?.().then((p: any) => setAlways(Array.isArray(p?.always) ? p.always : [])).catch(() => {});
  }, []);
  const toggle = async (kind: string) => {
    const next = await heq?.setOpenAlways?.(kind, !always.includes(kind)).catch(() => null);
    if (next?.always) setAlways(next.always);
  };
  return (
    <div className="settings-row open-perms">
      <div className="settings-row-info">
        <div className="settings-row-title">ما يفعله هجين على جهازك بدون أن يسأل</div>
        <div className="muted small">ما ليس مفعّلاً هنا يسألك عنه في المحادثة (أو في نافذته العائمة أثناء المكالمة) قبل أن يبدأ.</div>
      </div>
      <div className="open-perms-list">
        {OPEN_KINDS.map(([kind, label, hint]) => (
          <label key={kind} className="open-perm" title={hint}>
            <input type="checkbox" checked={always.includes(kind)} onChange={() => void toggle(kind)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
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
  server = 'https://heq-run-6hf7.onrender.com',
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

  return (
    <div className="page settings-page">
      <div className="settings-hero">
        <div>
          <h1>
            إعدادات <span className="gradient">الحساب والوكيل</span>
          </h1>
          <p className="muted small" style={{ marginTop: 4 }}>
            تحكّم بحسابك، أسلوب هجين، صلاحيات التنفيذ المحلي، والمهارات المخصّصة من مكان واحد.
          </p>
        </div>
        {appVersion && <span className="version-pill" dir="ltr">HEQ Run Desktop v{appVersion}</span>}
      </div>

      {/* 1. Profile & Subscription Card */}
      <section className="glass settings-card">
        <div className="settings-card-head">
          <div className="settings-profile">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name || ''} className="avatar-img xl" />
            ) : (
              <div className="avatar-fallback xl">{(user?.name || email || 'H').charAt(0).toUpperCase()}</div>
            )}
            <div className="settings-profile-meta">
              <div className="settings-profile-name">
                <span>{user?.name || email}</span>
                <span className="pill">{planName}</span>
              </div>
              <div className="settings-profile-sub">
                {user?.heq_id && <span className="heq-handle" dir="ltr">@{user.heq_id}</span>}
                <span className="muted small" dir="ltr">{email || user?.email}</span>
                {usage && (
                  <span className="muted small" dir="ltr">
                    · الرصيد: {usage.remaining + (usage.bonus || 0)} / {usage.limit + (usage.bonus || 0)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="account-actions">
            <button className="btn-primary compact-primary" onClick={onPlans}>
              الخطط والرصيد
            </button>
            <button className="btn-ghost compact-btn" onClick={onSwitchAccount}>
              تبديل الحساب
            </button>
            <button className="btn-ghost compact-btn danger-text" onClick={onSignOut}>
              تسجيل الخروج
            </button>
          </div>
        </div>
      </section>

      {/* 2. Agent Behavior & Local Execution Card */}
      <section className="glass settings-card">
        <div className="settings-section-bar">
          <div>
            <h2 className="section-title">سلوك الوكيل «هجين» والتنفيذ المحلي</h2>
            <p className="muted small">إعدادات اللغة، وضع الصلاحيات الافتراضي، وضمانات التشغيل المحلي على جهازك.</p>
          </div>
        </div>

        <div className="settings-rows">
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-title">المظهر (الثيم الرسمي)</div>
              <div className="muted small">زجاجي أحادي اللون — بدّل بين الوضع الداكن (أسود) والوضع الفاتح (أبيض).</div>
            </div>
            <div className="track small" role="radiogroup" aria-label="المظهر">
              {(
                [
                  ['dark', 'داكن (أسود)'],
                  ['light', 'فاتح (أبيض)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={theme === id}
                  className={theme === id ? 'tab-raised' : ''}
                  onClick={() => onThemeChange(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-title">أسلوب الحديث في المحادثة</div>
              <div className="muted small">تبقى القوائم والأوامر والإجراءات الرسمية بالفصحى المعاصرة دائماً.</div>
            </div>
            <div className="track small" role="radiogroup" aria-label="أسلوب حديث هجين">
              {(
                [
                  ['auto', 'هجين متكيّف'],
                  ['msa', 'فصحى معاصرة'],
                  ['dialect', 'حسب لهجتي'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={tone === id}
                  className={tone === id ? 'tab-raised' : ''}
                  onClick={() => onToneChange(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-title">وضع التنفيذ الافتراضي</div>
              <div className="muted small">يحدّد متى يطلب هجين موافقتك قبل تشغيل أوامر الطرفية أو تعديل الملفات.</div>
            </div>
            <div className="track small" role="radiogroup" aria-label="وضع التنفيذ الافتراضي">
              {(
                [
                  ['plan', 'تخطيط فقط'],
                  ['ask', 'موافقة ذكية'],
                  ['auto', 'تنفيذ تلقائي'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={defaultMode === id}
                  className={defaultMode === id ? 'tab-raised' : ''}
                  onClick={() => onDefaultModeChange(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <OpenPermissionsRow />
          <GmailRow />

          <div className="settings-guarantees">
            <div className="guarantee-chip">
              <span className="guarantee-dot ok" />
              <div>
                <div className="guarantee-title">تشغيل وتصدير محلي بالكامل</div>
                <div className="muted small">تُنفّذ المهام وتعديلات المشاريع وتصدير الفيديو مباشرة على جهازك بسرعة وخصوصية كاملة.</div>
              </div>
            </div>
            <div className="guarantee-chip">
              <span className="guarantee-dot ok" />
              <div>
                <div className="guarantee-title">ملكية كاملة لأعمالك وسجلّك</div>
                <div className="muted small">تُحفظ جميع تعديلاتك ومشاريعك باسمك فقط دون أي بصمات أو توقيع لأي جهة خارجية.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HEQ Link Integration Card */}
      <section className="glass settings-card">
        <div className="settings-row" style={{ borderTop: 0, paddingTop: 0 }}>
          <div className="settings-row-info">
            <div className="settings-title-line">
              <h2 className="section-title">الربط مع منظومة HEQ Link</h2>
              <span className={`state-chip ${user?.heq_link_linked ? 'done' : 'failed'}`}>
                {user?.heq_link_linked ? 'متصل' : 'غير مرتبط'}
              </span>
            </div>
            {user?.heq_link_linked ? (
              <>
                <p className="muted small">يتزامن اشتراك HEQ Pro / HEQ Pro+ وخيارات النشر تلقائياً مع حسابك.</p>
                <div className="settings-inline-meta">
                  <span className="small">
                    حالة النشر:{' '}
                    <b>
                      {!user.heq_link_settings?.agent_publish
                        ? 'متوقف'
                        : user.heq_link_settings?.agent_publish_direct
                        ? 'مباشر'
                        : 'بمراجعة'}
                    </b>
                  </span>
                  <button
                    type="button"
                    className="link small"
                    onClick={() => window.heq.openExternal(buildHeqLinkSettingsUrl(user.heq_link_settings_url, user.heq_id))}
                  >
                    فتح إعدادات HEQ Link ↗
                  </button>
                </div>
              </>
            ) : user?.heq_link_needs_relink ? (
              <p className="error small">تم فك الربط مع HEQ Link. أعد الربط لاستعادة الاشتراك ومزايا النشر.</p>
            ) : (
              <p className="muted small">اربط حسابك بـ HEQ Link لتفعيل الاشتراك الموحد ونشر مشاريعك مباشرة.</p>
            )}
            {syncMsg && <p className="muted small" style={{ marginTop: 4 }}>{syncMsg}</p>}
          </div>
          <div className="account-actions">
            {user?.heq_link_linked ? (
              <button className="btn-ghost compact-btn" onClick={syncNow} disabled={syncing}>
                {syncing ? 'جارٍ المزامنة…' : 'مزامنة الآن'}
              </button>
            ) : (
              <button className="btn-primary compact-primary" onClick={() => window.heq.openExternal(`${server}/auth/heqlink/start?mode=link`)}>
                {user?.heq_link_needs_relink ? 'إعادة الربط' : 'ربط HEQ Link'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4. Skills Card */}
      <section className="glass settings-card">
        <div className="settings-card-head">
          <div>
            <h2 className="section-title">المهارات المخصّصة (/skills)</h2>
            <p className="muted small">اكتب / داخل صندوق المحادثة لتشغيل أي مهارة، أو أنشئ مهارة جديدة هنا.</p>
          </div>
          <div className="account-actions">
            <button className="btn-ghost compact-btn" onClick={() => window.heq.openRecipesFolder()}>
              فتح المجلد
            </button>
            <button className="btn-primary compact-primary" onClick={() => (setError(''), setDraft({ ...EMPTY }))}>
              + مهارة جديدة
            </button>
          </div>
        </div>

        {draft && (
          <div className="skill-editor">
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
              <span>وصف مختصر في سطر واحد</span>
              <input value={draft.description} placeholder="يفحص الأداء والأمان والاختبارات ويقترح إصلاحات دقيقة" onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <label className="field">
              <span>تعليمات المهارة لهجين</span>
              <textarea
                dir="auto"
                value={draft.body}
                placeholder="اكتب الخطوات والقواعد التي تريد من هجين اتباعها عند استدعاء هذه المهارة…"
                onChange={(event) => setDraft({ ...draft, body: event.target.value })}
              />
            </label>
            {error && <p className="error small">{error}</p>}
            <div className="account-actions">
              <button className="btn-primary compact-primary" onClick={save}>
                حفظ المهارة
              </button>
              <button className="btn-ghost compact-btn" onClick={() => setDraft(null)}>
                إلغاء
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
                <button className="link small" onClick={() => edit(skill)}>
                  {skill.own ? 'تعديل' : 'تخصيص نسخة'}
                </button>
                {skill.own && (
                  <button className="link small danger-text" onClick={() => remove(skill.name)} onBlur={() => setConfirm('')}>
                    {confirm === skill.name ? 'تأكيد الحذف؟' : 'حذف'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
