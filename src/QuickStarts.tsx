// The welcome screen's starters. Each one is shown by the welcome showcase (src/welcome) with its own scene
// of Hajeen at work, and clicking it sends its prompt to Hajeen.

export type QuickStart = { kind: 'web' | 'video' | 'terminal' | 'code'; title: string; desc: string; prompt: string };

export const QUICK_STARTS: QuickStart[] = [
  { kind: 'web', title: 'موقع بمعاينة حية', desc: 'يصمّم الصفحة ويبنيها وتشوفها فوراً', prompt: 'ابنِ صفحة هبوط عصرية لمنتج تقني باللغة العربية مع معاينة حية.' },
  { kind: 'video', title: 'فيديو موشن', desc: 'سكريبت ومشاهد وتصدير على جهازك', prompt: 'أنشئ فيديو لايت موشن تعريفي مدته 30 ثانية بفكرة مبتكرة.' },
  { kind: 'terminal', title: 'طرفية واختبارات', desc: 'يشغّل الأوامر ويصلح الأخطاء', prompt: 'افحص بنية المشروع الحالي وشغّل فحص الأنواع والاختبارات عبر الطرفية.' },
  { kind: 'code', title: 'تطوير ميزة', desc: 'كود نظيف مع فروقات واضحة', prompt: 'حلّل الكود في هذا المشروع واقترح خطة تحسين معمارية ثم طبّقها خطوة بخطوة.' },
];
