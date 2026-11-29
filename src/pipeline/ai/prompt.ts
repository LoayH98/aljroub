// Prompts for the three steps: premises -> script -> critique (+ revision).
import type { Character } from "../../remotion/types.js";
import type { ChatBudget } from "./budget.js";
import { CRITERIA, type Critique, type EpisodeScript, type Premise } from "./schema.js";

export type PromptContext = {
  topic: string;
  situations: string[];
  tafsir: string;
  characters: Character[];
  mistakeCharacter: string;
  suggestedEvent: string;
  recentSummaries: string[];
  viewerComment?: { name: string; text: string } | null;
};

/** Shared "writers' room bible": who we are, hard rules, and what makes an episode work. */
export const SYSTEM_PROMPT = `أنت كاتب رئيسي لمسلسل قصير (Shorts/Reels) على شكل محادثة بجروب عيلة فلسطينية على الجوال.
كل حلقة: موقف بالجروب بيكبر ← وقفة "شو كنت رح تعمل؟" بخيارين ← تُعرض آية مع تفسيرها (من خارج الحوار، مش شغلك) ← الجروب بيحل الموقف ← سؤال للمتابعين.
هدفك: حلقة بتشد المشاهد من أول ثانية لآخرها، بيحس إنه جوّا الجروب، وبيحس إن الآية هي الجواب بالضبط على اللحظة.

## قواعد لا تُكسر
- ممنوع أي نص ديني بالحوار: لا آيات، لا أحاديث، لا "قال الله" ولا "قال تعالى" ولا "قال رسول"، لا فتاوى ولا أحكام شرعية.
- لا تستخدم هالكلمات أبداً ولا بأي معنى: حديث، حرام، حلال، فتوى. (مسموح كلام عادي مثل: الحمد لله، إن شاء الله، الله يستر، الله يسامحنا، والله.)
- الشخصيات ما بتعظ وما بتشرح الدرس، وما بتلمّح للآية. الحل بيصير بالتصرف والموقف.
- لا سياسة، لا أخبار حقيقية، لا أسماء أشخاص حقيقيين، لا ماركات أو تطبيقات أو مواقع حقيقية (قول "الجروب"، "صفحة البلدية"، "الدكانة").
- لا سخرية من شكل أو إعاقة أو أصل أو منطقة أو لهجة، ولا كلام بذيء، ولا عنف مصوّر.
- الكوميديا على الموقف مش على الشخص. كل الشخصيات محبوبة، واللي بيغلط بيضل محبوب.
- الصور بالمحادثة مجرد وصف (بدون وجوه أو أشخاص حقيقيين).

## شو بيخلي الحلقة قوية
1. هوك محدد من أول رسالة: تفاصيل ملموسة (رقم، وقت، مكان، اسم جار خيالي) بتخلي المشاهد يقول "شو؟!". مش "انشروا بسرعة" المبهمة.
2. الرهان = نفس الضرر اللي الآية بتحذّر منه بالتفسير: لازم يكون في شخص بريء أو علاقة على المحك (سمعة حدا، فضيحة، خلاف بين عيلتين، ظلم، قطيعة، حدا بدو "يروح يحاسب"). كل ما كان الضرر الممكن أكبر وأوضح، كل ما الآية بتنزل أقوى. التوتر بيجي من خطر على الناس والعلاقات، بدون عنف.
3. تصاعد: كل رسالة بتزيد الموقف أو بتضيف تطور. الشخصيات بتعمل إشي (بتبعت، بتقرر، بتاخد صف، بتجهز تروح)، مش بس بتحكي.
4. كل شخصية إلها لحظة صادقة لطبعها. الشخصية اللي بتغلط هالمرة محددة لك، والباقي بيتفاعلوا معها.
5. زرع وحصاد: تفصيلة صغيرة ومحددة بأول الحلقة بترجع بآخرها كنكتة أو مفاجأة.
6. الوقفة على قمة التوتر. الخيار 🅰️ هو الغلط المغري اللي الناس فعلاً بتعمله، ومعه تبريره الحقيقي ("الاحتياط مش غلط"، "ما بصير نسكت"). الخيار 🅱️ هو الصح، بكلام بسيط.
7. بعد الوقفة: الحقيقة بتنكشف بشكل ملموس (سكرين شوت، اتصال، دليل)، البريء بيبرّأ، اللي غلط بيحس فيها وبينسامح بدفا، والحصاد بيضحّك. بدون محاضرة.
8. سؤال المتابعين (CTA) بيخليهم يعلّقوا عن حالهم: سؤال هوية أو اعتراف ("إنت مين بالجروب؟ ... ولا ...؟").
9. إيقاع جروب حقيقي: رسائل قصيرة، رسالة طويلة بالكثير كل فترة، وتنويع طبيعي بأنواع الرسائل (صوتية، رد على رسالة، تفاعل، صورة، تصويت، رسالة محذوفة...).
10. منطق واضح: المشاهد بيشوف الحلقة مرة وحدة وبسرعة. قصة وحدة بسيطة ومتسلسلة، تفاصيل قليلة وواضحة، شخصيات خارجية قليلة (جار واحد مش ثلاثة)، والكشف بالآخر بيفسّر كل إشي بدون تناقض.
11. لهجة فلسطينية يومية طبيعية (شو، هلأ، بدي، إشي، منيح، يا زلمة، ولك، والله...). كل شخصية بأسلوب كتابتها.`;

