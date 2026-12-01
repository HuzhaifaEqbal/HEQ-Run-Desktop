import React, { useEffect, useMemo, useState } from 'react';
import type {
  LightMotionAction,
  LightMotionCharacterStyle,
  LightMotionIdentity,
  LightMotionPropName,
  LightMotionScene,
  LightMotionTimeOfDay,
  LightMotionVisualStyle,
  LightMotionWorld,
  VideoSpec,
} from './lightmotion/spec';
import { LIGHTMOTION_PALETTES, LightMotionFrame } from './lightmotion/LightMotionFrame';
import { Studio } from './studio/Studio';

export type DesktopDropAction = 'lightmotion' | 'tutorial' | 'clips';

export interface PickedMediaInfo {
  filePath: string;
  fileName: string;
  durationSeconds: number;
  width: number;
  height: number;
  sizeBytes: number;
  hasVideo: boolean;
  hasAudio: boolean;
}

interface HighlightMoment {
  title: string;
  start: number;
  end: number;
  excerpt: string;
  reason?: string;
}

const TIME_OPTIONS: { id: LightMotionTimeOfDay; label: string }[] = [
  { id: 'day', label: 'نهار' },
  { id: 'sunset', label: 'غروب' },
  { id: 'night', label: 'ليل' },
];

const ACTION_OPTIONS: { id: LightMotionAction; label: string }[] = [
  { id: 'stand', label: 'واقف' },
  { id: 'walk', label: 'يمشي' },
  { id: 'dua', label: 'دعاء' },
  { id: 'look_up', label: 'ينظر للأعلى' },
  { id: 'point', label: 'يشير' },
  { id: 'think', label: 'يفكر' },
  { id: 'sit', label: 'جالس' },
  { id: 'none', label: 'بدون شخصية' },
];

const PROP_OPTIONS: { id: LightMotionPropName; label: string }[] = [
  { id: 'house', label: 'بيت' },
  { id: 'mosque', label: 'مسجد' },
  { id: 'palm', label: 'نخلة' },
  { id: 'book', label: 'كتاب' },
  { id: 'scale', label: 'ميزان' },
  { id: 'clock', label: 'ساعة' },
  { id: 'door', label: 'باب نور' },
  { id: 'heart', label: 'قلب' },
  { id: 'rain', label: 'مطر' },
  { id: 'dunes', label: 'كثبان' },
];

