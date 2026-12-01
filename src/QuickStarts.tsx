// The welcome screen's starters. Each one is shown by the welcome showcase (src/welcome) with its own scene
// of Hajeen at work, and clicking it sends its prompt to Hajeen. The "drop" starter opens a video instead:
// dropped or chosen, it goes to Light Motion.

export type QuickStart = { kind: 'drop' | 'web' | 'video' | 'terminal' | 'code'; title: string; desc: string; prompt: string };

export const QUICK_STARTS: QuickStart[] = [
  { kind: 'drop', title: 'ارمي الفيديو هون', desc: 'وهجين بحوّلك ياه لايت موشن', prompt: '' },
  { kind: 'web', title: 'موقع بمعاينة حية', desc: 'يصمّم الصفحة ويبنيها وتشوفها فوراً', prompt: 'ابنِ صفحة هبوط عصرية لمنتج تقني باللغة العربية مع معاينة حية.' },
  { kind: 'video', title: 'فيديو موشن', desc: 'سكريبت ومشاهد وتصدير على جهازك', prompt: 'أنشئ فيديو لايت موشن تعريفي مدته 30 ثانية بفكرة مبتكرة.' },
  { kind: 'terminal', title: 'طرفية واختبارات', desc: 'يشغّل الأوامر ويصلح الأخطاء', prompt: 'افحص بنية المشروع الحالي وشغّل فحص الأنواع والاختبارات عبر الطرفية.' },
  { kind: 'code', title: 'تطوير ميزة', desc: 'كود نظيف مع فروقات واضحة', prompt: 'حلّل الكود في هذا المشروع واقترح خطة تحسين معمارية ثم طبّقها خطوة بخطوة.' },
];
