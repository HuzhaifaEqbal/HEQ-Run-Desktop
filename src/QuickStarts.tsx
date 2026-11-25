// Welcome screen starters: each card shows Hajeen doing that kind of work in a small looping scene
// (a page being assembled, a video being cut, tests running, a diff landing), instead of a list of claims.

type Kind = 'web' | 'video' | 'terminal' | 'code';
export type QuickStart = { kind: Kind; title: string; desc: string; prompt: string };

export const QUICK_STARTS: QuickStart[] = [
  { kind: 'web', title: 'موقع بمعاينة حية', desc: 'يصمّم الصفحة ويبنيها وتشوفها فوراً', prompt: 'ابنِ صفحة هبوط عصرية لمنتج تقني باللغة العربية مع معاينة حية.' },
  { kind: 'video', title: 'فيديو موشن', desc: 'سكريبت ومشاهد وتصدير على جهازك', prompt: 'أنشئ فيديو لايت موشن تعريفي مدته 30 ثانية بفكرة مبتكرة.' },
  { kind: 'terminal', title: 'طرفية واختبارات', desc: 'يشغّل الأوامر ويصلح الأخطاء', prompt: 'افحص بنية المشروع الحالي وشغّل فحص الأنواع والاختبارات عبر الطرفية.' },
  { kind: 'code', title: 'تطوير ميزة', desc: 'كود نظيف مع فروقات واضحة', prompt: 'حلّل الكود في هذا المشروع واقترح خطة تحسين معمارية ثم طبّقها خطوة بخطوة.' },
];

// Hajeen's marker in the scenes: the same white orb with a wrench as in the browser.
const Marker = ({ className = '' }: { className?: string }) => (
  <span className={`qs-marker ${className}`}>
    <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
    </svg>
  </span>
);

function Scene({ kind }: { kind: Kind }) {
  if (kind === 'web')
    return (
      <div className="qs-scene qs-web" aria-hidden="true">
        <div className="qs-browser">
          <div className="qs-bar"><i /><i /><i /><span /></div>
          <div className="qs-page">
            <div className="qs-b qs-nav" />
            <div className="qs-b qs-hero" />
            <div className="qs-b qs-cta" />
            <div className="qs-row"><div className="qs-b qs-card c1" /><div className="qs-b qs-card c2" /><div className="qs-b qs-card c3" /></div>
          </div>
        </div>
        <Marker className="m-web" />
      </div>
    );
  if (kind === 'video')
    return (
      <div className="qs-scene qs-video" aria-hidden="true">
        <div className="qs-phone">
          <div className="qs-figure" />
          <div className="qs-word w1">مرحبا</div>
          <div className="qs-word w2">هجين</div>
        </div>
        <div className="qs-timeline">
          <div className="qs-clips"><span /><span /><span /><span /></div>
          <div className="qs-playhead" />
        </div>
        <Marker className="m-video" />
      </div>
    );
  if (kind === 'terminal')
    return (
      <div className="qs-scene qs-term" aria-hidden="true" dir="ltr">
        <div className="qs-line l1"><b>$</b> npm test</div>
        <div className="qs-line l2 dim">running 18 tests…</div>
        <div className="qs-line l3 bad">✕ 1 failed</div>
        <div className="qs-line l4"><b>$</b> fix + rerun</div>
        <div className="qs-line l5 ok">✓ 18 passed</div>
      </div>
    );
  return (
    <div className="qs-scene qs-code" aria-hidden="true" dir="ltr">
      <div className="qs-cl"><span className="k" /><span className="w60" /></div>
      <div className="qs-cl del"><span className="w70" /></div>
      <div className="qs-cl add"><span className="w55" /><span className="w20" /></div>
      <div className="qs-cl add a2"><span className="w40" /></div>
      <div className="qs-cl"><span className="k" /><span className="w30" /></div>
      <Marker className="m-code" />
    </div>
  );
}

export function QuickStartCards({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <div className="qs-grid">
      {QUICK_STARTS.map((card) => (
        <button key={card.kind} type="button" className="qs-card" onClick={() => onPick(card.prompt)}>
          <Scene kind={card.kind} />
          <span className="qs-text">
            <span className="qs-title">{card.title}</span>
            <span className="qs-desc">{card.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
