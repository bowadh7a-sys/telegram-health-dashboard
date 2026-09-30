<div dir="rtl" lang="ar">

# إعداد النسخة العربية

هذا الدليل للنسخة المستضافة على Cloudflare. بعد النشر، يعمل البوت دون بقاء جهازك مفتوحًا. تحتاج Node.js 24 أو أحدث، وحساب Cloudflare، وبوت تيليجرام جديد، ومفتاح Gemini للمحادثة وتقدير الطعام.

ابدأ ببوت وقاعدة بيانات جديدين. أمثلة السعرات والمكملات للتوضيح، وليست توصية غذائية أو وصفة.

## 1. تجهيز المشروع

</div>

```sh
npm ci
npm run assets
npm run localize
npx wrangler login
```

<div dir="rtl" lang="ar">

عدّل `worker/config.js`: المنطقة الزمنية `timezone`، والسعرات `calories`، والبروتين `protein`، وحد الدهون `fat`، والمكملات `supplements` واختصاراتها `supplementAliases`. استخدم منطقة IANA مثل `Asia/Kuwait`. اخترها قبل التسجيل؛ تغييرها لاحقًا لا ينقل أوقات السجلات القديمة تلقائيًا.

يمكن كتابة أسماء المكملات بالعربية. يجب أن يشير كل اختصار إلى اسم موجود في القائمة. اترك أهداف الوزن والعضلات `null` إذا لم تستخدمها. أبقِ `aiRecordContextEnabled` و`medicalDocumentAIEnabled` و`remindersEnabled` و`weeklyReviewEnabled` بقيمة `false` في البداية.

الملف `wrangler.ar.toml` يشغّل العامل العربي. أسماء الربط `HEALTH_DB` و`HEALTH_KV` ثابتة؛ غيّر أسماء مواردك عند الحاجة.

## 2. إنشاء التخزين

</div>

```sh
npx wrangler d1 create personal-health-ar
npx wrangler kv namespace create HEALTH_KV --config wrangler.ar.toml
```

<div dir="rtl" lang="ar">

ضع معرّفات الموارد التي تظهر في أماكنها داخل `wrangler.ar.toml`، ثم أنشئ الجداول الفارغة:

</div>

```sh
npx wrangler d1 execute personal-health-ar --config wrangler.ar.toml --remote --file=schema.sql
```

<div dir="rtl" lang="ar">

المخطط لتثبيت جديد، وليس لترقية قاعدة موجودة. لا يحتوي على سجلات شخصية أو بيانات العرض التجريبي.

## 3. البوت والأسرار

أنشئ البوت عبر **@BotFather**، وأرسل إليه `/start`. احصل على معرّف محادثتك الخاصة الرقمي عبر طريقة `getUpdates` الرسمية للبوت الجديد الذي لا يملك webhook. لا تنشر رابطًا يحتوي على رمز البوت ولا تحذف webhook قائمًا للحصول على المعرّف.

ولّد كلمات مستقلة وعشوائية للوحة والجلسة والـwebhook، مثل ناتج `openssl rand -hex 32`. احفظها في مدير كلمات المرور. الأوامر التالية تطلب القيم دون كتابتها في سجل أوامر الطرفية:

</div>

```sh
npx wrangler secret put DASHBOARD_TOKEN --config wrangler.ar.toml
npx wrangler secret put SESSION_SECRET --config wrangler.ar.toml
npx wrangler secret put TELEGRAM_BOT_TOKEN --config wrangler.ar.toml
npx wrangler secret put TELEGRAM_CHAT_ID --config wrangler.ar.toml
npx wrangler secret put TG_WEBHOOK_SECRET --config wrangler.ar.toml
npx wrangler secret put GEMINI_API_KEY --config wrangler.ar.toml
```

<div dir="rtl" lang="ar">

استخدم معرّف مالك واحد لمحادثة خاصة. سر webhook يقبل الحروف اللاتينية والأرقام والشرطة والشرطة السفلية. مفتاح Gemini من Google AI Studio؛ تحقّق من توفر النموذج المحدد في `worker/config.js` وحصته لحسابك. لا تُفعّل الدفع اعتمادًا على افتراض أن جميع الطلبات مجانية.

