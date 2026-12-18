/**
 * Dialect system for game-arabizer.
 *
 * A dialect here is a designed register, not a label: each entry carries
 * the grammar/spelling profile injected into the translation prompt,
 * gaming-glossary overrides, few-shot example pairs, and the distinctive
 * marker words QA uses to detect missing or wrong-dialect output.
 *
 * Honest scope: these profiles capture widely-shared features of each
 * dialect for game dialogue. Every dialect has regional variation; a
 * native reviewer from the target audience is still the final judge.
 */

const SHOWCASE_EN =
  "Come on, hero! We need to hurry — the boss is waiting for us now, and I want that treasure!";

function dialect(def) {
  return Object.freeze({
    ...def,
    profile: Object.freeze(def.profile),
    glossary: Object.freeze(def.glossary ?? {}),
    examples: Object.freeze(def.examples.map((e) => Object.freeze(e))),
    markers: Object.freeze(def.markers ?? []),
  });
}

export const DIALECTS = Object.freeze({
  fusha: dialect({
    id: "fusha",
    nameEn: "Modern Standard Arabic (Fusha)",
    nameAr: "الفصحى",
    aliases: ["formal", "msa", "standard", "فصحى"],
    profile: {
      pronouns: "أنا، أنتَ/أنتِ، هو/هي، نحن، أنتم، هم — with correct gender/number agreement",
      negation: "لا + present, لم + jussive (past), لن + subjunctive (future), ليس for nominal sentences",
      future: "سـ / سوف + present tense",
      questions: "ماذا، لماذا، أين، متى، كيف، كم، هل",
      particles: "إنّ، لقد، قد، بل، لكن، لذلك، أيضًا، جدًا",
      spelling: "Standard MSA orthography; ة/ه and ي/ى distinguished; hamzas written correctly; no dialect words",
    },
    glossary: { "come on": "هيا", "hurry up": "أسرع", "good job": "أحسنت", now: "الآن" },
    examples: [
      { en: SHOWCASE_EN, ar: "هيا أيها البطل! علينا أن نسرع — الزعيم ينتظرنا الآن، وأريد ذلك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "لا أعرف أين المفتاح، لكننا سنجده." },
      { en: "Why are you late? The battle has already begun!", ar: "لماذا تأخرت؟ لقد بدأت المعركة بالفعل!" },
    ],
    markers: [],
  }),

  saudi: dialect({
    id: "saudi",
    nameEn: "Saudi",
    nameAr: "السعودية",
    aliases: ["dialect-sa", "sa", "سعودي", "سعودية"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، حنا، أنتم، هم",
      negation: "ما + verb (ما أقدر، ما راح); موب/مو for nominal negation (مو هنا)",
      future: "بـ + verb (بأروح، بنلعب) or راح + verb",
      questions: "وش، ليش، وين، متى، كيف، كم، من هو",
      particles: "أبغى (want)، الحين (now)، كذا (like this)، مرة (very)، عشان (because)، بعد (also/still)، ترى (note that)، يلا",
      spelling: "Write as spoken in Arabic script; ق often pronounced g but spelled ق; avoid Arabizi",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "كفو", now: "الحين", "a lot": "مرة كثير", thanks: "مشكور" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نسرع — الزعيم ينتظرنا الحين، وأبغى ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
    ],
    markers: ["أبغى", "الحين", "وش", "كذا", "موب", "حنا", "ترى", "كفو", "ما أدري", "بنلقاه"],
  }),


  qassimi: dialect({
    id: "qassimi", parent: "saudi",
    nameEn: "Qassimi (Saudi region)",
    nameAr: "القصيمية",
    aliases: ["qassim", "قصيمي", "قصيمية", "بريدة", "عنيزة"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، حنا، أنتم، هم",
      negation: "ما + verb (ما أقدر، ما يبي); مهوب/موب for nominal negation (مهوب هنا)",
      future: "بـ + verb (بأروح، بنروح) or راح + verb",
      questions: "وش، وشلون (how), وش علومك (how are you/what's new), ليش، وين، متى، كم",
      particles: "أبي/يبي/تبي (want — prefer over أبغى), هالحين/الحين (now), زين (good/ok), يالله (come on), تكفى (please/I beg you), ياحليل (how lovely!), انشد (ask him), درعم/أنهج (rush), عسّه (look for it), ترى, عشان",
      spelling: "Arabic script as spoken in Qassim (Buraidah/Unaizah). Signature diminutives for affection/smallness: قهيوة (coffee), تميرات (dates), بنيّتي — use sparingly, warmly, never in every line. ق pronounced g, ك often affricated (تس) in speech incl. feminine كاف المخاطبة (شلونتس) — spell ك normally for readability unless voice-acting notes need it. Honest note: Qassimi is a Najdi sub-variety; older/rural vocab varies by town, native review advised.",
    },
    glossary: { "come on": "يالله", "hurry up": "أنهج بسرعة", "good job": "كفو، زين عليك", now: "هالحين", "a lot": "مرة كثير", thanks: "مشكور", "how are you": "وشلونك؟ وش علومك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نسرع — الزعيم ينتظرنا هالحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنلقاه. عسّه هنا، وانشد الحارس عنه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان، درعم علينا!" },
      { en: "How are you? Come have coffee and dates before the battle.", ar: "وشلونك؟ وش علومك؟ تعال اشرب قهيوة وتميرات قبل المعركة، ياحليلها من استراحة!" },
    ],
    markers: ["وشلونك", "وش علومك", "هالحين", "ياحليل", "قهيوة", "تميرات", "انشد", "درعم", "أنهج", "مهوب", "تكفى", "أبي", "زين", "يالله"],
  }),

  hijazi: dialect({
    id: "hijazi", parent: "saudi",
    nameEn: "Hijazi (Saudi region)",
    nameAr: "الحجازية",
    aliases: ["hijaz", "حجازي", "حجازية", "جدة", "مكة", "المدينة"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما أقدر); مو for nominal negation (مو هنا)",
      future: "حـ + verb (حأروح، حنلعب) — signature Hijazi future; also راح + verb",
      questions: "إيش، ليش، فين/وين، متى، كيف، كم، مين",
      particles: "أبغى (want), دحين (now), كدا (like this), مرة (very), عشان, كمان (also), بس, يلا, يا واد (hey man, Jeddah address — use sparingly), حق (of/for)",
      spelling: "Arabic script as spoken in Jeddah/Makkah/Madinah; urban Hijazi is widely understood. Honest note: Taif and rural Hijaz lean Najdi — keep widely-understood forms.",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "كفو عليك", now: "دحين", "a lot": "مرة كثير", thanks: "شكرًا", "how are you": "كيفك؟ إيش أخبارك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نسرع — الزعيم يستنانا دحين، وأبغى ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف فين المفتاح، بس حنلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش اتأخرت؟ المعركة بدأت من زمان!" },
      { en: "How are you? This sword is really strong!", ar: "كيفك؟ إيش أخبارك؟ السيف دا قوي مرة!" },
    ],
    markers: ["دحين", "إيش", "كدا", "حنلاقيه", "يستنانا", "كيفك", "أبغى", "كمان"],
  }),

  najdi: dialect({
    id: "najdi", parent: "saudi",
    nameEn: "Najdi (Saudi region)",
    nameAr: "النجدية",
    aliases: ["najd", "نجدي", "نجدية", "الرياض"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، حنا، أنتم، هم",
      negation: "ما + verb (ما أقدر، ما يبي); مهوب/موب for nominal negation",
      future: "بـ + verb (بأروح، بنلعب) or راح + verb",
      questions: "وش، وشلون (how), ليش، وين، متى، كم، من هو",
      particles: "أبي/يبي (want; أبغى also heard), الحين (now), كذا, مرة (very), عشان, ترى, تكفى, كفو (well done), عيّا (refused/won't), يلا",
      spelling: "Arabic script as spoken in Riyadh/central Najd; ق pronounced g but spelled ق. This is the central-Najdi register — Qassimi and northern varieties have their own profiles.",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "كفو", now: "الحين", "a lot": "مرة كثير", thanks: "مشكور", "how are you": "وشلونك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نسرع — الزعيم ينتظرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? Don't refuse, we need you with us.", ar: "وشلونك؟ تكفى لا تعيّا، نحتاجك معنا." },
    ],
    markers: ["وشلونك", "مهوب", "تكفى", "كفو", "عيّا", "الحين", "حنا", "ترى", "أبي", "وش"],
  }),

  sharqi: dialect({
    id: "sharqi", parent: "saudi",
    nameEn: "Eastern Saudi (Sharqi)",
    nameAr: "الشرقية",
    aliases: ["eastern", "شرقي", "شرقية", "القطيف", "الأحساء", "الدمام", "الخبر"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما أقدر); مو for nominal negation (مو چذي)",
      future: "بـ + verb (بروح، بنروح) or راح + verb",
      questions: "شنو/ويش (what), شلون (how), ليش، وين، متى، كم، منو (who)",
      particles: "أبي (want), الحين (now), چذي (like this, Qatif), وايد (a lot/very), زين (good/ok), يالله, خوش (nice), عشان, ترى",
      spelling: "Arabic script as spoken in the Eastern Province (Qatif/Ahsa/Dammam); چ appears for the ch sound in some words — use consistently and sparingly. Honest note: Qatifi and Hasawi speech differ in detail; keep widely-understood eastern forms.",
    },
    glossary: { "come on": "يالله", "hurry up": "بسرعة", "good job": "زين عليك", now: "الحين", "a lot": "وايد", thanks: "مشكور", "how are you": "شلونك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This is a really nice sword!", ar: "شلونك؟ هذا خوش سيف، وايد قوي، مو چذي؟" },
    ],
    markers: ["چذي", "شلونك", "ويش", "شنو", "وايد", "خوش", "زين", "ينطرنا", "أبي", "الحين"],
  }),

  janubi: dialect({
    id: "janubi", parent: "saudi",
    nameEn: "Southern Saudi (Janubi)",
    nameAr: "الجنوبية",
    aliases: ["southern", "جنوبي", "جنوبية", "عسير", "جازان", "نجران", "أبها"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، حنا/إحنا، أنتم، هم",
      negation: "ما + verb (ما أقدر); مو/مهو for nominal negation",
      future: "بـ + verb (بأروح، بنروح) or راح + verb",
      questions: "إيش/وش، ليش، وين، متى، كيف، كم",
      particles: "أبغى (want), ذحين/الحين (now), كذا, مرة (very), عشان, ترى, هيا (come on), يا رجال (address), زين (good)",
      spelling: "Arabic script, widely-understood southern forms. Honest note: the south is very diverse (Asir, Jazan, Najran, Baha each differ, some with distinctive local vocab) — this profile is a shared southern register, not a specific town; native review for a named locality.",
    },
    glossary: { "come on": "هيا بنا", "hurry up": "بسرعة", "good job": "كفو عليك", now: "ذحين", "a lot": "مرة كثير", thanks: "مشكور", "how are you": "كيف حالك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "هيا يا بطل! لازم نسرع — الزعيم ينتظرنا ذحين، وأبغى ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت يا رجال؟ المعركة بدت من زمان!" },
      { en: "How are you? This mountain road is really long.", ar: "كيف حالك؟ طريق الجبل ذا طويل مرة." },
    ],
    markers: ["ذحين", "هيا", "يا رجال", "كيف حالك", "أبغى", "ترى", "مرة"],
  }),

  shamali: dialect({
    id: "shamali", parent: "saudi",
    nameEn: "Northern Saudi (Shamali)",
    nameAr: "الشمالية",
    aliases: ["northern", "شمالي", "شمالية", "حائل", "تبوك", "الجوف", "عرعر"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، حنا، أنتم، هم",
      negation: "ما + verb (ما أقدر، ما يبي); مهوب/موب for nominal negation",
      future: "بـ + verb (بأروح، بنروح) or راح + verb",
      questions: "وش، وشلون (how), وش علومك (what's new), ليش، وين، متى، كم",
      particles: "أبي/يبي (want), هالحين/الحين (now), زين (good), قوه (let's go!, Hail), يابعد حيي (dear one, warm address), تكفى, ترى, عشان, وغدان (kids, northern vocab)",
      spelling: "Arabic script as spoken in Hail/Tabuk/Jouf; ق pronounced g but spelled ق. Honest note: northern towns vary; Hail forms (قوه، يابعد حيي) are the most recognizable — use warmly, not as caricature.",
    },
    glossary: { "come on": "قوه، يالله", "hurry up": "بسرعة", "good job": "كفو يا بعد حيي", now: "هالحين", "a lot": "مرة كثير", thanks: "مشكور", "how are you": "وشلونك؟ وش علومك؟" },
    examples: [
      { en: SHOWCASE_EN, ar: "قوه يا بطل! لازم نسرع — الزعيم ينتظرنا هالحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنلقاه يابعد حيي." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? The kids are waiting at the gate.", ar: "وشلونك؟ وش علومك؟ الوغدان ينتظرون عند الباب." },
    ],
    markers: ["يابعد حيي", "قوه", "وش علومك", "وشلونك", "هالحين", "وغدان", "مهوب", "تكفى", "أبي", "زين"],
  }),

  gulf: dialect({
    id: "gulf",
    nameEn: "Gulf (Khaliji)",
    nameAr: "الخليجية",
    aliases: ["khaliji", "خليجي"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا/نحن، إنتو، هم",
      negation: "ما + verb; مو/مب for nominal negation",
      future: "بـ + verb (بروح، بنروح) or راح + verb",
      questions: "شنو/شو، ليش، وين، متى، شلون (how), كم",
      particles: "أبي (want)، الحين/الحزة (now)، چذي/كذي (like this)، وايد (a lot/very)، عشان، بعد، ترى، يلا، زين (good/ok)",
      spelling: "Arabic script as spoken; چ may appear for the ch sound in some words (چذي) — use sparingly and consistently",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "زين عليك", now: "الحين", "a lot": "وايد", thanks: "مشكور" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
    ],
    markers: ["أبي", "وايد", "شنو", "شلون", "چذي", "زين", "ينطرنا", "الحين", "ترى", "ما أدري"],
  }),

  kuwaiti: dialect({
    id: "kuwaiti", parent: "gulf",
    nameEn: "Kuwaiti",
    nameAr: "الكويتية",
    aliases: ["kw", "كويتي"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما أقدر، ما يصير); مو for nominal negation (مو چذي)",
      future: "بـ + verb (بروح، بنروح، بييي) or راح + verb",
      questions: "شنو، شكو (what's up / what is it), ليش، وين، متى، شلون (how), شكثر (how much), منو (who)",
      particles: "أبي (want)، الحين (now)، چذي (like this)، وايد (a lot/very)، خوش (nice/good, e.g. خوش لعبة)، يالله (come on/let's go)، عشان، بعد، ترى، زين (good/ok)، شلونك (how are you)",
      spelling: "Arabic script as spoken in Kuwait; چ for the ch sound (چذي، چان) and گ occasionally — use consistently; ق pronounced g but spelled ق",
    },
    glossary: { "come on": "يالله", "hurry up": "بسرعة", "good job": "خوش شغل", now: "الحين", "a lot": "وايد", thanks: "مشكور", "how are you": "شلونك", nice: "خوش" },
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This is a really nice sword!", ar: "شلونك؟ هذا خوش سيف، وايد قوي!" },
    ],
    markers: ["چذي", "شلونك", "أبي", "الحين", "وايد", "خوش", "يالله", "شكو", "شنو", "شلون", "شكثر", "منو", "ينطرنا", "ما أدري"],
  }),

  egyptian: dialect({
    id: "egyptian",
    nameEn: "Egyptian",
    nameAr: "المصرية",
    aliases: ["dialect-eg", "eg", "masri", "مصري"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "مش + noun/adjective/participle; ما...ش around verbs (ماعرفش، ماكانش)",
      future: "هـ + verb (هروح، هنلعب)",
      questions: "إيه، ليه، فين، إمتى، إزاي، كام، مين",
      particles: "عايز/عايزة (want)، دلوقتي (now)، كده (like this)، أوي (very)، عشان/علشان (because)، كمان (also)، بس (but/only)، يلا، يعني",
      spelling: "ج pronounced g but spelled ج; ق often ء in speech but commonly spelled ق in writing; ة often written ه in casual text — keep ة for game text clarity",
    },
    glossary: { "come on": "يلا بينا", "hurry up": "بسرعة", "good job": "برافو عليك", now: "دلوقتي", "a lot": "كتير أوي", thanks: "متشكر" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم مستنينا دلوقتي، وأنا عايز الكنز ده!" },
      { en: "I don't know where the key is, but we will find it.", ar: "مش عارف المفتاح فين، بس هنلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه؟ المعركة بدأت خلاص!" },
    ],
    markers: ["عايز", "عايزة", "كده", "دلوقتي", "أوي", "علشان", "إزاي", "فين", "مش عارف", "هنلاقيه", "مستنينا", "خلاص"],
  }),

  levantine: dialect({
    id: "levantine",
    nameEn: "Levantine (Shami)",
    nameAr: "الشامية",
    aliases: ["shami", "شامي"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، نحنا، إنتو، هنن",
      negation: "ما + verb (ما بعرف); مو/مش for nominal negation",
      future: "رح + verb (رح روح، رح نلعب) or لح + verb in some areas",
      questions: "شو، ليش، وين، إيمتى، كيف، قديش (how much), مين",
      particles: "بدي (I want) / بدك، بدنا; هلق (now); هيك (like this); كتير (a lot/very); مشان/كرمال (for/because); كمان; بس; يلا; منيح (good)",
      spelling: "Arabic script as spoken; ق often ء in urban speech but spelled ق; ث/ذ often ت/د in speech, keep standard spelling in text",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "برافو عليك", now: "هلق", "a lot": "كتير", thanks: "يسلمو" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ناطرنا هلق، وأنا بدي هالكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس رح نلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بلشت من زمان!" },
    ],
    markers: ["بدي", "بدك", "بدنا", "هيك", "هلق", "شو", "نحنا", "هنن", "قديش", "منيح", "ناطرنا", "بلشت", "ما بعرف"],
  }),

  palestinian: dialect({
    id: "palestinian",
    nameEn: "Palestinian",
    nameAr: "الفلسطينية",
    aliases: ["ps", "فلسطيني"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم/هنن",
      negation: "ما + verb (ما بعرف); مش for nominal negation (مش هون)",
      future: "رح + verb; بدي + verb for want/intention",
      questions: "شو، ليش، وين، إيمتى، كيف، قديش، مين",
      particles: "بدي (want)، هسا/هلق (now)، هيك (like this)، كتير، مشان (for), كمان، هون (here)، منيح، يلا",
      spelling: "Arabic script as spoken; urban ق often ء, rural ق kept — spell ق; keep text readable across regions",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك العافية", now: "هسا", "a lot": "كتير", thanks: "يسلمو" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم بيستنانا هسا، وأنا بدي هالكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس رح نلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بلشت من زمان!" },
    ],
    markers: ["بدي", "هسا", "هيك", "شو", "هون", "بيستنانا", "ما بعرف", "بلشت", "منيح"],
  }),

  jordanian: dialect({
    id: "jordanian",
    nameEn: "Jordanian",
    nameAr: "الأردنية",
    aliases: ["jo", "أردني"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما بعرف); مش/مو for nominal negation",
      future: "رح + verb; بدي + verb for want/intention",
      questions: "شو، ليش، وين، إيمتى، كيف، قديش، مين",
      particles: "بدي (want)، هسا (now)، هيك (like this)، كثير/كتير، مشان (for), كمان، هون (here)، منيح، يلا، زلمة (man, colloquial address)",
      spelling: "Arabic script as spoken; ق pronounced g in much of Jordan but spelled ق",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك العافية", now: "هسا", "a lot": "كثير", thanks: "يسلمو" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم بيستنانا هسا، وأنا بدي هالكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس رح نلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بلشت من زمان!" },
    ],
    markers: ["بدي", "هسا", "هيك", "شو", "هون", "بيستنانا", "ما بعرف", "بلشت", "منيح"],
  }),

  iraqi: dialect({
    id: "iraqi",
    nameEn: "Iraqi",
    nameAr: "العراقية",
    aliases: ["iq", "عراقي"],
    profile: {
      pronouns: "آني (I), إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما أعرف); مو for nominal negation (مو هنا)",
      future: "رح + verb or راح + verb",
      questions: "شنو، ليش، وين، شوكت (when), شلون (how), شكد (how much), منو (who)",
      particles: "أريد (want)، هسه (now)، هيج/هيچ (like this)، هوايه (a lot)، لأن/علمود (because/for)، هم (also), بس، يلا، زين (good)",
      spelling: "Arabic script as spoken; چ and گ appear in some words (هيچ، گاعد) — use sparingly; ك often pronounced ch but spelled ك",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "عاشت إيدك", now: "هسه", "a lot": "هوايه", thanks: "مشكور" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسه، وآني أريد ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس رح نلكاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
    ],
    markers: ["آني", "هسه", "شنو", "شوكت", "شلون", "شكد", "منو", "هوايه", "هيج", "هيچ", "أريد", "نلكاه"],
  }),

  moroccan: dialect({
    id: "moroccan",
    nameEn: "Moroccan (Darija)",
    nameAr: "المغربية (الدارجة)",
    aliases: ["ma", "darija", "مغربي", "دارجة"],
    profile: {
      pronouns: "أنا، نتا/نتي، هو/هي، حنا، نتوما، هوما",
      negation: "ما...ش around verbs (ما عرفتش، ما كانش); ماشي for nominal negation",
      future: "غادي + verb (غادي نمشيو) or غا + verb",
      questions: "شنو/آش، علاش (why), فين، إمتى/فوقاش (when), كيفاش (how), شحال (how much), شكون (who)",
      particles: "بغيت (I want) / بغينا; دابا (now); هاكا (like this); بزاف (a lot/very); حيت (because); حتى (also/even); غير (only); يلا; مزيان (good); خاصنا (we must)",
      spelling: "Arabic script Darija as commonly written online; avoid Arabizi/French loanwords unless the character would really say them",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "برافو عليك", now: "دابا", "a lot": "بزاف", thanks: "شكرًا" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! خاصنا نزربو — الزعيم كيتسنانا دابا، وأنا بغيت داك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما عرفتش فين المفتاح، ولكن غادي نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تعطلتي؟ المعركة بدات شحال هادي!" },
    ],
    markers: ["بغيت", "بغينا", "دابا", "شنو", "علاش", "كيفاش", "شحال", "شكون", "بزاف", "مزيان", "غادي", "خاصنا", "كيتسنانا", "ما عرفتش"],
  }),

  algerian: dialect({
    id: "algerian",
    nameEn: "Algerian (Darja)",
    nameAr: "الجزائرية (الدارجة)",
    aliases: ["dz", "darja", "جزائري"],
    profile: {
      pronouns: "أنا، نتا/نتي، هو/هي، حنا، نتوما، هوما",
      negation: "ما...ش around verbs (ما عرفتش); ماشي for nominal negation",
      future: "راح + verb (راح نروحو) or غادي + verb",
      questions: "واش/شنو، علاش (why), وين، وقتاش (when), كيفاش (how), شحال (how much), شكون (who)",
      particles: "حبيت/نحب (want/like)، ضرك/درك (now)، هكذا (like this)، بزاف (a lot), على خاطر (because), ثاني (also), برك (only), يلا، مليح (good), لازم",
      spelling: "Arabic script Darja as commonly written; avoid French loanwords unless character-appropriate",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", now: "ضرك", "a lot": "بزاف", thanks: "صحيت" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نزربو — الزعيم يستنى فينا ضرك، وأنا حبيت ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما عرفتش وين المفتاح، بصح راح نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها شحال!" },
    ],
    markers: ["ضرك", "درك", "واش", "علاش", "وقتاش", "كيفاش", "شحال", "بزاف", "مليح", "بصح", "برك", "حبيت", "ما عرفتش", "يستنى فينا"],
  }),

  tunisian: dialect({
    id: "tunisian",
    nameEn: "Tunisian",
    nameAr: "التونسية",
    aliases: ["tn", "تونسي"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، أحنا، إنتوما، هوما",
      negation: "ما...ش around verbs (ما نعرفش); موش for nominal negation",
      future: "باش + verb (باش نمشيو) — also purpose marker",
      questions: "شنوة/شنو، علاش (why), وين، وقتاش (when), كيفاش (how), قداش (how much), شكون (who)",
      particles: "نحب (I want/like)، توة/توا (now)، هكا (like this)، برشا (a lot/very)، على خاطر (because)، زادة (also), أكهو (that's it/only), يلا، باهي (good/ok), يلزمنا (we must)",
      spelling: "Arabic script as commonly written in Tunisia; avoid French loanwords unless character-appropriate",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", now: "توة", "a lot": "برشا", thanks: "يعيشك" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! يلزمنا نزربو — الزعيم يستنى فينا توة، وأنا نحب هاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرفش وين المفتاح، أما باش نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها برشا!" },
    ],
    markers: ["توة", "توا", "شنوة", "علاش", "وقتاش", "كيفاش", "قداش", "برشا", "باهي", "باش", "يلزمنا", "ما نعرفش", "نحب"],
  }),

  libyan: dialect({
    id: "libyan",
    nameEn: "Libyan",
    nameAr: "الليبية",
    aliases: ["ly", "ليبي"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم",
      negation: "ما + verb (ما نعرفش with ش in many areas); مش for nominal negation",
      future: "بنـ + verb (بنمشو) or تو + verb in some areas",
      questions: "شنو، علاش (why), وين، إمتى، كيف، قداش (how much), مني (who)",
      particles: "نبي (I want)، توا (now)، هكي (like this)، هلبا (a lot/very), على خاطر (because), حتى (also), بس، يلا، باهي (good), لازم",
      spelling: "Arabic script as spoken; regional variation is large — keep widely-understood forms",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", now: "توا", "a lot": "هلبا", thanks: "بارك الله فيك" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجلو — الزعيم يستنى فينا توا، وأنا نبي هذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرفش وين المفتاح، لكن بنلقوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدت من زمان!" },
    ],
    markers: ["نبي", "توا", "هكي", "هلبا", "شنو", "علاش", "قداش", "باهي", "ما نعرفش", "بنلقوه"],
  }),

  yemeni: dialect({
    id: "yemeni",
    nameEn: "Yemeni",
    nameAr: "اليمنية",
    aliases: ["ye", "يمني"],
    profile: {
      pronouns: "أنا، أنت/أنتي، هو/هي، إحنا/نحنا، أنتم، هم",
      negation: "ما + verb (ما أعرف); مش/مو for nominal negation depending on region",
      future: "با + verb (باروح، بانروح) in many regions, or عا + verb",
      questions: "إيش/وش، ليش، وين/أين، متى، كيف، كم، من",
      particles: "أشتي (I want, widespread) / أبغى in some areas; الآن/دحين (now, regional); هكذا/كذا; كثير/قوي (very); عشان; كمان; بس; يلا; تمام/زين (good)",
      spelling: "Arabic script; Yemen is dialectally diverse (Sanaani, Adeni, Hadrami...) — use widely-understood forms and note region in character notes",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "أحسنت", now: "دحين", "a lot": "كثير قوي", thanks: "مشكور" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا دحين، وأنا أشتي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس بانلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
    ],
    markers: ["أشتي", "دحين", "إيش", "بانلقاه", "كذا", "ما أعرف"],
  }),

  sudanese: dialect({
    id: "sudanese",
    nameEn: "Sudanese",
    nameAr: "السودانية",
    aliases: ["sd", "سوداني"],
    profile: {
      pronouns: "أنا، إنت/إنتي، هو/هي، نحن/إحنا، إنتو، هم",
      negation: "ما + verb (ما بعرف); ما/مافي for nominal negation",
      future: "حا + verb (حأمشي، حنمشي) or داير + verb for want/intention",
      questions: "شنو، ليه/مالك، وين، متين (when), كيف، كم، منو (who)",
      particles: "داير/عايز (want)، هسي (now)، كده (like this)، شديد (very), عشان، كمان، بس، يلا، كويس (good), لازم",
      spelling: "Arabic script as spoken; ق often pronounced g but spelled ق",
    },
    glossary: { "come on": "يلا", "hurry up": "بسرعة", "good job": "كفو عليك", now: "هسي", "a lot": "كتير شديد", thanks: "تسلم" },
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم منتظرنا هسي، وأنا داير الكنز داك!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس حنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه؟ المعركة بدت خلاص!" },
    ],
    markers: ["داير", "هسي", "شنو", "متين", "منو", "شديد", "كده", "حنلقاه", "ما بعرف", "منتظرنا"],
  }),
  emirati: dialect({
    id: "emirati", parent: "gulf",
    nameEn: "Emirati", nameAr: "الإماراتية",
    aliases: ["ae", "إماراتي", "دبي", "أبوظبي"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما + verb; مب/مو nominal", future: "بـ + verb or راح", questions: "شو، ليش، وين، متى، كيف، كم، منو", particles: "أبا/أبي (want), الحين, وايد, زين, هيه (yes), عشان, ترى, يالله", spelling: "UAE speech; ج often ي in some words (يَوَّد) in speech — spell ج. Honest: Abu Dhabi/Dubai/northern emirates vary." },
    glossary: {"come on": "يالله", "hurry up": "بسرعة", "good job": "زين عليك", "now": "الحين", "a lot": "وايد", "how are you": "شحالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبا ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This sword is really strong!", ar: "شحالك؟ هيه، هالسيف وايد قوي!" },
    ],
    markers: ["شحالك", "أبا", "هيه", "وايد", "زين", "ينطرنا", "الحين"],
  }),

  qatari: dialect({
    id: "qatari", parent: "gulf",
    nameEn: "Qatari", nameAr: "القطرية",
    aliases: ["qa", "قطري", "الدوحة"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما + verb; مب/مو nominal", future: "بـ + verb or راح", questions: "شنو، ليش، وين، متى، شلون، كم، منو", particles: "أبي, الحين, وايد, زين, چذي, عشان, ترى, يالله", spelling: "Qatari Gulf speech; چ sparingly. Close to Kuwaiti/Bahraini — keep Qatari-natural forms, avoid خوش overuse." },
    glossary: {"come on": "يالله", "hurry up": "بسرعة", "good job": "زين عليك", "now": "الحين", "a lot": "وايد", "how are you": "شلونك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? What is this place?", ar: "شلونك؟ شنو هالمكان؟" },
    ],
    markers: ["شلونك", "شنو", "چذي", "وايد", "زين", "ينطرنا", "الحين"],
  }),

  bahraini: dialect({
    id: "bahraini", parent: "gulf",
    nameEn: "Bahraini", nameAr: "البحرينية",
    aliases: ["bh", "بحريني", "المنامة"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما + verb; مو nominal", future: "بـ + verb or راح", questions: "شنو، ليش، وين، متى، شلون، كم، منو", particles: "أبي, الحين, وايد, زين, چذي, خوش, عشان, ترى", spelling: "Bahraini speech; ج often ي in coastal words in speech — spell ج. Urban/rural variation exists." },
    glossary: {"come on": "يالله", "hurry up": "بسرعة", "good job": "خوش شغل", "now": "الحين", "a lot": "وايد", "how are you": "شلونك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أدري وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This is a nice sword!", ar: "شلونك؟ هذا خوش سيف، وايد قوي!" },
    ],
    markers: ["شلونك", "چذي", "خوش", "وايد", "زين", "ينطرنا", "الحين"],
  }),

  omani: dialect({
    id: "omani", parent: "gulf",
    nameEn: "Omani", nameAr: "العُمانية",
    aliases: ["om", "عماني", "مسقط"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا/نحن، إنتو، هم", negation: "ما + verb; ما/مب nominal", future: "بـ + verb or راح; باغي for want/intention in some areas", questions: "ايش/شو، ليش، وين، متى، كيف، كم، من", particles: "أريد/باغي (want), الحين/تو (now in some areas), وايد/كثير, زين, عشان, ترى, هيه", spelling: "Oman is diverse (Muscat, Dhofar, interior, Musandam) — shared Omani register, native review for a named region." },
    glossary: {"come on": "يالله", "hurry up": "بسرعة", "good job": "زين عليك", "now": "الحين", "a lot": "وايد", "how are you": "كيف حالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يالله يا بطل! لازم نستعجل — الزعيم ينتظرنا الحين، وأريد ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس بنحصله." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This road is very long.", ar: "كيف حالك؟ هالطريق وايد طويل." },
    ],
    markers: ["باغي", "كيف حالك", "وايد", "زين", "الحين", "أريد"],
  }),

  saidi: dialect({
    id: "saidi", parent: "egyptian",
    nameEn: "Upper Egyptian (Saidi)", nameAr: "الصعيدية",
    aliases: ["صعيدي", "صعيدية", "الأقصر", "أسوان", "سوهاج", "أسيوط"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "مش nominal; ما...ش verbs (ماعرفش)", future: "هـ + verb (هنلاقيه)", questions: "إيه، ليه، فين، ميتى (when), إزاي، كام، مين", particles: "عايز, دلوقت/دلوك (now), كده/أكده, قوي (very), عشان, كمان, يا بوي (address), أكديه (like this in some areas)", spelling: "Upper Egypt: ق pronounced g, ج pronounced dj/g hard in speech — spell normally. Cities lean Cairene; villages keep Saidi forms. Avoid caricature." },
    glossary: {"come on": "يلا بينا", "hurry up": "بسرعة", "good job": "برافو عليك", "now": "دلوقت", "a lot": "كتير قوي", "how are you": "إزيك يا بوي؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم مستنينا دلوقت، وأنا عايز الكنز ده!" },
      { en: "I don't know where the key is, but we will find it.", ar: "مش عارف المفتاح فين، بس هنلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه يا بوي؟ المعركة بدأت خلاص!" },
      { en: "How are you? When will we arrive?", ar: "إزيك يا بوي؟ ميتى هنوصل؟" },
    ],
    markers: ["يا بوي", "ميتى", "دلوقت", "أكديه", "عايز", "هنلاقيه", "مستنينا"],
  }),

  alexandrian: dialect({
    id: "alexandrian", parent: "egyptian",
    nameEn: "Alexandrian", nameAr: "الإسكندرانية",
    aliases: ["اسكندراني", "إسكندرية", "اسكندرية"],
    profile: { pronouns: "أني (I, signature), إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "مش nominal; ما...ش verbs", future: "هـ + verb", questions: "إيه، ليه، فين، إمتى، إزاي، كام، مين", particles: "عايز, دلوقتي, كده, أوي, عشان, أيوووه (wow!), أحييه (surprise — local, use sparingly), طياري (quickly), ع البحر (on the corniche)", spelling: "Alexandria vocab: جومة eraser, مستيكة gum, إمة street corner. Plural verb forms for self (بنحبوه) heard locally — use lightly." },
    glossary: {"come on": "يلا بينا", "hurry up": "طياري", "good job": "برافو عليك", "now": "دلوقتي", "a lot": "كتير أوي", "how are you": "إزيك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل طياري — الزعيم مستنينا دلوقتي، وأني عايز الكنز ده!" },
      { en: "I don't know where the key is, but we will find it.", ar: "مش عارف المفتاح فين، بس هنلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه؟ المعركة بدأت خلاص!" },
      { en: "Wow! How are you? Let's walk by the sea.", ar: "أيوووه! إزيك؟ يلا نتمشى ع البحر." },
    ],
    markers: ["أني", "أيوووه", "أحييه", "طياري", "ع البحر", "جومة", "مستيكة", "عايز", "دلوقتي"],
  }),

  syrian: dialect({
    id: "syrian", parent: "levantine",
    nameEn: "Syrian", nameAr: "السورية",
    aliases: ["sy", "سوري", "دمشق", "حلب"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، نحنا، إنتو، هنن", negation: "ما + verb; مو nominal", future: "رح + verb", questions: "شو، ليش، وين، إيمتى، كيف، قديش، مين", particles: "بدي, هلق, هيك, كتير, مشان, كمان, منيح, تقبرني (affectionate, sparingly), يلا", spelling: "Damascene base; Aleppo/east differ (east leans Iraqi/Bedouin). ق often ء urban — spell ق." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "برافو عليك", "now": "هلق", "a lot": "كتير", "how are you": "كيفك؟ شو أخبارك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ناطرنا هلق، وأنا بدي هالكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس رح نلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بلشت من زمان!" },
      { en: "How are you? This is really good!", ar: "كيفك؟ شو أخبارك؟ هالشي منيح كتير!" },
    ],
    markers: ["بدي", "هلق", "هيك", "نحنا", "هنن", "منيح", "ناطرنا", "بلشت", "تقبرني"],
  }),

  lebanese: dialect({
    id: "lebanese", parent: "levantine",
    nameEn: "Lebanese", nameAr: "اللبنانية",
    aliases: ["lb", "لبناني", "بيروت"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، نحنا، إنتو، هنّي", negation: "ما + verb; مش/مو nominal", future: "رح + verb", questions: "شو، ليه/ليش، وين، إيمتى، كيف، قديش، مين", particles: "بدي, هلأ (now), هيك, كتير, كرمال (for), كمان, منيح, حبيبي (address), يلا", spelling: "Beirut base; north/south/Bekaa vary. French loanwords only if character would say them." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "برافو عليك", "now": "هلأ", "a lot": "كتير", "how are you": "كيفك؟ شو الأخبار؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ناطرنا هلأ، وأنا بدي هالكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس رح نلاقيه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بلشت من زمان!" },
      { en: "How are you, my friend? This is great!", ar: "كيفك حبيبي؟ شو الأخبار؟ هالشي منيح كتير!" },
    ],
    markers: ["بدي", "هلأ", "هيك", "نحنا", "كرمال", "منيح", "ناطرنا", "بلشت"],
  }),

  baghdadi: dialect({
    id: "baghdadi", parent: "iraqi",
    nameEn: "Baghdadi", nameAr: "البغدادية",
    aliases: ["بغدادي", "بغداد"],
    profile: { pronouns: "آني, إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما + verb; مو nominal", future: "رح/راح + verb", questions: "شنو، ليش، وين، شوكت، شلون، شكد، منو", particles: "أريد, هسه, هيج/هيچ, هوايه, علمود (for), هم (also), خوش, شكو ماكو (what's new), يلا", spelling: "Baghdad urban Iraqi, widely understood in Iraq; چ/گ sparingly." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "عاشت إيدك", "now": "هسه", "a lot": "هوايه", "how are you": "شلونك؟ شكو ماكو؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسه، وآني أريد ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس رح نلكاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? What's new?", ar: "شلونك؟ شكو ماكو؟" },
    ],
    markers: ["آني", "هسه", "شكو ماكو", "شنو", "شوكت", "شلون", "هوايه", "خوش", "نلكاه"],
  }),

  basrawi: dialect({
    id: "basrawi", parent: "iraqi",
    nameEn: "Basrawi (Southern Iraqi)", nameAr: "البصراوية",
    aliases: ["بصراوي", "البصرة", "جنوب العراق"],
    profile: { pronouns: "آني/أنا, إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما + verb; مو nominal", future: "رح/راح + verb", questions: "شنو، ليش، وين، شوكت، شلون، شكد، منو", particles: "أريد, هسه, هيج, هوايه, خوش, يا هلا, چذي (Gulf influence), زين, يلا", spelling: "Basra blends Iraqi + Gulf vocab; old Basra families vs newer speech vary." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "عاشت إيدك", "now": "هسه", "a lot": "هوايه", "how are you": "شلونك؟ يا هلا بيك"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسه، وآني أريد ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس رح نلكاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? Welcome! This is nice.", ar: "شلونك؟ يا هلا بيك، هذا خوش شي وايد زين!" },
    ],
    markers: ["يا هلا", "آني", "هسه", "شنو", "شلون", "هوايه", "خوش", "چذي", "نلكاه"],
  }),

  moslawi: dialect({
    id: "moslawi", parent: "iraqi",
    nameEn: "Moslawi", nameAr: "الموصلية",
    aliases: ["موصلي", "مصلاوي", "الموصل"],
    profile: { pronouns: "أنا/آني, إنت/إنتي، هو/هي، إحنا/نحن، إنتو، هم", negation: "ما + verb; مو nominal", future: "رح/راح + verb", questions: "شنو/ايش، ليش، وين، ايمتى، كيف/شلون، كم، منو", particles: "أريد, هسع/هسه (now), هكذ/هيج, كثير, خوش, يلا", spelling: "Mosul keeps ق pronounced q (signature vs rest of Iraq) — spell ق; softer northern intonation, some local vocab." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "عاشت إيدك", "now": "هسع", "a lot": "كثير", "how are you": "شلونك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسع، وأنا أريد ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس رح نلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This is really good.", ar: "شلونك؟ هذا خوش شي كثير." },
    ],
    markers: ["هسع", "شلونك", "خوش", "أريد", "شنو"],
  }),

  tangier: dialect({
    id: "tangier", parent: "moroccan",
    nameEn: "Northern Moroccan (Tangier)", nameAr: "الشمالية المغربية",
    aliases: ["طنجة", "شمال المغرب", "تطوان"],
    profile: { pronouns: "أنا، نتا/نتي، هو/هي، حنا، نتوما، هوما", negation: "ما...ش verbs; ماشي nominal", future: "غادي + verb; ماشي + verb (going to) northern", questions: "شنو/آش، علاش، فين، فوقاش، كيفاش، شحال، شكون", particles: "بغيت, دابا, هايدا (like this, north), بزاف, حيت, مزيان, خاصنا, العايل (kid, north)", spelling: "Tangier/Tetouan northern Darija, some Spanish influence historically — avoid loanwords unless character-appropriate." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "برافو عليك", "now": "دابا", "a lot": "بزاف", "how are you": "لاباس؟ كيف راك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! خاصنا نزربو — الزعيم كيتسنانا دابا، وأنا بغيت داك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما عرفتش فين المفتاح، ولكن غادي نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تعطلتي؟ المعركة بدات شحال هادي!" },
      { en: "How are you? Do it like this.", ar: "لاباس؟ كيف راك؟ عملها هايدا." },
    ],
    markers: ["هايدا", "بغيت", "دابا", "بزاف", "مزيان", "خاصنا", "كيتسنانا", "ما عرفتش"],
  }),

  hassaniya: dialect({
    id: "hassaniya", parent: "moroccan",
    nameEn: "Hassaniya", nameAr: "الحسانية",
    aliases: ["حساني", "موريتانيا", "الصحراء"],
    profile: { pronouns: "أنا، انت/انتي، هو/هي، احنا، انتوما، هوما", negation: "ما + verb; ماهو/ماهي nominal", future: "لاهي + verb (future, signature), گد + verb (can)", questions: "شنهو (what), لماذا/علاش, منين/وين, اينتى (when), كيف, كم", particles: "نبغي (want), ظرك/درك (now), هكذا, ياسر (a lot), زين (good), گول (say), يا خويا", spelling: "Hassaniya of Mauritania/Western Sahara/south Morocco; گ for g sound in writing is common. Distinct from Darija — do not mix Moroccan دابا/بزاف heavily." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "زين عليك", "now": "ظرك", "a lot": "ياسر", "how are you": "اشحالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجلو — الزعيم ينتظرنا ظرك، وأنا نبغي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرف وين المفتاح، يغير لاهي نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "لماذا تأخرت؟ المعركة بدات من زمان!" },
      { en: "How are you? This is very good.", ar: "اشحالك؟ هذا زين ياسر." },
    ],
    markers: ["اشحالك", "نبغي", "ظرك", "ياسر", "لاهي", "شنهو", "زين"],
  }),

  algiers: dialect({
    id: "algiers", parent: "algerian",
    nameEn: "Algiers (Capital)", nameAr: "العاصمية",
    aliases: ["الجزائر العاصمة", "عاصمي"],
    profile: { pronouns: "أنا، نتا/نتي، هو/هي، حنا، نتوما، هوما", negation: "ما...ش verbs; ماشي nominal", future: "راح + verb", questions: "واش، علاش، وين، وقتاش، كيفاش، شحال، شكون", particles: "حبيت/نحب, ضرك/درك, هكذا, بزاف, على خاطر, ثاني, برك, مليح, خويا (brother address)", spelling: "Capital Darja, widely understood in Algeria; avoid French loans unless character-appropriate." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "ضرك", "a lot": "بزاف", "how are you": "لاباس خويا؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نزربو — الزعيم يستنى فينا ضرك، وأنا حبيت ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما عرفتش وين المفتاح، بصح راح نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها شحال!" },
      { en: "How are you, brother? This is good.", ar: "لاباس خويا؟ هذي مليحة بزاف." },
    ],
    markers: ["خويا", "ضرك", "واش", "علاش", "بزاف", "مليح", "بصح", "حبيت", "ما عرفتش"],
  }),

  orani: dialect({
    id: "orani", parent: "algerian",
    nameEn: "Orani (Western Algerian)", nameAr: "الوهرانية",
    aliases: ["وهران", "وهراني"],
    profile: { pronouns: "أنا، نتا/نتي، هو/هي، حنا، نتوما، هوما", negation: "ما...ش verbs; ماشي nominal", future: "غادي/راح + verb", questions: "واش، علاش، وين، وقتاش، كيفاش، شحال، شكون", particles: "بغيت/حبيت, دروك (now, west), هكذا, بزاف, على خاطر, مليح, صاحبي", spelling: "Oran/west leans Moroccan-adjacent (بغيت، دروك); east (Constantine) differs again." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "دروك", "a lot": "بزاف", "how are you": "لاباس صاحبي؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نزربو — الزعيم يستنى فينا دروك، وأنا بغيت ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما عرفتش وين المفتاح، بصح غادي نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها شحال!" },
      { en: "How are you, friend? This is good.", ar: "لاباس صاحبي؟ هذي مليحة بزاف." },
    ],
    markers: ["دروك", "بغيت", "صاحبي", "واش", "علاش", "بزاف", "مليح", "ما عرفتش"],
  }),

  tunis: dialect({
    id: "tunis", parent: "tunisian",
    nameEn: "Tunis (Capital)", nameAr: "التونسية العاصمة",
    aliases: ["تونس العاصمة", "عاصمي تونسي"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، أحنا، إنتوما، هوما", negation: "ما...ش verbs; موش nominal", future: "باش + verb", questions: "شنوة، علاش، وين، وقتاش، كيفاش، قداش، شكون", particles: "نحب, توة, هكا, برشا, على خاطر, زادة, باهي, يلزمنا, صاحبي", spelling: "Capital Tunisian, media standard; interior/south vary." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "توة", "a lot": "برشا", "how are you": "لاباس؟ شنوة أحوالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! يلزمنا نزربو — الزعيم يستنى فينا توة، وأنا نحب هاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرفش وين المفتاح، أما باش نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها برشا!" },
      { en: "How are you? This is good.", ar: "لاباس؟ شنوة أحوالك؟ هذي باهية برشا." },
    ],
    markers: ["توة", "شنوة", "علاش", "برشا", "باهي", "باش", "يلزمنا", "ما نعرفش", "نحب"],
  }),

  sfaxi: dialect({
    id: "sfaxi", parent: "tunisian",
    nameEn: "Sfaxi (Southern Tunisian)", nameAr: "الصفاقسية",
    aliases: ["صفاقس", "صفاقسي"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، أحنا، إنتوما، هوما", negation: "ما...ش verbs; موش nominal", future: "باش + verb", questions: "شنوة، علاش، وين، وقتاش، كيفاش، قداش، شكون", particles: "نحب, توة, هكا, برشا, على خاطر, باهي, يلزمنا", spelling: "Sfax/south: ق often pronounced g in speech — spell ق; local vocab varies, keep southern-natural forms." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "توة", "a lot": "برشا", "how are you": "لاباس؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! يلزمنا نزربو — الزعيم يستنى فينا توة، وأنا نحب هاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرفش وين المفتاح، أما باش نلقاوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدات عندها برشا!" },
      { en: "How are you? This is really good.", ar: "لاباس؟ هذي باهية برشا." },
    ],
    markers: ["توة", "شنوة", "علاش", "برشا", "باهي", "باش", "يلزمنا", "ما نعرفش"],
  }),

  tripolitanian: dialect({
    id: "tripolitanian", parent: "libyan",
    nameEn: "Tripolitanian (Western Libyan)", nameAr: "الطرابلسية",
    aliases: ["طرابلس", "غرب ليبيا"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا، إنتو، هم", negation: "ما...ش many verbs; مش nominal", future: "بنـ + verb (بنمشو)", questions: "شنو، علاش، وين، إمتى، كيف، قداش، مني", particles: "نبي, توا, هكي, هلبا, على خاطر, باهي, لازم, يا خوي", spelling: "Tripoli/west Libyan; east (Benghazi) differs — see benghazi profile." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "توا", "a lot": "هلبا", "how are you": "شنو أخبارك يا خوي؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجلو — الزعيم يستنى فينا توا، وأنا نبي هذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرفش وين المفتاح، لكن بنلقوه." },
      { en: "Why are you late? The battle has already begun!", ar: "علاش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you, brother? This is great.", ar: "شنو أخبارك يا خوي؟ هذي باهية هلبا." },
    ],
    markers: ["نبي", "توا", "هكي", "هلبا", "شنو", "علاش", "باهي", "يا خوي", "بنلقوه"],
  }),

  benghazi: dialect({
    id: "benghazi", parent: "libyan",
    nameEn: "Benghazi (Eastern Libyan/Barqa)", nameAr: "البرقاوية",
    aliases: ["بنغازي", "برقة", "شرق ليبيا"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، إحنا/نحنا، إنتو، هم", negation: "ما + verb; مش nominal", future: "نبي + verb intention; بنـ/حـ future varies", questions: "شنو، ليش/علاش، وين، إمتى، كيف، كم، من", particles: "نبي, توا/هالحين, هكي, واجد (a lot, east), باهي, لازم, يا راجل", spelling: "Barqa/east leans Egyptian/Bedouin in places (واجد); keep eastern-natural forms, avoid Tripoli هلبا overuse." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "يعطيك الصحة", "now": "توا", "a lot": "واجد", "how are you": "شنو أخبارك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجلو — الزعيم يستنى فينا توا، وأنا نبي هذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما نعرف وين المفتاح، لكن بنلقوه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت يا راجل؟ المعركة بدت من زمان!" },
      { en: "How are you? This is very good.", ar: "شنو أخبارك؟ هذي باهية واجد." },
    ],
    markers: ["نبي", "توا", "واجد", "شنو", "باهي", "يا راجل", "بنلقوه"],
  }),

  sanaani: dialect({
    id: "sanaani", parent: "yemeni",
    nameEn: "Sanaani", nameAr: "الصنعانية",
    aliases: ["صنعاء", "صنعاني"],
    profile: { pronouns: "أنا، أنت/أنتي، هو/هي، إحنا، أنتم، هم", negation: "ما + verb; مش/مو nominal", future: "شـ + verb (شارجع — signature Sanaani future)", questions: "مه/إيش (what), للمه (why), وين، متى، كيف، كم", particles: "أشتي (want), ذلحينه (now), هنيه (here), حالي (nice), زلط (money), قوي (very), عاد (still), يلا", spelling: "Sanaa highlands; ق as g in speech, respectful plural address to elders. Conservative vocab — native review advised." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "أحسنت", "now": "ذلحينه", "a lot": "كثير قوي", "how are you": "كيف حالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا ذلحينه، وأنا أشتي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس شا نلقاه هنيه." },
      { en: "Why are you late? The battle has already begun!", ar: "لللمه تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? This is really nice.", ar: "كيف حالك؟ هذا حالي قوي." },
    ],
    markers: ["أشتي", "ذلحينه", "لللمه", "هنيه", "حالي", "زلط", "شا نلقاه"],
  }),

  adeni: dialect({
    id: "adeni", parent: "yemeni",
    nameEn: "Adeni (Taizzi-Adeni)", nameAr: "العدنية",
    aliases: ["عدن", "عدني", "تعز"],
    profile: { pronouns: "أنا، أنت/أنتي، هو/هي، إحنا، أنتم، هم", negation: "ما...ش suffix negation in many forms; مش nominal", future: "با + verb (بانروح) / شـ in Taiz areas", questions: "إيش، لمه/ليش، فين، متى، كيف، كم", particles: "أشتي, دحين (now), أكه/هكه (like this), كثير, عشان, كمان, هدرة (talk), يلا", spelling: "Aden/Taiz southern Yemeni, lighter/faster; ج as g in speech — spell ج." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "أحسنت", "now": "دحين", "a lot": "كثير", "how are you": "كيفك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا دحين، وأنا أشتي ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف فين المفتاح، بس بانلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "لمه تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? Do it like this.", ar: "كيفك؟ اعملها أكه." },
    ],
    markers: ["أشتي", "دحين", "أكه", "لمه", "فين", "بانلقاه", "هدرة"],
  }),

  hadrami: dialect({
    id: "hadrami", parent: "yemeni",
    nameEn: "Hadrami", nameAr: "الحضرمية",
    aliases: ["حضرموت", "حضرمي", "المكلا"],
    profile: { pronouns: "أنا، أنت/أنتي، هو/هي، إحنا، أنتم، هم", negation: "ما + verb; مو/مش nominal", future: "با + verb (باروح، بانروح)", questions: "إيه/إيش، ليش، وين، متى، كيف، كم، جم (how much/many in some areas)", particles: "بغيت/أبغي (want), دحين/الحين, كذا, جم (a lot), زين, عشان, يلا", spelling: "Hadhramaut coast vs wadi vs Bedouin differ; coastal ج sometimes ي in speech — spell ج. بغيت want is signature vs Sanaani أشتي." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "أحسنت", "now": "دحين", "a lot": "كثير", "how are you": "كيف حالك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا دحين، وأنا بغيت ذاك الكنز!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما أعرف وين المفتاح، بس بانلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "ليش تأخرت؟ المعركة بدت من زمان!" },
      { en: "How are you? I want breakfast first.", ar: "كيف حالك؟ بغيت الصبوح أول." },
    ],
    markers: ["بغيت", "دحين", "الصبوح", "بانلقاه", "زين"],
  }),

  khartoumi: dialect({
    id: "khartoumi", parent: "sudanese",
    nameEn: "Khartoumi", nameAr: "الخرطومية",
    aliases: ["الخرطوم", "خرطومي"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، نحن/إحنا، إنتو، هم", negation: "ما + verb; مافي nominal", future: "حا + verb (حنمشي)", questions: "شنو، ليه، وين، متين، كيف، كم، منو", particles: "داير/عايز, هسي, كده, شديد, عشان, كمان, كويس, يا زول (man address)", spelling: "Khartoum urban Sudanese, media standard; regions differ widely." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "كفو عليك", "now": "هسي", "a lot": "كتير شديد", "how are you": "كيفك يا زول؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم منتظرنا هسي، وأنا داير الكنز داك!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس حنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه يا زول؟ المعركة بدت خلاص!" },
      { en: "How are you, man? This is great.", ar: "كيفك يا زول؟ ده كويس شديد." },
    ],
    markers: ["يا زول", "داير", "هسي", "شنو", "متين", "شديد", "حنلقاه", "منتظرنا"],
  }),

  darfuri: dialect({
    id: "darfuri", parent: "sudanese",
    nameEn: "Western Sudanese (Darfur)", nameAr: "الغربية السودانية",
    aliases: ["دارفور", "غرب السودان"],
    profile: { pronouns: "أنا، إنت/إنتي، هو/هي، نحن، إنتو، هم", negation: "ما + verb; مافي nominal", future: "حا + verb; داير intention", questions: "شنو، ليه، وين، متين، كيف، كم، منو", particles: "داير, هسي, كده, شديد, عشان, كويس", spelling: "Western Sudan varieties vary (Darfur/Kordofan, Arabic + local languages influence) — shared western register, native review for a named locality. Avoid caricature." },
    glossary: {"come on": "يلا", "hurry up": "بسرعة", "good job": "كفو عليك", "now": "هسي", "a lot": "كتير شديد", "how are you": "كيفك؟"},
    examples: [
      { en: SHOWCASE_EN, ar: "يلا يا بطل! لازم نستعجل — الزعيم منتظرنا هسي، وأنا داير الكنز داك!" },
      { en: "I don't know where the key is, but we will find it.", ar: "ما بعرف وين المفتاح، بس حنلقاه." },
      { en: "Why are you late? The battle has already begun!", ar: "إنت اتأخرت ليه؟ المعركة بدت خلاص!" },
      { en: "How are you? This is very good.", ar: "كيفك؟ ده كويس شديد." },
    ],
    markers: ["داير", "هسي", "شنو", "متين", "شديد", "حنلقاه", "منتظرنا"],
  }),
});