function fmtDur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${r}`;
}

function fmtSize(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Inline crisp SVG icons (ZERO emojis)
const IconPlay = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="3" />
    <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
  </svg>
);
const IconUpload = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" x2="12" y1="3" y2="15" />
  </svg>
);
const IconSparkles = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
  </svg>
);
const IconScreen = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="14" x="2" y="3" rx="2" />
    <line x1="8" x2="16" y1="21" y2="21" />
    <line x1="12" x2="12" y1="17" y2="21" />
  </svg>
);
const IconScissors = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="6" r="3" />
    <path d="M8.12 8.12 12 12" />
    <path d="M20 4 8.12 15.88" />
    <circle cx="6" cy="18" r="3" />
    <path d="M14.8 14.8 20 20" />
  </svg>
);
const IconCheck = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const IconFilm = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M7 3v18" />
    <path d="M17 3v18" />
    <path d="M3 12h18" />
  </svg>
);

// Picking or dropping a clip from the welcome screen: the same checks as the drop zone (up to 5 minutes).
export async function pickDesktopMedia(filePath?: string): Promise<{ media?: PickedMediaInfo; error?: string }> {
  try {
    const info: PickedMediaInfo | null = filePath ? await (window as any).heq.lmProbeFile(filePath) : await (window as any).heq.lmPickMedia();
    if (!info) return {};
    if (info.durationSeconds > 300.5) return { error: `مدة المقطع (${fmtDur(info.durationSeconds)}) أطول من الحد على الكمبيوتر (5 دقائق).` };
    return { media: info };
  } catch {
    return { error: filePath ? 'تعذر تحليل الملف. تأكد أنه فيديو أو صوت صالح.' : 'تعذر قراءة الملف المختار.' };
  }
}

// ---------- 1. First-Screen Video Drop Zone ----------
export const DesktopVideoDropZone: React.FC<{
  onStart: (media: PickedMediaInfo, action: DesktopDropAction) => void;
  // A clip already chosen elsewhere (the welcome screen): the zone opens on its options. onReset goes back there.
  initialMedia?: PickedMediaInfo | null;
  onReset?: () => void;
}> = ({ onStart, initialMedia = null, onReset }) => {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [media, setMedia] = useState<PickedMediaInfo | null>(initialMedia);
  const [action, setAction] = useState<DesktopDropAction>('lightmotion');
  const [consented, setConsented] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndSet = (info: PickedMediaInfo | null) => {
    if (!info) return;
    if (info.durationSeconds > 300.5) {
      setError(`مدة المقطع (${fmtDur(info.durationSeconds)}) تتجاوز الحد الأقصى على الديسكتوب (300 ثانية / 5 دقائق).`);
      return;
    }
    setError(null);
    setMedia(info);
  };

  const handlePick = async () => {
    setError(null);
    setLoading(true);
    try {
      const picked = await (window as any).heq.lmPickMedia();
      validateAndSet(picked);
    } catch {
      setError('تعذر قراءة ملف الفيديو أو الصوت المختار.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0] as (File & { path?: string }) | undefined;
    const filePath = file?.path;
    if (!filePath) {
      setError('اسحب ملف فيديو/صوت من جهازك أو اضغط زر الاختيار.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const info = await (window as any).heq.lmProbeFile(filePath);
      validateAndSet(info);
    } catch {
      setError('تعذر تحليل الملف المسحوب. تأكد أنه فيديو أو صوت صالح.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lm-drop-shell" dir="rtl">
      {!media ? (
        <div
          className={`lm-dropzone ${dragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => void handleDrop(e)}
          onClick={() => !loading && void handlePick()}
          role="button"
          tabIndex={0}
        >
          <div className="lm-drop-anim" aria-hidden="true">
            <div className="lm-drop-clip"><IconPlay /></div>
            <div className="lm-drop-tray" />
          </div>
          <h3 className="lm-drop-title">{loading ? 'جاري فحص المقطع محلياً…' : 'ضع الفيديو هنا'}</h3>
          <p className="lm-drop-desc">اسحب مقطع الفيديو أو الصوت وأفلته داخل الصندوق، أو اختره من جهازك</p>
          <div className="lm-drop-actions">
            <button
              type="button"
              className="lm-btn-white"
              disabled={loading}
              onClick={(e) => { e.stopPropagation(); void handlePick(); }}
            >
              <IconUpload />
              <span>اختيار فيديو أو صوت</span>
            </button>
          </div>
          <div className="lm-drop-meta">
            <span>تصيير محلي على جهازك بجودة 1080×1920</span>
            <span>•</span>
            <span>حتى 5 دقائق (300 ثانية) على الديسكتوب</span>
          </div>
          {error && <div className="lm-error-box">{error}</div>}
        </div>
      ) : (
        <div className="lm-post-drop">
          <div className="lm-file-bar">
            <div className="lm-file-info">
              <div className="lm-file-thumb"><IconFilm /></div>
              <div>
                <div className="lm-file-name">{media.fileName}</div>
                <div className="lm-file-sub">
                  <span>المدة: {fmtDur(media.durationSeconds)}</span>
                  {media.width > 0 && <span>• {media.width}×{media.height}</span>}
                  <span>• {fmtSize(media.sizeBytes)}</span>
                  <span className="lm-badge-ok"><IconCheck /> جاهز محلياً على جهازك</span>
                </div>
              </div>
            </div>
            <button type="button" className="lm-btn-ghost" onClick={() => { if (onReset) return onReset(); setMedia(null); setConsented(false); setError(null); }}>
              تغيير المقطع
            </button>
          </div>

          <div className="lm-options-label">ماذا تريد أن تصنع من هذا المقطع؟</div>
          <div className="lm-options-grid">
            <button type="button" className={`lm-opt-card ${action === 'lightmotion' ? 'selected' : ''}`} onClick={() => setAction('lightmotion')}>
              <div className="lm-opt-top">
                <span className="lm-opt-icon"><IconSparkles /></span>
                <span className="lm-opt-tag">متاح الآن</span>
              </div>
              <div className="lm-opt-title">حوّله إلى لايت موشن</div>
              <div className="lm-opt-desc">عالم بصري مخصّص لسياق كلامك مع شاشة مراجعة وتصيير محلي على جهازك.</div>
            </button>

            <button type="button" className={`lm-opt-card ${action === 'tutorial' ? 'selected' : ''}`} onClick={() => setAction('tutorial')}>
              <div className="lm-opt-top">
                <span className="lm-opt-icon"><IconScreen /></span>
                <span className="lm-opt-tag">متاح الآن</span>
              </div>
              <div className="lm-opt-title">فيديو شرح من تسجيل الشاشة</div>
              <div className="lm-opt-desc">استخراج شبكة لقطات (Contact Sheet) وتحويل الشرح إلى مشاهد منظمة.</div>
            </button>

            <button type="button" className={`lm-opt-card ${action === 'clips' ? 'selected' : ''}`} onClick={() => setAction('clips')}>
              <div className="lm-opt-top">
                <span className="lm-opt-icon"><IconScissors /></span>
                <span className="lm-opt-tag">متاح الآن</span>
              </div>
              <div className="lm-opt-title">قص أفضل اللحظات</div>
              <div className="lm-opt-desc">تحديد أقوى اللحظات وقصها فوراً على جهازك أو تحويلها إلى لايت موشن.</div>
            </button>
          </div>

          <div className="lm-confirm-row">
            <label className="lm-checkbox-label" onClick={() => setConsented((v) => !v)}>
              <span className={`lm-check-box ${consented ? 'checked' : ''}`} role="checkbox" aria-checked={consented}>
                {consented && <IconCheck />}
              </span>
              <span>أنت مسؤول عن حقك في نشر هذا المقطع واستخدام محتواه الصوتي.</span>
            </label>
            <button
              type="button"
              className="lm-btn-white"
              disabled={!consented}
              onClick={() => onStart(media, action)}
            >
              <span>
                {action === 'clips'
                  ? 'استخراج وقص أفضل اللحظات'
                  : action === 'tutorial'
                  ? 'تحليل تسجيل الشاشة وبناء الشرح'
                  : 'ابدأ التفريغ وبناء السيناريو'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------- 2. Identity Card Modal ----------
const DesktopIdentityModal: React.FC<{
  initial: LightMotionIdentity;
  isFreePlan: boolean;
  saving: boolean;
  onSave: (next: LightMotionIdentity) => void;
  onClose: () => void;
}> = ({ initial, isFreePlan, saving, onSave, onClose }) => {
  const [accentColor, setAccentColor] = useState(initial.accentColor || '#E8B53A');
  const [showSpeakerName, setShowSpeakerName] = useState(Boolean(initial.showSpeakerName));
  const [characterSize, setCharacterSize] = useState<'normal' | 'large'>(initial.characterSize === 'large' ? 'large' : 'normal');
  const [showWatermark, setShowWatermark] = useState(isFreePlan ? true : Boolean(initial.showWatermark));

  return (
    <div className="lm-modal-backdrop" dir="rtl">
      <div className="lm-modal-card">
        <div className="lm-modal-head">
          <div>
            <div className="lm-eyebrow">بطاقة الهوية البصرية</div>
            <h3>اضبط هوية فيديوهات اللايت موشن</h3>
          </div>
          <button type="button" className="lm-btn-ghost" onClick={onClose}>إغلاق</button>
        </div>

        <div className="lm-modal-body">
          <div>
            <div className="lm-field-label">اللون المميّز</div>
            <div className="lm-palette-grid">
              {LIGHTMOTION_PALETTES.map((pal) => {
                const active = accentColor.toLowerCase() === pal.accent.toLowerCase();
                return (
                  <button
                    key={pal.id}
                    type="button"
                    className={`lm-pal-btn ${active ? 'active' : ''}`}
                    onClick={() => setAccentColor(pal.accent)}
                  >
                    <span className="lm-pal-dot" style={{ background: pal.accent }} />
                    <span>{pal.nameAr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lm-toggle-row">
            <div>
              <div className="lm-field-label">إظهار اسم المتحدث أسفل الفيديو</div>
              <div className="lm-field-hint">اسم المتحدث الفعلي يُكتب لكل فيديو على حدة في شاشة المراجعة.</div>
            </div>
            <div className="lm-seg">
              <button type="button" className={showSpeakerName ? 'active' : ''} onClick={() => setShowSpeakerName(true)}>نعم</button>
              <button type="button" className={!showSpeakerName ? 'active' : ''} onClick={() => setShowSpeakerName(false)}>لا</button>
            </div>
          </div>

          <div className="lm-toggle-row">
            <div className="lm-field-label">حجم الشخصية</div>
            <div className="lm-seg">
              <button type="button" className={characterSize === 'normal' ? 'active' : ''} onClick={() => setCharacterSize('normal')}>عادي</button>
              <button type="button" className={characterSize === 'large' ? 'active' : ''} onClick={() => setCharacterSize('large')}>كبير</button>
            </div>
          </div>

          <div className="lm-toggle-row">
            <div>
              <div className="lm-field-label">العلامة المائية "صُنع بواسطة HEQ"</div>
              <div className="lm-field-hint">{isFreePlan ? 'تظهر تلقائياً في الباقة المجانية.' : 'مخفية افتراضياً في الباقة المدفوعة.'}</div>
            </div>
            {isFreePlan ? (
              <span className="lm-opt-tag">مفعّلة</span>
            ) : (
              <div className="lm-seg">
                <button type="button" className={showWatermark ? 'active' : ''} onClick={() => setShowWatermark(true)}>ظاهرة</button>
                <button type="button" className={!showWatermark ? 'active' : ''} onClick={() => setShowWatermark(false)}>مخفية</button>
              </div>
            )}
          </div>
        </div>

        <div className="lm-modal-foot">
          <button type="button" className="lm-btn-ghost" onClick={onClose}>إلغاء</button>
          <button
            type="button"
            className="lm-btn-white"
            disabled={saving}
            onClick={() =>
              onSave({
                accentColor,
                inkColor: '#2B2B2B',
                showSpeakerName,
                characterSize,
                showWatermark: isFreePlan ? true : showWatermark,
                socialHandle: null,
              })
            }
          >
            {saving ? 'جاري الحفظ…' : 'حفظ والمتابعة'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------- 3. Full Desktop Light Motion / Tutorial / Clips Studio ----------
export const DesktopLightMotionStudio: React.FC<{
  media: PickedMediaInfo;
  action: DesktopDropAction;
  onExit: () => void;
}> = ({ media, action, onExit }) => {
  const [stage, setStage] = useState<'loading' | 'onboarding' | 'transcribing' | 'planning' | 'highlights' | 'review' | 'error'>('loading');
  const [statusNote, setStatusNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [identity, setIdentity] = useState<LightMotionIdentity>({
    accentColor: '#E8B53A',
    inkColor: '#2B2B2B',
    showSpeakerName: false,
    characterSize: 'normal',
    showWatermark: true,
    socialHandle: null,
  });
  const [isFreePlan, setIsFreePlan] = useState(true);
  const [showIdModal, setShowIdModal] = useState(false);
  const [savingId, setSavingId] = useState(false);

  const [ingested, setIngested] = useState<{
    voiceId: string;
    seconds: number;
    words: { w: string; s: number; e: number }[];
    localAudioRel: string;
    usedLocalStt: boolean;
  } | null>(null);
  const [contactSheetBase64, setContactSheetBase64] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<HighlightMoment[]>([]);
  const [cutOutputs, setCutOutputs] = useState<Record<number, string>>({});
  const [cuttingIdx, setCuttingIdx] = useState<number | null>(null);

  const [title, setTitle] = useState(media.fileName.replace(/\.[^.]+$/, '') || 'لايت موشن');
  const [suggestedSpeaker, setSuggestedSpeaker] = useState<string | null>(null);
  const [spec, setSpec] = useState<VideoSpec | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Quran verbatim lookup
  const [surahIn, setSurahIn] = useState('');
  const [ayahIn, setAyahIn] = useState('');
  const [ayahErr, setAyahErr] = useState('');

  // Local PC Render state
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderedFile, setRenderedFile] = useState<{ outRel: string; outAbs: string; renderSeconds: number } | null>(null);
  const [renderError, setRenderError] = useState('');

  useEffect(() => {
    const off = (window as any).heq.onLmProgress?.((p: { progress: number }) => {
      setRenderProgress(Math.round((p?.progress || 0) * 100));
    });
    return () => { if (typeof off === 'function') off(); };
  }, []);

  const buildScenario = async (
    voiceId: string,
    words: { w: string; s: number; e: number }[],
    duration: number,
    forceModern: boolean
  ) => {
    setStage('planning');
    setStatusNote('يبني المشاهد ويتحقق حرفياً من الآيات…');
    const planned = await (window as any).heq.lmPlan({ voiceId, words, duration });
    const nextSpec: VideoSpec =
      forceModern && planned.spec?.lightmotion
        ? {
            ...planned.spec,
            lightmotion: {
              ...planned.spec.lightmotion,
              world: 'modern_studio',
              characterStyle: 'modern',
            },
          }
        : planned.spec;
    setTitle(planned.title || title);
    setSuggestedSpeaker(planned.suggestedSpeakerName || null);
    setSpec(nextSpec);
    setSelectedIdx(0);
    setStage('review');
  };

  const runPipeline = async () => {
    setErrorMsg('');
    setStage('transcribing');
    try {
      if (action === 'tutorial' && media.hasVideo) {
        setStatusNote('يستخرج شبكة لقطات (Contact Sheet) من تسجيل الشاشة…');
        const prep = await (window as any).heq.lmTutorialPrepare(media.filePath).catch(() => null);
        if (prep?.sheet?.picture?.data) {
          setContactSheetBase64(`data:image/png;base64,${prep.sheet.picture.data}`);
        }
      }
      setStatusNote('يفرّغ الصوت بدقة الكلمة (السيرفر أو المحرك المحلي)…');
      const ing = await (window as any).heq.lmIngest({ filePath: media.filePath, language: 'ar' });
      setIngested(ing);

      if (action === 'clips') {
        setStage('planning');
        setStatusNote('يستخرج أقوى اللحظات وتوقيتها الدقيق…');
        const res = await (window as any).heq.lmHighlights({ words: ing.words, duration: ing.seconds });
        setHighlights(Array.isArray(res?.highlights) ? res.highlights : []);
        setStage('highlights');
        return;
      }

      await buildScenario(ing.voiceId, ing.words, ing.seconds, action === 'tutorial');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إكمال التحضير. حاول مرة أخرى.');
      setStage('error');
    }
  };

  useEffect(() => {
    let alive = true;
    void (window as any).heq
      .lmIdentityGet()
      .then((res: any) => {
        if (!alive) return;
        if (res?.identity) setIdentity(res.identity);
        setIsFreePlan(Boolean(res?.isFreePlan));
        if (!res?.configured) {
          setStage('onboarding');
          setShowIdModal(true);
        } else {
          void runPipeline();
        }
      })
      .catch(() => {
        if (alive) void runPipeline();
      });
    return () => { alive = false; };
  }, []);

  const handleSaveIdentity = async (next: LightMotionIdentity) => {
    setSavingId(true);
    try {
      const saved = await (window as any).heq.lmIdentitySave(next);
      setIdentity(saved.identity || next);
      setIsFreePlan(Boolean(saved.isFreePlan));
      setShowIdModal(false);
      if (stage === 'onboarding') {
        void runPipeline();
      } else if (spec) {
        setSpec({
          ...spec,
          watermark: Boolean(saved.isFreePlan || (saved.identity || next).showWatermark),
          lightmotion: spec.lightmotion ? { ...spec.lightmotion, identity: saved.identity || next } : undefined,
        });
      }
    } finally {
      setSavingId(false);
    }
  };

  const scenes = useMemo(
    () => (spec?.scenes || []).filter((s): s is LightMotionScene => s.kind === 'lightmotion'),
    [spec]
  );
  const activeScene = scenes[selectedIdx] || scenes[0];
  const uncertainScenes = useMemo(() => scenes.map((s, idx) => ({ s, idx })).filter((x) => x.s.uncertain), [scenes]);

  const updateScene = (idx: number, patch: Partial<LightMotionScene>) => {
    if (!spec) return;
    const nextScenes = scenes.map((s, i) => {
      if (i !== idx) return s;
      const merged = { ...s, ...patch };
      if (patch.ar !== undefined && patch.words === undefined) merged.words = undefined;
      return merged;
    });
    setSpec({ ...spec, scenes: nextScenes });
  };

  const toggleProp = (idx: number, propName: LightMotionPropName) => {
    const cur = scenes[idx]?.props || [];
    const exists = cur.some((p) => (typeof p === 'string' ? p : p.name) === propName);
    const nextProps = exists
      ? cur.filter((p) => (typeof p === 'string' ? p : p.name) !== propName)
      : [...cur.slice(0, 1), { name: propName, x: cur.length === 0 ? 215 : 865 }];
    updateScene(idx, { props: nextProps });
  };

  const mergeNext = (idx: number) => {
    if (!spec || idx >= scenes.length - 1) return;
    const a = scenes[idx];
    const b = scenes[idx + 1];
    const merged: LightMotionScene = {
      ...a,
      end: b.end,
      seconds: Number((b.end - a.start).toFixed(2)),
      ar: [a.ar, b.ar].filter(Boolean).join(' ').trim(),
      en: [a.en, b.en].filter(Boolean).join(' ').trim(),
      words: undefined,
      uncertain: Boolean(a.uncertain || b.uncertain),
    };
    setSpec({ ...spec, scenes: [...scenes.slice(0, idx), merged, ...scenes.slice(idx + 2)] });
  };

  const splitScene = (idx: number) => {
    if (!spec) return;
    const sc = scenes[idx];
    if (!sc || sc.seconds < 1.2) return;
    const mid = Number(((sc.start + sc.end) / 2).toFixed(2));
    const ws = (sc.ar || '').split(/\s+/).filter(Boolean);
    const half = Math.max(1, Math.ceil(ws.length / 2));
    const s1: LightMotionScene = { ...sc, end: mid, seconds: Number((mid - sc.start).toFixed(2)), ar: ws.slice(0, half).join(' '), words: undefined };
    const s2: LightMotionScene = { ...sc, start: mid, seconds: Number((sc.end - mid).toFixed(2)), ar: ws.slice(half).join(' ') || s1.ar, en: '', words: undefined };
    setSpec({ ...spec, scenes: [...scenes.slice(0, idx), s1, s2, ...scenes.slice(idx + 1)] });
  };

  const handleLookupAyah = async () => {
    setAyahErr('');
    try {
      const res = await (window as any).heq.lmAyah(Number(surahIn), Number(ayahIn));
      updateScene(selectedIdx, {
        ar: res.text,
        en: res.en || activeScene.en,
        badge: `${res.surahName} : ${res.ayah}`,
        isQuran: true,
        uncertain: false,
        uncertainReason: null,
      });
    } catch {
      setAyahErr('تعذر العثور على الآية. تأكد من رقم السورة والآية.');
    }
  };

  const handleLocalRender = async () => {
    if (!spec) return;
    setRenderError('');
    setRenderedFile(null);
    setRenderProgress(0);
    setRendering(true);
    try {
      const res = await (window as any).heq.lmRenderLocal({
        spec,
        localAudioRel: ingested?.localAudioRel || '',
        title,
      });
      setRenderedFile(res);
    } catch (err: any) {
      setRenderError(err?.message || 'فشل التصيير المحلي.');
    } finally {
      setRendering(false);
    }
  };

  // Highlights view
  if (stage === 'highlights') {
    return (
      <div className="lm-studio-page" dir="rtl">
        <div className="lm-studio-topbar">
          <button type="button" className="lm-btn-ghost" onClick={onExit}>العودة للشاشة الأولى</button>
          <span className="lm-eyebrow">أفضل اللحظات المستخرجة من {media.fileName}</span>
        </div>
        <div className="lm-highlights-list">
          {highlights.map((h, idx) => (
            <div key={idx} className="lm-highlight-card">
              <div className="lm-highlight-head">
                <strong>{h.title}</strong>
                <span className="lm-opt-tag">{fmtTime(h.start)} – {fmtTime(h.end)}</span>
              </div>
              <p className="lm-highlight-excerpt">{h.excerpt}</p>
              {h.reason && <div className="lm-field-hint">{h.reason}</div>}
              <div className="lm-highlight-actions">
                <button
                  type="button"
                  className="lm-btn-ghost"
                  disabled={cuttingIdx === idx}
                  onClick={async () => {
                    setCuttingIdx(idx);
                    try {
                      const res = await (window as any).heq.lmCutClip({ filePath: media.filePath, start: h.start, end: h.end, title: h.title });
                      setCutOutputs((prev) => ({ ...prev, [idx]: res.outRel }));
                    } finally {
                      setCuttingIdx(null);
                    }
                  }}
                >
                  {cuttingIdx === idx ? 'جاري القص محلياً…' : 'قص وحفظ MP4 على جهازي'}
                </button>
                <button
                  type="button"
                  className="lm-btn-white"
                  onClick={() => {
                    if (!ingested) return;
                    const sliced = ingested.words
                      .filter((w) => w.s >= h.start - 0.3 && w.e <= h.end + 0.5)
                      .map((w) => ({ w: w.w, s: Math.max(0, Number((w.s - h.start).toFixed(2))), e: Math.max(0.1, Number((w.e - h.start).toFixed(2))) }));
                    void buildScenario(ingested.voiceId, sliced.length ? sliced : ingested.words, Math.max(2, h.end - h.start), false);
                  }}
                >
                  حوّل هذه اللحظة إلى لايت موشن
                </button>
              </div>
              {cutOutputs[idx] && (
                <div className="lm-badge-ok" style={{ marginTop: 8 }}>
                  <IconCheck /> تم حفظ المقطع: {cutOutputs[idx]}
                  <button type="button" className="lm-link-btn" onClick={() => (window as any).heq.reveal(cutOutputs[idx])}>
                    فتح المجلد
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // The studio: preview with the voice, library, scene inspector and timeline. Renders on this computer.
  if (stage === 'review' && spec && activeScene) {
    return (
      <>
        <Studio
          spec={spec}
          onChange={setSpec}
          title={title}
          onTitle={setTitle}
          audioSrc={ingested?.localAudioRel ? `heq-file://project/${ingested.localAudioRel}` : null}
          identity={identity}
          onOpenIdentity={() => setShowIdModal(true)}
          onExit={onExit}
          onRender={() => void handleLocalRender()}
          rendering={rendering}
          renderProgress={renderProgress}
          renderedPath={renderedFile?.outRel ?? null}
          renderError={renderError}
          onReveal={() => renderedFile && (window as any).heq.reveal(renderedFile.outRel)}
          lookupAyah={(s, a) => (window as any).heq.lmAyah(s, a)}
        />
        {showIdModal && (
          <DesktopIdentityModal initial={identity} isFreePlan={isFreePlan} saving={savingId} onSave={handleSaveIdentity} onClose={() => setShowIdModal(false)} />
        )}
      </>
    );
  }

  // Older review page (kept for reference while the studio settles; no longer reached).
  if (stage === 'review' && spec && activeScene && (false as boolean)) {
    const midTime = (activeScene.start + activeScene.end) / 2;
    const lm = spec.lightmotion;
    return (
      <div className="lm-studio-page" dir="rtl">
        <div className="lm-studio-topbar">
          <div className="lm-topbar-left">
            <button type="button" className="lm-btn-ghost" onClick={onExit}>رجوع</button>
            <input className="lm-title-input" value={title} onChange={(e) => setTitle(e.target.value)} />
            <span className="lm-field-hint">
              {scenes.length} مشاهد · {ingested?.usedLocalStt ? 'تفريغ محلي' : 'تفريغ سحابي'}
            </span>
          </div>
          <div className="lm-topbar-right">
            <button type="button" className="lm-btn-ghost" onClick={() => setShowIdModal(true)}>الهوية البصرية</button>
            <button type="button" className="lm-btn-white" disabled={rendering} onClick={() => void handleLocalRender()}>
              {rendering ? `جاري التصيير المحلي (${renderProgress}%)…` : 'تصدير محلي على جهازي (MP4)'}
            </button>
          </div>
        </div>

        {renderedFile && (
          <div className="lm-done-banner">
            <div>
              <strong>تم تصدير الفيديو محلياً بجودة 1080×1920 خلال {renderedFile.renderSeconds} ثانية!</strong>
              <div className="lm-field-hint">{renderedFile.outRel}</div>
            </div>
            <button type="button" className="lm-btn-white" onClick={() => (window as any).heq.reveal(renderedFile.outRel)}>
              فتح ملف الفيديو في المجلد
            </button>
          </div>
        )}
        {renderError && <div className="lm-error-box">{renderError}</div>}

        {uncertainScenes.length > 0 && (
          <div className="lm-warn-banner">
            <strong>تنبيه مراجعة: يوجد {uncertainScenes.length} مشهد يحتاج تحققك قبل التصدير</strong>
            <div className="lm-warn-chips">
              {uncertainScenes.map(({ s, idx }) => (
                <button key={idx} type="button" className="lm-warn-chip" onClick={() => setSelectedIdx(idx)}>
                  مشهد {idx + 1} ({fmtTime(s.start)} – {fmtTime(s.end)})
                </button>
              ))}
            </div>
          </div>
        )}

        {contactSheetBase64 && (
          <details className="lm-sheet-box">
            <summary>عرض شبكة لقطات تسجيل الشاشة (Contact Sheet)</summary>
            <img src={contactSheetBase64} alt="Contact sheet" />
          </details>
        )}

        <div className="lm-speaker-bar">
          <span>اسم المتحدث لهذا الفيديو فقط (اختياري):</span>
          <input
            value={lm?.speakerName || ''}
            placeholder={suggestedSpeaker ? `مقترح: ${suggestedSpeaker}` : 'مثال: الشيخ ...'}
            onChange={(e) =>
              setSpec({
                ...spec,
                lightmotion: { ...(lm || { identity }), speakerName: e.target.value },
              })
            }
          />
        </div>

        <div className="lm-review-grid">
          {/* Scene timeline list */}
          <aside className="lm-scene-list">
            {scenes.map((sc, idx) => (
              <button
                key={idx}
                type="button"
                className={`lm-scene-item ${idx === selectedIdx ? 'active' : ''} ${sc.uncertain ? 'uncertain' : ''}`}
                onClick={() => setSelectedIdx(idx)}
              >
                <div className="lm-scene-meta">
                  <strong>مشهد {idx + 1}</strong>
                  <span>{fmtTime(sc.start)} – {fmtTime(sc.end)}</span>
                </div>
                <div className="lm-scene-snippet">{sc.ar || '(بدون نص)'}</div>
              </button>
            ))}
          </aside>

          {/* Active scene editor */}
          <section className="lm-editor-panel">
            <div className="lm-editor-head">
              <strong>تعديل المشهد {selectedIdx + 1} ({activeScene.seconds.toFixed(1)}ث)</strong>
              <div className="lm-editor-btns">
                <button type="button" className="lm-btn-ghost" disabled={activeScene.seconds < 1.2} onClick={() => splitScene(selectedIdx)}>تقسيم</button>
                <button type="button" className="lm-btn-ghost" disabled={selectedIdx >= scenes.length - 1} onClick={() => mergeNext(selectedIdx)}>دمج مع التالي</button>
                {activeScene.uncertain && (
                  <button type="button" className="lm-btn-ghost" onClick={() => updateScene(selectedIdx, { uncertain: false, uncertainReason: null })}>
                    تأكيد المراجعة
                  </button>
                )}
              </div>
            </div>

            <label className="lm-field">
              <span>النص العربي على البطاقة</span>
              <textarea rows={2} value={activeScene.ar} onChange={(e) => updateScene(selectedIdx, { ar: e.target.value })} />
            </label>

            <label className="lm-field">
              <span>الترجمة الإنجليزية (اختياري)</span>
              <input dir="ltr" value={activeScene.en || ''} onChange={(e) => updateScene(selectedIdx, { en: e.target.value })} />
            </label>

            <div className="lm-two-col">
              <label className="lm-field">
                <span>كلمات مميّزة (افصل بفاصلة)</span>
                <input
                  value={(activeScene.highlight || []).join(', ')}
                  onChange={(e) => updateScene(selectedIdx, { highlight: e.target.value.split(/[،,]/).map((x) => x.trim()).filter(Boolean) })}
                />
              </label>
              <label className="lm-field">
                <span>شارة المصدر أعلى المشهد</span>
                <input value={activeScene.badge || ''} onChange={(e) => updateScene(selectedIdx, { badge: e.target.value || null })} />
              </label>
            </div>

            <div className="lm-ayah-row">
              <span>جلب آية قرآنية حرفياً:</span>
              <input type="number" placeholder="السورة" value={surahIn} onChange={(e) => setSurahIn(e.target.value)} />
              <input type="number" placeholder="الآية" value={ayahIn} onChange={(e) => setAyahIn(e.target.value)} />
              <button type="button" className="lm-btn-ghost" onClick={() => void handleLookupAyah()}>جلب وتأكيد</button>
              {ayahErr && <span className="lm-err-inline">{ayahErr}</span>}
            </div>

            <div className="lm-two-col">
              <label className="lm-field">
                <span>وقت المشهد</span>
                <select value={activeScene.timeOfDay} onChange={(e) => updateScene(selectedIdx, { timeOfDay: e.target.value as LightMotionTimeOfDay })}>
                  {TIME_OPTIONS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
              <label className="lm-field">
                <span>حركة الشخصية</span>
                <select value={activeScene.action} onChange={(e) => updateScene(selectedIdx, { action: e.target.value as LightMotionAction })}>
                  {ACTION_OPTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </label>
            </div>

            <div>
              <div className="lm-field-label">الرموز (حتى رمزين)</div>
              <div className="lm-props-wrap">
                {PROP_OPTIONS.map((p) => {
                  const active = (activeScene.props || []).some((x) => (typeof x === 'string' ? x : x.name) === p.id);
                  return (
                    <button key={p.id} type="button" className={`lm-prop-chip ${active ? 'active' : ''}`} onClick={() => toggleProp(selectedIdx, p.id)}>
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Mid-scene static preview + Dynamic World Controls */}
          <aside className="lm-preview-col">
            <div className="lm-world-controls">
              <select
                value={lm?.world || 'islamic_courtyard'}
                onChange={(e) => setSpec({ ...spec, lightmotion: { ...(lm || { identity }), world: e.target.value as LightMotionWorld } })}
              >
                <option value="islamic_courtyard">عالم: فناء وقباب إسلامية</option>
                <option value="modern_studio">عالم: ستوديو عصري</option>
                <option value="nature_horizon">عالم: طبيعة وأفق وجبال</option>
                <option value="city_dusk">عالم: مدينة حديثة</option>
                <option value="editorial_abstract">عالم: تجريدي هندسي</option>
              </select>
              <div className="lm-two-col">
                <select
                  value={lm?.visualStyle || 'illustrated'}
                  onChange={(e) => setSpec({ ...spec, lightmotion: { ...(lm || { identity }), visualStyle: e.target.value as LightMotionVisualStyle } })}
                >
                  <option value="illustrated">مرسوم باستيل</option>
                  <option value="editorial_dark">داكن سينمائي</option>
                  <option value="warm_paper">ورق دافئ</option>
                </select>
                <select
                  value={lm?.characterStyle || 'thobe'}
                  onChange={(e) => setSpec({ ...spec, lightmotion: { ...(lm || { identity }), characterStyle: e.target.value as LightMotionCharacterStyle } })}
                >
                  <option value="thobe">شخصية: ثوب</option>
                  <option value="modern">شخصية: عصري</option>
                </select>
              </div>
            </div>
            <div className="lm-preview-frame" dir="ltr">
              <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: 'scale(0.25)', transformOrigin: 'top left' }}>
                <LightMotionFrame
                  scenes={scenes}
                  t={midTime}
                  identity={lm?.identity || identity}
                  speakerName={lm?.speakerName}
                  showWatermark={Boolean(spec.watermark || (lm?.identity || identity).showWatermark)}
                  world={lm?.world || 'islamic_courtyard'}
                  visualStyle={lm?.visualStyle || 'illustrated'}
                  characterStyle={lm?.characterStyle || 'thobe'}
                  revealAllWords
                />
              </div>
            </div>
          </aside>
        </div>

        {showIdModal && (
          <DesktopIdentityModal
            initial={identity}
            isFreePlan={isFreePlan}
            saving={savingId}
            onSave={handleSaveIdentity}
            onClose={() => setShowIdModal(false)}
          />
        )}
      </div>
    );
  }

  // Loading / Error / Onboarding
  return (
    <div className="lm-center-stage" dir="rtl">
      <div className="lm-status-card">
        {stage === 'error' ? (
          <>
            <h3>حدث خطأ أثناء التحضير</h3>
            <p className="lm-field-hint">{errorMsg}</p>
            <div className="lm-modal-foot" style={{ justifyContent: 'center' }}>
              <button type="button" className="lm-btn-ghost" onClick={onExit}>العودة</button>
              <button type="button" className="lm-btn-white" onClick={() => void runPipeline()}>إعادة المحاولة</button>
            </div>
          </>
        ) : (
          <>
            <div className="lm-spinner" />
            <h3>{statusNote || 'جاري تجهيز الاستوديو…'}</h3>
            <p className="lm-field-hint">ستفتح شاشة المراجعة والتعديل تلقائياً قبل أي تصيير.</p>
          </>
        )}
      </div>
      {showIdModal && (
        <DesktopIdentityModal
          initial={identity}
          isFreePlan={isFreePlan}
          saving={savingId}
          onSave={handleSaveIdentity}
          onClose={() => {
            setShowIdModal(false);
            if (stage === 'onboarding') onExit();
          }}
        />
      )}
    </div>
  );
};
