// Hajeen's personas: each is one of Gemini Live's 30 voices with its own character. The free plan gets the four
// marked free (the server enforces it when it issues the session token); paid plans get all of them.
// Each persona's drawing comes from the personas engine (to be added); its sample is public/voices/<id>.m4a.

export type Persona = { id: string; nameAr: string; traitAr: string; gender: 'm' | 'f'; free?: boolean };

export const PERSONAS: Persona[] = [
  { id: 'Charon', nameAr: 'شارون', traitAr: 'هادئ وواضح، صوت هجين الأساسي', gender: 'm', free: true },
  { id: 'Kore', nameAr: 'كوري', traitAr: 'حازمة وواثقة', gender: 'f', free: true },
  { id: 'Puck', nameAr: 'بَك', traitAr: 'مرح ونشيط', gender: 'm', free: true },
  { id: 'Aoede', nameAr: 'إيدي', traitAr: 'منسابة وخفيفة', gender: 'f', free: true },
  { id: 'Zephyr', nameAr: 'زفير', traitAr: 'مشرقة', gender: 'f' },
  { id: 'Fenrir', nameAr: 'فنرير', traitAr: 'متحمس', gender: 'm' },
  { id: 'Leda', nameAr: 'ليدا', traitAr: 'شابة حيوية', gender: 'f' },
  { id: 'Orus', nameAr: 'أوروس', traitAr: 'رزين', gender: 'm' },
  { id: 'Callirrhoe', nameAr: 'كاليروي', traitAr: 'مرتاحة', gender: 'f' },
  { id: 'Autonoe', nameAr: 'أوتونوي', traitAr: 'مضيئة', gender: 'f' },
  { id: 'Enceladus', nameAr: 'إنسيلادوس', traitAr: 'هامس ودافئ', gender: 'm' },
  { id: 'Iapetus', nameAr: 'يابيتوس', traitAr: 'واضح', gender: 'm' },
  { id: 'Umbriel', nameAr: 'أمبريل', traitAr: 'هادئ ولطيف', gender: 'm' },
  { id: 'Algieba', nameAr: 'الجبهة', traitAr: 'ناعم', gender: 'm' },
  { id: 'Despina', nameAr: 'ديسبينا', traitAr: 'ناعمة', gender: 'f' },
  { id: 'Erinome', nameAr: 'إرينومي', traitAr: 'واضحة', gender: 'f' },
  { id: 'Algenib', nameAr: 'الجناح', traitAr: 'أجش وعميق', gender: 'm' },
  { id: 'Rasalgethi', nameAr: 'رأس الجاثي', traitAr: 'معلوماتي', gender: 'm' },
  { id: 'Laomedeia', nameAr: 'لاوميديا', traitAr: 'مبهجة', gender: 'f' },
  { id: 'Achernar', nameAr: 'آخر النهر', traitAr: 'ناعمة وهادئة', gender: 'f' },
  { id: 'Alnilam', nameAr: 'النظام', traitAr: 'حازم', gender: 'm' },
  { id: 'Schedar', nameAr: 'الصدر', traitAr: 'متزن', gender: 'm' },
  { id: 'Gacrux', nameAr: 'غاكروكس', traitAr: 'ناضجة', gender: 'f' },
  { id: 'Pulcherrima', nameAr: 'بولكريما', traitAr: 'واثقة', gender: 'f' },
  { id: 'Achird', nameAr: 'أشيرد', traitAr: 'ودود', gender: 'm' },
  { id: 'Zubenelgenubi', nameAr: 'الزبانا', traitAr: 'عفوي', gender: 'm' },
  { id: 'Vindemiatrix', nameAr: 'فينديمياتريكس', traitAr: 'لطيفة', gender: 'f' },
  { id: 'Sadachbia', nameAr: 'سعد الأخبية', traitAr: 'حيوي', gender: 'm' },
  { id: 'Sadaltager', nameAr: 'سعد التاجر', traitAr: 'متمكن', gender: 'm' },
  { id: 'Sulafat', nameAr: 'السلحفاة', traitAr: 'دافئة', gender: 'f' },
];

export const personaById = (id: string | null | undefined) => PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];

const KEY = 'heq.live.voice';
export const savedVoice = () => {
  try {
    return personaById(localStorage.getItem(KEY)).id;
  } catch {
    return 'Charon';
  }
};
export const saveVoice = (id: string) => {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Not saved; the default voice is used next time.
  }
};