export const DIALECT_IDS = Object.freeze(Object.keys(DIALECTS));

/** Country/general dialect -> its region dialects (hierarchy). */
export const DIALECT_HIERARCHY = Object.freeze(
  Object.fromEntries(
    DIALECT_IDS.filter((id) => !DIALECTS[id].parent).map((id) => [
      id,
      Object.freeze(DIALECT_IDS.filter((r) => DIALECTS[r].parent === id)),
    ]),
  ),
);

const ALIAS_INDEX = new Map();
for (const d of Object.values(DIALECTS)) {
  ALIAS_INDEX.set(d.id, d.id);
  for (const alias of d.aliases) ALIAS_INDEX.set(String(alias).toLowerCase(), d.id);
}

/**
 * Resolve a dialect name/alias (including legacy style names:
 * formal -> fusha, dialect-sa -> saudi, dialect-eg -> egyptian).
 * Returns the canonical dialect id, or null if unknown.
 */
export function resolveDialect(input) {
  if (input === undefined || input === null || input === "") return null;
  return ALIAS_INDEX.get(String(input).trim().toLowerCase()) ?? null;
}

/** Full dialect definition, or throw with the list of valid ids. */
export function getDialect(input) {
  const id = resolveDialect(input);
  if (!id) {
    throw new TypeError(
      `Unknown dialect: ${input} (expected one of: ${DIALECT_IDS.join(", ")}; ` +
      `legacy styles formal/dialect-sa/dialect-eg also work)`,
    );
  }
  return DIALECTS[id];
}