## 4. الاختبار ثم النشر

</div>

```sh
npm run check
npm test
npm run check:ar
npm run build:ar
npm run deploy:ar
```

<div dir="rtl" lang="ar">

افتح عنوان `workers.dev` الناتج وسجّل الدخول بكلمة `DASHBOARD_TOKEN`. تحقّق أن `/health` يعيد `{"status":"ok"}` وأن `/api/data` يعيد 401 قبل تسجيل الدخول. يجب أن تكون السجلات فارغة والواجهة عربية.

انسخ `.env.example` إلى `.env`، وأدخل رمز البوت وسر webhook نفسه وعنوان `WORKER_URL` المنشور. الملف مستثنى من Git. لا تضع الأسرار في ملفات الإعداد أو الصور.

</div>

```sh
npm run webhook
```

<div dir="rtl" lang="ar">

هذا الأمر يغيّر جهة استقبال رسائل البوت المحدد. استخدمه فقط لبوتك الجديد. جرّب `/help` و`/today`، ووجبة تجريبية، ومكملًا من قائمتك، و`/workout أرجل`، ثم `/vacation` وأجب مثلًا `٣ إلى ٦ سبتمبر ٢٠٢٧`. احذف سجلات التجربة بعد التحقق.

## الاستخدام اليومي

- الطعام: `/meal دجاج ٢٠٠ غ وأرز ١٥٠ غ`، أو صورة مع `/meal`. راجع التقدير قبل الاعتماد عليه.
- التصحيح: `/fix` مع الوصف الجديد. `/delete ٢` يحذف الوجبة الثانية من قائمة اليوم، و`/undo` يتراجع عن الإجراء المدعوم خلال 10 دقائق.
- الحفظ: `/save غداء`، ثم `/meal غداء` في المرات التالية.
- المكملات: اكتب اسم مكمل مُعدّ، أو `/supp` متبوعًا بالاسم. السؤال عن المكمل لا يغيّر حالته.
- الإجازة: `/vacation` ثم البداية والنهاية. كلا اليومين مشمولان. `/cancel` يلغي الإدخال.
- السجلات الطبية: أدخلها يدويًا من «إدارة السجلات». قراءة صورها بالذكاء الاصطناعي معطّلة افتراضيًا.

الصيام تقدير من الأوقات المسجلة بين يومين متتاليين، ويشمل علامات الوجبات خارج الخطة. نقص السجلات قد يمنع التقدير أو يبالغ في مدته. صحّح أوقات الوجبات من صفحة الإدارة؛ ليس الأطول أفضل بالضرورة.

## الأجهزة والتذكيرات والنسخ الاحتياطي

ابدأ بـ`trackerProvider: "manual"`. راجع [ربط الأجهزة](docs/TRACKERS.ar.md) قبل تفعيل Garmin أو واجهة الاستيراد.

لتفعيل الأعمال المجدولة، أزل تعليق كتلة `triggers` في `wrangler.ar.toml` وفعّل الخيارات المطلوبة في الإعداد، ثم أعد النشر. التذكير اليومي الساعة 22:00 بتوقيتك، والمراجعة الأسبوعية الأحد 22:00. الإجازة تمنع التذكيرات. تحقّق من وصول رسالة فعلية؛ تشغيل الجدولة وحده لا يثبت التسليم.

لتجربة أهداف مؤقتة، أضف المتغيرات الخمسة الموجودة في [الدليل الإنجليزي](SETUP.md) إلى `wrangler.ar.toml`: بداية الفترة ونهايتها والسعرات والبروتين وحد الدهون. يعود الهدف الأساسي تلقائيًا بعد النهاية.

صدّر التغذية والتمارين بصيغة CSV من اللوحة. النسخة الكاملة لقاعدة البيانات تحتاج تصدير D1. احتفظ بها في مكان خاص. حذف سجل من اللوحة لا يمسح نسخة الرسالة من تيليجرام أو سجل المزوّد. تغيير `SESSION_SECRET` ينهي الجلسات الحالية.

للتطوير المحلي استخدم `.dev.vars` المستثنى من Git مع `npm run dev:ar` وقاعدة محلية منفصلة. للمعاينة دون أسرار استخدم `npm run demo:ar`.

</div>
