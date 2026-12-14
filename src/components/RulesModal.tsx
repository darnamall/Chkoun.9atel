import { X } from 'lucide-react';

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#131A26] p-6 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <h2 id="rules-title" className="font-display text-xl font-bold text-[#F3EFE6]">
            قوانين لعبة قضية القصر
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-slate-300">
          <div>
            <h3 className="font-display font-bold text-amber-300 text-base mb-1">
              1. الظرف السري وتوزيع الأوراق
            </h3>
            <p>
              يُسحب في البداية 3 أوراق سرية داخل ملف الجريمة: <strong>1 قاتل</strong> +{' '}
              <strong>1 أداة جريمة</strong> + <strong>1 مكان</strong>. وتُوزع بقية الأوراق (أوراق
              البراءة) بالتساوي على اللاعبين بحيث يمتلك كل لاعب دائماً{' '}
              <strong>4 أوراق: شخصية واحدة، أداة واحدة، ومكانين</strong>.
            </p>
          </div>

          <div>
            <h3 className="font-display font-bold text-amber-300 text-base mb-1">
              2. طرح الاتهام والاعتراض الفوري
            </h3>
            <p>
              في دورك، تطرح فرضية: «أتهم فلان بـ أداة كذا في مكان كذا». يفتح بعدها زر{' '}
              <strong>«اعترض!»</strong> لبقية اللاعبين. <strong>أول لاعب يضغط الزر</strong>{' '}
              (ويمتلك إحدى الأوراق الثلاث) يختار ورقة براءة واحدة يريها <strong>لك وحدك سراً</strong>{' '}
              لتشطبها من احتمالاتك، بينما يعرف البقية فقط أنه اعترض.
            </p>
          </div>

          <div>
            <h3 className="font-display font-bold text-amber-300 text-base mb-1">
              3. إذا لم يعترض أحد
            </h3>
            <p>
              إذا لم يملك أي لاعب من البقية أياً من الأوراق الثلاث المذكورة، ينتهي الدور برسالة{' '}
              <strong>«لم يعترض أحد»</strong> — وهي إشارة قوية جداً أن هذه الأوراق إما في الظرف
              السري أو في يدك!
            </p>
          </div>

          <div>
            <h3 className="font-display font-bold text-amber-300 text-base mb-1">
              4. الاتهام النهائي الحاسم
            </h3>
            <p>
              في دورك، يمكنك الضغط على زر <strong>«إعلان الحل النهائي»</strong> متى تأكدت من
              استنتاجاتك. إن أصبت الثلاثة معاً تفوز فوراً وتنتهي الجولة؛ وإن أخطأت{' '}
              <strong>تُستبعد من الفوز وتُكشف أوراقك الأربع أمام الجميع</strong> بينما يكمل بقية
              المحققين اللعب!
            </p>
          </div>

          <div>
            <h3 className="font-display font-bold text-amber-300 text-base mb-1">
              5. الخصوصية أثناء الجلسة
            </h3>
            <p>
              استخدم زر <strong>«إخفاء / إظهار»</strong> على أوراقك وعلى دفتر المحقق وعلى الدليل
              السري الجديد حتى لا يلمح أصدقاؤك شاشتك أثناء جلوسكم معاً.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-display font-bold text-sm hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            فهمت القواعد
          </button>
        </div>
      </div>
    </div>
  );
}