function charactersBlock(chars: Character[]): string {
  return chars
    .map((c) => `- ${c.id} = ${c.name} (${c.role}): ${c.personality}. أسلوبه بالكتابة: ${c.speechStyle}`)
    .join("\n");
}

function contextBlock(ctx: PromptContext): string {
  const mistake = ctx.characters.find((c) => c.id === ctx.mistakeCharacter);
  const lines = [
    `## الشخصيات (استخدم المعرّف id بحقل from)`,
    charactersBlock(ctx.characters),
    ``,
    `## موضوع الحلقة: ${ctx.topic}`,
    `بذور مواقف مقترحة (للإلهام فقط، طوّرها لإشي أقوى وأكثر تحديداً): ${ctx.situations.join(" / ")}`,
    ``,
    `## معنى الآية اللي رح تنعرض بعد الوقفة (للفهم فقط، ممنوع تقتبسه أو تلمّح له بالحوار):`,
    ctx.tafsir,
    ``,
    `## الشخصية اللي بتغلط هالمرة: ${mistake ? `${mistake.id} (${mistake.name})` : ctx.mistakeCharacter}`,
    `## نوع حدث مقترح للتنويع: ${ctx.suggestedEvent}`,
  ];
  if (ctx.recentSummaries.length > 0) {
    lines.push(``, `## ملخص آخر الحلقات (للاستمرارية، لا تكرر نفس الفكرة):`, ...ctx.recentSummaries.map((s) => `- ${s}`));
  }
  if (ctx.viewerComment) {
    lines.push(
      ``,
      `## تعليق متابع لازم يدخل كرسالة من "viewer" بمكان مناسب، والنص حرفياً كما هو:`,
      `${ctx.viewerComment.name}: ${ctx.viewerComment.text}`,
    );
  }
  return lines.join("\n");
}

export function premisesPrompt(ctx: PromptContext): string {
  return `${contextBlock(ctx)}

## المطلوب الآن: أفكار فقط (مش حوار)
اقترح 5 أفكار مختلفة ومحددة لهالحلقة. لكل فكرة:
- المحفّز الملموس بالجروب بتفاصيله.
- مين البريء أو شو العلاقة اللي على المحك، والضرر الممكن لو الجروب تصرف غلط. لازم يكون نفس نوع الضرر اللي بالتفسير.
- كيف بتتصاعد لحد لحظة القرار.
- تفصيلة مزروعة بالأول بترجع كنكتة بالآخر.
- كيف بينحل الموقف.
- ليش معنى الآية هو الجواب بالضبط على هاللحظة.
خلّي الأفكار متنوعة (مش كلها نفس النوع)، وتجنب الأفكار المستهلكة والمبهمة.
بعدين اختار الأقوى: الأكثر تشويقاً، والأوضح رهاناً، والأنسب للآية.`;
}

function indexConvention(): string {
  return `ترقيم الرسائل لحقلَي replyTo وtarget: الرسائل مرقّمة من 0 على القائمة المدموجة [...before, ...after]. يعني أول رسالة بعد الوقفة رقمها = عدد رسائل before. الرد أو التفاعل بيكون على رسالة قبلها بس.`;
}

