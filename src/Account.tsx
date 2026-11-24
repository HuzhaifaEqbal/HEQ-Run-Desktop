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
  onPlans: () => void;
  onSignOut: () => void;
  onSwitchAccount: () => void;
  onStatusUpdated?: () => void;
  onSkillsChanged: () => void;
};

// Account settings: who is signed in, and every skill — the app's own and the ones the user wrote.
// Everything opens in place on the page; nothing pops up.
export function Account({ email, user, server = 'https://heq-run-6hf7.onrender.com', appVersion, planName, onPlans, onSignOut, onSwitchAccount, onStatusUpdated, onSkillsChanged }: Props) {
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
      setSyncMsg('تم تحديث حالة حساب HEQ Link والاشتراك.');
      onStatusUpdated?.();
    } else {
      setSyncMsg(res?.error || 'تعذر المزامنة الآن.');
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
    // Editing one of the app's skills saves the user's own copy under the same name.
    setDraft({ name: skill.name, title: skill.title, description: skill.description, body: full?.body?.trim() || '', previous: skill.own ? skill.name : undefined });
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
    <div className="page account-page">
      <h1>
        إعدادات <span className="gradient">الحساب</span>
      </h1>

      <section className="account-block">
        <div className="account-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name || ''}
                style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.2)' }}
              />
            ) : (
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'rgba(157,147,255,0.22)',
                  color: '#d7d2ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                }}
              >
                {(user?.name || email || 'H').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="label">الحساب {appVersion ? `• v${appVersion}` : ''}</div>
              <div className="account-email">{user?.name || email}</div>
              {user?.heq_id && <div className="small" style={{ color: '#c4beff' }} dir="ltr">@{user.heq_id}</div>}
              <div className="muted small" dir="ltr">{email || user?.email}</div>
            </div>
          </div>
          <div className="account-actions">
            <span className="pill">{planName}</span>
            <button className="btn-ghost" onClick={onPlans}>
              الخطط والرصيد
            </button>
            <button className="btn-ghost" onClick={onSwitchAccount}>
              تبديل الحساب
            </button>
            <button className="btn-ghost danger-text" onClick={onSignOut}>
              تسجيل الخروج
            </button>
          </div>
        </div>
      </section>

      <section className="account-block">
        <div className="account-row">
          <div>
            <h2 className="section-title">الربط مع HEQ Link</h2>
            {user?.heq_link_linked ? (
              <>
                <p className="muted small">حسابك مرتبط بـ HEQ Link؛ يتزامن اشتراك HEQ Pro / HEQ Pro+ وخيار النشر تلقائياً.</p>
                <p className="small" style={{ marginTop: 6 }}>
                  النشر على HEQ Link:{' '}
                  <b>
                    {!user.heq_link_settings?.agent_publish
                      ? 'موقوف'
                      : user.heq_link_settings?.agent_publish_direct
                      ? 'مباشر'
                      : 'بمراجعة'}
                  </b>{' '}
                  <button
                    type="button"
                    className="link"
                    onClick={() => window.heq.openExternal(buildHeqLinkSettingsUrl(user.heq_link_settings_url, user.heq_id))}
                  >
                    فتح إعدادات HEQ Link
                  </button>
                </p>
              </>
            ) : user?.heq_link_needs_relink ? (
              <p className="error small">تم فك الربط مع HEQ Link. أعد الربط من موقع HEQ Run لاستعادة مزايا الاشتراك والنشر.</p>
            ) : (
              <p className="muted small">اربط حسابك بـ HEQ Link من موقع HEQ Run لتفعيل اشتراك HEQ Pro / HEQ Pro+ الموحد ونشر الفيديوهات مباشرة.</p>
            )}
            {syncMsg && <p className="muted small">{syncMsg}</p>}
          </div>
          <div className="account-actions">
            {user?.heq_link_linked ? (
              <button className="btn-ghost" onClick={syncNow} disabled={syncing}>
                {syncing ? 'جارٍ التحديث…' : 'مزامنة الآن'}
              </button>
            ) : (
              <button className="btn-primary" onClick={() => window.heq.openExternal(`${server}/auth/heqlink/start?mode=link`)}>
                {user?.heq_link_needs_relink ? 'أعد الربط بـ HEQ Link' : 'اربط حسابك بـ HEQ Link'}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="account-block">
        <div className="account-row">
          <div>
            <h2 className="section-title">المهارات</h2>
            <p className="muted small">اكتب / بالمحادثة لتختار مهارة. فيك تكتب مهارة هون، أو تلصقها بالمحادثة وتقول لهجين «احفظها كمهارة».</p>
          </div>
          <div className="account-actions">
            <button className="btn-ghost" onClick={() => window.heq.openRecipesFolder()}>
              افتح مجلد المهارات
            </button>
            <button className="btn-primary" onClick={() => (setError(''), setDraft({ ...EMPTY }))}>
              مهارة جديدة
            </button>
          </div>
        </div>

        {draft && (
          <div className="skill-editor">
            <div className="field-row">
              <label className="field">
                <span>الاسم بعد /</span>
                <input dir="auto" value={draft.name} placeholder="إعلان-مطعم" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              </label>
              <label className="field">
                <span>العنوان</span>
                <input value={draft.title} placeholder="إعلان لمطعم" onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
              </label>
            </div>
            <label className="field">
              <span>شو بتعمل، بسطر واحد</span>
              <input value={draft.description} placeholder="نص قصير بيبلش بالأكلة، وبينتهي بالعنوان ورقم الحجز" onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <label className="field">
              <span>تعليمات المهارة لهجين</span>
              <textarea
                dir="auto"
                value={draft.body}
                placeholder="اكتب أو الصق كيف بدك هجين يشتغل بهالمهارة: الترتيب، الأسلوب، القواعد…"
                onChange={(event) => setDraft({ ...draft, body: event.target.value })}
              />
            </label>
            {error && <p className="error small">{error}</p>}
            <div className="account-actions">
              <button className="btn-primary" onClick={save}>
                احفظ المهارة
              </button>
              <button className="btn-ghost" onClick={() => setDraft(null)}>
                إلغاء
              </button>
            </div>
          </div>
        )}

        {!draft && error && <p className="error small">{error}</p>}

        <div className="skill-list">
          {skills.map((skill) => (
            <div key={skill.name} className={`skill-row ${saved === skill.name ? 'just-saved' : ''}`}>
              <div className="skill-main">
                <div className="skill-name">
                  <code>/{skill.name}</code>
                  <span>{skill.title}</span>
                  <span className={`tag ${skill.own ? '' : 'soft'}`}>{skill.own ? 'مهارتك' : 'من التطبيق'}</span>
                </div>
                {skill.description && <p className="muted small">{skill.description}</p>}
              </div>
              <div className="skill-actions">
                <button className="link" onClick={() => edit(skill)}>
                  {skill.own ? 'تعديل' : 'عدّل نسخة إلك'}
                </button>
                {skill.own && (
                  <button className="link danger-text" onClick={() => remove(skill.name)} onBlur={() => setConfirm('')}>
                    {confirm === skill.name ? 'متأكد؟ اكبس كمان مرة' : 'حذف'}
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