/** Prompt block describing one dialect's register, with few-shot pairs. */
export function dialectPrompt(input, { mixed = false } = {}) {
  const d = getDialect(input);
  if (d.id === "fusha") {
    return [
      "Register: clear, natural Modern Standard Arabic (فصحى) as written in professionally localized games — warm and readable, never stiff or textbook-like. UI labels use the concise forms Arab players expect (e.g. الإعدادات، متابعة، حفظ). Do not slip dialect words into the text.",
      `Grammar: pronouns ${d.profile.pronouns}; negation ${d.profile.negation}; future ${d.profile.future}; question words ${d.profile.questions}.`,
    ].join("\n");
  }
  const lines = [
    `Register: ${d.nameEn} dialect (${d.nameAr}) — dialogue and character voice must sound like real ${d.nameEn} speech, not فصحى with a dialect word sprinkled on top.`,
    mixed
      ? "MIXED MODE: dialogue, character lines, and narrative text use the dialect; menus, settings, buttons, HUD labels, and system messages stay in clear فصحى so every player understands them. Decide per string from its key/context (menu./ui./settings./hud. = فصحى; dialogue./npc./quest text = dialect)."
      : "Use the dialect for dialogue and character voice; keep very short UI labels (buttons, menus) in the widely-understood forms unless the dialect has a natural short form.",
    "Dialect profile — follow it consistently in every line:",
    `- Pronouns: ${d.profile.pronouns}`,
    `- Negation: ${d.profile.negation}`,
    `- Future/intention: ${d.profile.future}`,
    `- Question words: ${d.profile.questions}`,
    `- Signature words/particles: ${d.profile.particles}`,
    `- Spelling: ${d.profile.spelling}. Avoid Arabizi (Latin-script Arabic) entirely.`,
    "- Do not mix in markers from other dialects (e.g. Egyptian عايز in a Levantine line, Moroccan دابا in a Saudi line). One dialect, consistently.",
    "Example lines in this dialect (match this voice):",
    ...d.examples.map((e) => `- "${e.en}" -> "${e.ar}"`),
  ];
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Dialect QA: marker detection                                        */
/* ------------------------------------------------------------------ */

function normalizeForMarkers(text) {
  return ` ${String(text)
    .replace(/[\u064B-\u0652\u0670]/g, "") // diacritics
    .replace(/[إأآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\u0621-\u064A\u0671-\u06D3\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

const MARKER_OWNERS = new Map(); // normalized marker -> Set of dialect ids
for (const d of Object.values(DIALECTS)) {
  for (const marker of d.markers) {
    const key = normalizeForMarkers(marker).trim();
    if (!MARKER_OWNERS.has(key)) MARKER_OWNERS.set(key, new Set());
    MARKER_OWNERS.get(key).add(d.id);
  }
}

/**
 * Detect dialect markers in Arabic text.
 * Returns { scores: {dialectId: count}, found: [{marker, dialects}] }.
 * A marker shared by several dialects (e.g. الحين in Saudi+Gulf) scores
 * for all of them — detection is evidence, not proof.
 */
export function detectDialect(text) {
  const haystack = normalizeForMarkers(text ?? "");
  const scores = {};
  const found = [];
  for (const [marker, owners] of MARKER_OWNERS) {
    if (haystack.includes(` ${marker} `)) {
      found.push({ marker, dialects: [...owners] });
      for (const id of owners) scores[id] = (scores[id] ?? 0) + 1;
    }
  }
  return { scores, found };
}

const UI_KEY = /(^|[.\-_])(menu|ui|hud|settings|button|label|system|options?|inventory|shop)([.\-_:]|$)/i;
const DIALOGUE_KEY = /(^|[.\-_])(dialogue|dialog|npc|quest|story|cutscene|talk|chat|line)([.\-_:]|$)/i;

/** True when a key looks like a UI/system string (formal in mixed mode). */
export function isUiKey(key) {
  return UI_KEY.test(String(key ?? ""));
}

/**
 * Dialect QA flags for one translation.
 * - dialect-missing: a dialogue-length line with no marker of the
 *   requested dialect (probably plain فصحى).
 * - dialect-mismatch: markers belonging to other dialects (and not to
 *   the requested one) — wrong-dialect leakage. In fusha mode any
 *   dialect marker is a mismatch.
 * Short UI strings are exempt from dialect-missing; in mixed mode UI
 * keys are expected formal, so dialect markers there are a mismatch.
 */
export function dialectQaFlags(source, translated, options = {}) {
  const id = resolveDialect(options.dialect ?? options.style);
  if (!id || !translated || !String(translated).trim()) return [];
  const mixed = Boolean(options.mixed);
  const key = options.key;
  const { scores, found } = detectDialect(translated);
  const flags = [];
  const foreign = found.filter((f) => !f.dialects.includes(id));
  const ownScore = scores[id] ?? 0;

  if (id === "fusha" || (mixed && isUiKey(key))) {
    if (found.length) {
      flags.push({
        type: "dialect-mismatch",
        message:
          `dialect markers (${found.map((f) => f.marker).join("، ")}) in ` +
          `${id === "fusha" ? "formal فصحى" : "a UI string that should stay فصحى in mixed mode"}`,
      });
    }
    return flags;
  }

  if (foreign.length && (ownScore === 0 || foreign.length > ownScore)) {
    const foreignDialects = [...new Set(foreign.flatMap((f) => f.dialects))];
    flags.push({
      type: "dialect-mismatch",
      message:
        `markers from other dialect(s) ${foreignDialects.join("/")} ` +
        `(${foreign.map((f) => f.marker).join("، ")}) in a ${id} line`,
    });
  }

  const words = String(translated).trim().split(/\s+/).filter(Boolean).length;
  const dialogueLength = words >= 5 || DIALOGUE_KEY.test(String(key ?? ""));
  if (ownScore === 0 && dialogueLength && !isUiKey(key)) {
    flags.push({
      type: "dialect-missing",
      message:
        `no ${id} dialect markers in a dialogue-length line — ` +
        `it may have come out as plain فصحى instead of ${DIALECTS[id].nameEn}`,
    });
  }
  return flags;
}
