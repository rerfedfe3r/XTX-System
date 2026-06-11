# ARK Mobile Discord Bot

بوت ديسكورد متكامل مخصص لسيرفرات ARK Mobile — يشمل نظام تيكيت، ألعاب، بنك، نقاط ورتب.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — تشغيل السيرفر + البوت (بورت 5000)
- `pnpm run typecheck` — فحص الأنواع لجميع الباكدجات
- `pnpm run build` — بناء جميع الباكدجات
- `pnpm --filter @workspace/db run push` — دفع تغييرات قاعدة البيانات
- Required env: `DATABASE_URL`, `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Bot: discord.js v14
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/src/bot/` — كود البوت الرئيسي
- `artifacts/api-server/src/bot/commands/` — أوامر السلاش
- `artifacts/api-server/src/bot/config/ranks.ts` — رتب ARK Mobile
- `artifacts/api-server/src/bot/utils/` — هيلبرز
- `lib/db/src/schema/` — مخططات قاعدة البيانات

## أوامر البوت

### 🎫 التيكيت
- `/ticket panel` — إرسال لوحة فتح التيكيت (أدمن)
- `/ticket setup` — إعداد قناة اللوق ورتبة الستاف (أدمن)
- `/ticket close` — إغلاق التيكيت الحالي
- `/ticket claim` — استلام التيكيت

### ⭐ النقاط والرتب
- `/points give @user amount` — إعطاء نقاط (أدمن/أونر)
- `/points remove @user amount` — سحب نقاط (أدمن/أونر)
- `/points profile` — عرض الملف الشخصي
- `/points leaderboard` — ليدر بورد النقاط
- `/points ranks` — عرض جميع رتب ARK

### 💰 الإيكونومي
- `/economy balance` — عرض الرصيد
- `/economy deposit amount` — إيداع في البنك
- `/economy withdraw amount` — سحب من البنك
- `/economy transfer @user amount` — تحويل عملة
- `/economy daily` — مكافأة يومية
- `/economy leaderboard` — أغنى اللاعبين

### 🎮 الألعاب
- `/games coinflip amount heads/tails` — رمي عملة
- `/games dice amount` — لعبة النرد
- `/games slots amount` — السلوتس
- `/games rps amount choice` — ورقة حجر مقص
- `/games trivia` — أسئلة ARK

### 🛡️ الإدارة
- `/mod ban @user reason` — باند
- `/mod kick @user reason` — كيك
- `/mod mute @user duration reason` — ميوت (تايم اوت)
- `/mod unmute @user` — إلغاء الميوت
- `/mod warn @user reason` — تحذير
- `/mod warnings @user` — عرض التحذيرات
- `/mod clearwarns @user` — مسح التحذيرات
- `/mod clear amount` — مسح رسائل
- `/mod userinfo` — معلومات مستخدم
- `/mod serverinfo` — معلومات السيرفر

## رتب ARK Mobile (9 رتب)

| الرتبة | النقاط |
|--------|--------|
| 🪨 Survivor | 0 |
| 🦖 Tamed Fighter | 100 |
| ⚔️ Tribe Member | 300 |
| 🐉 Dino Rider | 600 |
| 🏹 Alpha Hunter | 1,000 |
| 🛡️ Tribe Officer | 1,500 |
| 👑 Tribe Leader | 2,500 |
| ⚡ ARK Legend | 5,000 |
| ✨ Ascended | 10,000 |

## Architecture decisions

- البوت يعمل داخل نفس سيرفر Express بدل عملية منفصلة
- النقاط تُعطى يدوياً من الأدمن فقط بناءً على الإنجازات
- الإيكونومي منفصل عن النقاط (العملة للألعاب، النقاط للرتب)
- التيكيت يُنشئ قناة مخصصة لكل يوزر مع صلاحيات
- الكولداون للألعاب in-memory (يُعاد عند ريستارت)

## Gotchas

- بعد أي تغيير: `pnpm --filter @workspace/api-server run build` ثم ريستارت الووركفلو
- الأوامر تُسجل globally عند بدء البوت (قد تأخذ ساعة للظهور)
- لتسجيل الأوامر على سيرفر معين بسرعة: أضف GUILD_ID لتسريع التسجيل