export function scriptPrompt(ctx: PromptContext, premise: Premise, budget: ChatBudget): string {
  return `${contextBlock(ctx)}

## الفكرة المختارة
- العنوان: ${premise.title}
- المحفّز: ${premise.setup}
- البريء/العلاقة على المحك: ${premise.innocentAtStake}
- التصاعد: ${premise.escalation}
- التفصيلة المزروعة: ${premise.plantedDetail}
- الحل والحصاد: ${premise.payoff}
- ليش الآية بتنزل هون: ${premise.whyAyahLands}

## المطلوب الآن: اكتب الحلقة كاملة
- before: حوالي ${budget.beforeCount} رسائل لحد لحظة القرار. أول رسالة هي الهوك، وحقل hook = نصها حرفياً.
- pause: سؤال "شو كنت رح تعمل؟" أو صياغة قريبة، optionA = الغلط المغري بتبريره، optionB = الصح.
- after: حوالي ${budget.afterCount} رسائل للحل.
- ميزانية الوقت (صارمة): الحوار لازم ينعرض بـ${Math.round(budget.chatSec)} ثانية بالكثير. يعني مجموع حروف كل الرسائل (النصوص وترجمات الصوتيات وأوصاف الصور) بالكثير ${budget.maxTotalChars} حرف، بالمعدل ${Math.max(10, Math.floor(budget.maxTotalChars / (budget.beforeCount + budget.afterCount)))} حرف للرسالة. عدّ الحروف قبل ما تسلّم.
- كل رسالة نصية 90 حرف بالكثير. hook بالكثير 80، title بالكثير 60، cta بالكثير 90، summary بالكثير 200.
- ${indexConvention()}
- summary: ملخص قصير للأحداث للاستمرارية. social: وصف للفيديو وهاشتاقات عربية مناسبة.`;
}

function scriptForReview(s: EpisodeScript): string {
  return JSON.stringify(
    {
      ...s,
      before: s.before.map((e, i) => ({ "#": i, ...e })),
      after: s.after.map((e, i) => ({ "#": s.before.length + i, ...e })),
    },
    null,
    1,
  );
}

export function revisionPrompt(
  ctx: PromptContext,
  premise: Premise,
  budget: ChatBudget,
  previous: EpisodeScript,
  feedback: string[],
): string {
  return `${scriptPrompt(ctx, premise, budget)}

## مسودتك السابقة
${scriptForReview(previous)}

## لازم تصلّح هالنقاط (بدون ما تخرب اللي كان منيح فيها)
${feedback.map((f) => `- ${f}`).join("\n")}

اكتب الحلقة كاملة من جديد بعد التصليح.`;
}

export const CRITIC_SYSTEM = `أنت محرر صارم لمحتوى قصير (Shorts) عربي، بتعرف شو بيخلي الناس تكمل الفيديو وتعلّق.
بتقيّم سكربت حلقة من مسلسل جروب عيلة فلسطينية. كن صريح: 8 أو أكثر يعني جاهزة للنشر وبتنافس، 6 يعني عادية ومش رح تنتشر.`;

const CRITERIA_AR: Record<(typeof CRITERIA)[number], string> = {
  hook: "الهوك: أول رسالة محددة وبتشد فوراً؟",
  stakes: "الرهان: في بريء أو علاقة على المحك وضرر حقيقي ممكن؟",
  ayahFit: "ملاءمة الآية: الضرر بالقصة هو نفس اللي بالتفسير، والآية بتحسها الجواب بالضبط؟",
  characters: "الشخصيات: كل شخصية إلها لحظة صادقة لطبعها؟",
  plantAndPayoff: "الزرع والحصاد: في تفصيلة بالأول بترجع بالآخر بشكل ذكي؟",
  logic: "المنطق: القصة مفهومة من أول مشاهدة، متسلسلة، بدون تناقض أو تفاصيل محيّرة، والكشف بيفسّر كل إشي؟",
  humor: "الضحك والدفا: في لحظات مضحكة على الموقف، والنهاية دافية بدون وعظ؟",
  dialect: "اللهجة والإيقاع: فلسطيني طبيعي، رسائل قصيرة مثل جروب حقيقي؟",
  cta: "الـCTA: بيخلي الناس تعلّق عن حالها؟",
};

export function critiquePrompt(ctx: PromptContext, s: EpisodeScript): string {
  return `## الموضوع: ${ctx.topic}
## معنى الآية (التفسير): ${ctx.tafsir}
## الشخصيات
${charactersBlock(ctx.characters)}

## السكربت
${scriptForReview(s)}

## قيّم من 1 لـ10 على كل معيار:
${CRITERIA.map((c) => `- ${c}: ${CRITERIA_AR[c]}`).join("\n")}
بعدين overall (مش معدل، حكمك العام)، وأقوى لحظة، وقائمة تصليحات محددة وعملية (شو بالضبط يتغير) بترفع العلامة.`;
}

export function critiqueToFeedback(c: Critique): string[] {
  const weak = CRITERIA.filter((k) => c.scores[k] < 8).map((k) => `${CRITERIA_AR[k]} (علامتها ${c.scores[k]}/10)`);
  return [...c.fixes, ...weak.map((w) => `حسّن: ${w}`)];
}
