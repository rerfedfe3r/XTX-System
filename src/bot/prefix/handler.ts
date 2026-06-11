import { Client, Message, PermissionFlagsBits, EmbedBuilder, ChannelType, TextChannel } from "discord.js";
import { logger } from "../../lib/logger.js";
import { db, usersTable, guildSettingsTable, getOrCreateUser, getOrCreateGuildSettings, updateUserPoints, eq, and, desc } from "../utils/db.js";
import { successEmbed, errorEmbed, arkEmbed, infoEmbed } from "../utils/embeds.js";
import { ARK_RANKS, getRankForPoints, getNextRank } from "../config/ranks.js";
import { randomUUID } from "crypto";

export const PREFIX = "$";
const CREDIT = "مبرمج بواسطة يوسف سيد Elkhouly";

function isAdmin(message: Message) {
  return (message.member?.permissions.has(PermissionFlagsBits.Administrator) ?? false);
}
function isMod(message: Message) {
  return (message.member?.permissions.has(PermissionFlagsBits.ModerateMembers) ?? false) || isAdmin(message);
}

async function handleHelp(message: Message) {
  const ranksText = ARK_RANKS.map(r =>
    `${r.emoji} **${r.name}** (${r.arabicName}) — **${r.minPoints.toLocaleString()}** نقطة`
  ).join("\n");

  const embed = new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle("🦖 قائمة أوامر ARK Mobile Bot")
    .setDescription("جميع الأوامر تبدأ بـ **$**\n━━━━━━━━━━━━━━━━━━━━")
    .addFields(
      {
        name: "⭐ النقاط والرتب",
        value: [
          "`$نقاط [@مستخدم]` — عرض النقاط والرتبة",
          "`$ليدر-نقاط` — ليدر بورد النقاط",
          "`$الرتب` — كل الرتب ومتطلباتها",
          "`$ترقية @مستخدم [نقاط] [سبب]` — إعطاء نقاط (أدمن)",
          "`$سحب-نقاط @مستخدم [نقاط] [سبب]` — سحب نقاط (أدمن)",
        ].join("\n"),
        inline: false,
      },
      {
        name: "💰 الإيكونومي والبنك",
        value: [
          "`$رصيد [@مستخدم]` — عرض الرصيد",
          "`$إيداع [مبلغ]` — إيداع في البنك",
          "`$سحب [مبلغ]` — سحب من البنك",
          "`$تحويل @مستخدم [مبلغ]` — تحويل عملة",
          "`$يومي` — مكافأة يومية",
          "`$ليدر-رصيد` — أغنى اللاعبين",
        ].join("\n"),
        inline: false,
      },
      {
        name: "🎮 الألعاب",
        value: [
          "`$عملة [مبلغ] [نقش/كتابة]` — رمي عملة",
          "`$نرد [مبلغ]` — لعبة النرد",
          "`$سلوتس [مبلغ]` — السلوتس 🎰",
          "`$حجر-ورقة-مقص [مبلغ] [اختيار]` — RPS",
          "`$سؤال` — سؤال ARK تريفيا",
        ].join("\n"),
        inline: false,
      },
      {
        name: "🎫 التيكيت",
        value: [
          "`$تيكيت-لوحة` — إرسال لوحة التيكيت (أدمن)",
          "`$تيكيت-إعداد [#قناة-لوق] [@رتبة-ستاف]` — إعداد (أدمن)",
          "`$إغلاق` — إغلاق التيكيت",
          "`$استلام` — استلام التيكيت",
        ].join("\n"),
        inline: false,
      },
      {
        name: "🛡️ الإدارة",
        value: [
          "`$باند @مستخدم [سبب]` — باند",
          "`$كيك @مستخدم [سبب]` — كيك",
          "`$ميوت @مستخدم [دقائق] [سبب]` — ميوت",
          "`$رفع-ميوت @مستخدم` — رفع الميوت",
          "`$تحذير @مستخدم [سبب]` — تحذير",
          "`$تحذيرات @مستخدم` — عرض التحذيرات",
          "`$مسح-تحذيرات @مستخدم` — مسح التحذيرات",
          "`$مسح [عدد]` — مسح رسائل (1-100)",
          "`$قفل [سبب]` — قفل القناة",
          "`$فتح` — فتح القناة",
          "`$بطيء [ثواني]` — سلو-مود (0=إلغاء)",
          "`$معلومات [@مستخدم]` — معلومات مستخدم",
          "`$سيرفر` — معلومات السيرفر",
        ].join("\n"),
        inline: false,
      },
      {
        name: "📢 أوامر البوت",
        value: [
          "`$قول [رسالة]` — البوت يرسل رسالة عادية",
          "`$قول-embed [عنوان] | [رسالة]` — البوت يرسل embed",
          "`$مودلوق-إعداد [#قناة] [@رتبة]` — إعداد لوق السيرفر (أدمن)",
          "`$مساعدة` — هذه القائمة",
        ].join("\n"),
        inline: false,
      },
    )
    .addFields({
      name: "🦖 رتب ARK Mobile (16 رتبة)",
      value: ranksText,
      inline: false,
    })
    .setFooter({ text: `${CREDIT} • ${PREFIX}مساعدة` })
    .setTimestamp();

  await message.channel.send({ embeds: [embed] });
}

async function handleRanks(message: Message) {
  const lines = ARK_RANKS.map(r =>
    `${r.emoji} **${r.name}** *(${r.arabicName})* — **${r.minPoints.toLocaleString()}** نقطة\n↳ ${r.description}`
  ).join("\n\n");

  const embed = new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle("🦖 جميع رتب ARK Mobile")
    .setDescription(lines)
    .setFooter({ text: `${CREDIT} • إجمالي الرتب: ${ARK_RANKS.length}` })
    .setTimestamp();

  await message.channel.send({ embeds: [embed] });
}

async function handleSay(message: Message, args: string[]) {
  if (!isAdmin(message)) {
    return message.reply({ embeds: [errorEmbed("صلاحيات", "هذا الأمر للأدمن فقط!")] });
  }
  await message.delete().catch(() => {});
  const text = args.join(" ");
  if (!text) return message.channel.send({ embeds: [errorEmbed("خطأ", "اكتب الرسالة!")] });
  await message.channel.send(text);
}

async function handleSayEmbed(message: Message, args: string[]) {
  if (!isAdmin(message)) {
    return message.reply({ embeds: [errorEmbed("صلاحيات", "هذا الأمر للأدمن فقط!")] });
  }
  await message.delete().catch(() => {});
  const full = args.join(" ");
  const parts = full.split("|");
  const title = parts[0]?.trim() ?? "إعلان";
  const desc = parts[1]?.trim() ?? parts[0]?.trim() ?? "رسالة من الإدارة";
  const embed = new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle(title)
    .setDescription(desc)
    .setFooter({ text: CREDIT })
    .setTimestamp();
  await message.channel.send({ embeds: [embed] });
}

async function handleModLogSetup(message: Message, args: string[]) {
  if (!isAdmin(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "أدمن فقط!")] });
  const channelMention = message.mentions.channels.first();
  const roleMention = message.mentions.roles.first();
  if (!channelMention) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر القناة! مثال: `$مودلوق-إعداد #لوق @ستاف`")] });

  const settings = await getOrCreateGuildSettings(message.guild!.id);
  await db.update(guildSettingsTable).set({
    modLogChannelId: channelMention.id,
    modLogViewRoleId: roleMention?.id ?? settings.modLogViewRoleId,
    updatedAt: new Date(),
  }).where(eq(guildSettingsTable.guildId, message.guild!.id));

  // Lock the log channel — nobody can send except the bot
  const logCh = message.guild!.channels.cache.get(channelMention.id) as TextChannel;
  if (logCh) {
    try {
      const overwrites: any[] = [
        { id: message.guild!.id, deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AddReactions], allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] },
      ];
      if (roleMention) {
        overwrites.push({ id: roleMention.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] });
      }
      // Hide from everyone except allowed role
      if (roleMention) {
        overwrites[0] = { id: message.guild!.id, deny: [PermissionFlagsBits.ViewChannel] };
        overwrites.push({ id: roleMention.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] });
      }
      await logCh.permissionOverwrites.set(overwrites);
    } catch {}
  }

  return message.reply({ embeds: [successEmbed("تم إعداد الـ Mod-Log", `📋 قناة اللوق: ${channelMention}\n${roleMention ? `👀 الرتبة التي ترى اللوق: ${roleMention}\n` : ""}🔒 لا أحد يستطيع الإرسال في القناة`)] });
}

async function handleLock(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const reason = args.join(" ") || "لا يوجد سبب";
  const ch = message.channel as TextChannel;
  try {
    await ch.permissionOverwrites.edit(message.guild!.id, { SendMessages: false });
    await message.channel.send({ embeds: [successEmbed("🔒 قناة مقفولة", `تم قفل القناة بواسطة ${message.author}\n**السبب:** ${reason}`)] });
  } catch {
    await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع قفل القناة!")] });
  }
}

async function handleUnlock(message: Message) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  try {
    await (message.channel as TextChannel).permissionOverwrites.edit(message.guild!.id, { SendMessages: null });
    await message.channel.send({ embeds: [successEmbed("🔓 قناة مفتوحة", `تم فتح القناة بواسطة ${message.author}`)] });
  } catch {
    await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع فتح القناة!")] });
  }
}

async function handleSlowmode(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const secs = parseInt(args[0] ?? "0");
  if (isNaN(secs) || secs < 0 || secs > 21600) return message.reply({ embeds: [errorEmbed("خطأ", "اكتب عدد ثواني صحيح (0-21600)!")] });
  try {
    await (message.channel as TextChannel).setRateLimitPerUser(secs);
    if (secs === 0) {
      await message.reply({ embeds: [successEmbed("✅ إلغاء السلو-مود", "تم إلغاء السلو-مود")] });
    } else {
      await message.reply({ embeds: [successEmbed("🐢 سلو-مود مُفعّل", `تم تفعيل السلو-مود: **${secs}** ثانية`)] });
    }
  } catch {
    await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع تعديل السلو-مود!")] });
  }
}

async function handleClear(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const amount = parseInt(args[0] ?? "0");
  if (isNaN(amount) || amount < 1 || amount > 100) return message.reply({ embeds: [errorEmbed("خطأ", "اكتب عدد من 1 إلى 100!")] });
  await message.delete().catch(() => {});
  try {
    const msgs = await message.channel.messages.fetch({ limit: amount });
    await (message.channel as TextChannel).bulkDelete(msgs, true);
    const reply = await message.channel.send({ embeds: [successEmbed("🧹 تم المسح", `تم مسح **${msgs.size}** رسالة!`)] });
    setTimeout(() => reply.delete().catch(() => {}), 3000);
  } catch {
    message.channel.send({ embeds: [errorEmbed("خطأ", "لم أستطع مسح الرسائل!")] });
  }
}

async function handleBan(message: Message, args: string[]) {
  if (!isAdmin(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "أدمن فقط!")] });
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const reason = args.slice(1).join(" ") || "لا يوجد سبب";
  try {
    await message.guild!.members.ban(target.id, { reason });
    await message.reply({ embeds: [successEmbed("🔨 باند", `تم باند **${target.username}**\nالسبب: ${reason}`)] });
  } catch { await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع باند هذا المستخدم!")] }); }
}

async function handleKick(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const target = message.mentions.members?.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const reason = args.slice(1).join(" ") || "لا يوجد سبب";
  try {
    await target.kick(reason);
    await message.reply({ embeds: [successEmbed("👢 كيك", `تم طرد **${target.user.username}**\nالسبب: ${reason}`)] });
  } catch { await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع طرد هذا المستخدم!")] }); }
}

async function handleMute(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const target = message.mentions.members?.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const mins = parseInt(args[1] ?? "10");
  const reason = args.slice(2).join(" ") || "لا يوجد سبب";
  try {
    await target.timeout(mins * 60 * 1000, reason);
    await message.reply({ embeds: [successEmbed("🔇 ميوت", `تم ميوت **${target.user.username}** لمدة **${mins}** دقيقة\nالسبب: ${reason}`)] });
  } catch { await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع ميوت هذا المستخدم!")] }); }
}

async function handleUnmute(message: Message) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const target = message.mentions.members?.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  try {
    await target.timeout(null);
    await message.reply({ embeds: [successEmbed("🔊 رُفع الميوت", `تم رفع الميوت عن **${target.user.username}**`)] });
  } catch { await message.reply({ embeds: [errorEmbed("خطأ", "لم أستطع رفع الميوت!")] }); }
}

async function handleWarn(message: Message, args: string[]) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const reason = args.slice(1).join(" ");
  if (!reason) return message.reply({ embeds: [errorEmbed("خطأ", "اكتب سبب التحذير!")] });
  const { warningsTable } = await import("../utils/db.js");
  await db.insert(warningsTable).values({
    id: randomUUID(), guildId: message.guild!.id, userId: target.id,
    username: target.username, moderatorId: message.author.id,
    moderatorName: message.author.username, reason,
  });
  const count = await db.select().from(warningsTable).where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, message.guild!.id)));
  await message.reply({ embeds: [successEmbed("⚠️ تحذير", `تم تحذير **${target.username}**\nالسبب: ${reason}\nإجمالي التحذيرات: **${count.length}**`)] });
}

async function handleGivePoints(message: Message, args: string[]) {
  if (!isAdmin(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "أدمن فقط!")] });
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const amount = parseInt(args[1] ?? "0");
  if (isNaN(amount) || amount <= 0) return message.reply({ embeds: [errorEmbed("خطأ", "اكتب عدد نقاط صحيح!")] });
  const reason = args.slice(2).join(" ") || "لا يوجد سبب";
  const { newPoints, newRank, oldRank } = await updateUserPoints(target.id, message.guild!.id, amount);
  const rankChanged = newRank.name !== oldRank.name;
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle("⭐ تمت إضافة نقاط")
    .setDescription(`**المستخدم:** ${target}\n**النقاط:** +${amount} ⭐\n**النقاط الحالية:** ${newPoints.toLocaleString()}\n**السبب:** ${reason}`)
    .addFields({ name: "الرتبة الحالية", value: `${newRank.emoji} **${newRank.name}**`, inline: true })
    .setFooter({ text: CREDIT }).setTimestamp();
  await message.reply({ embeds: [embed] });
  if (rankChanged) {
    await message.channel.send({ content: `🎉 مبروك ${target}! ترقيت من **${oldRank.emoji} ${oldRank.name}** إلى **${newRank.emoji} ${newRank.name}**! 🏆` });
  }
}

async function handleRemovePoints(message: Message, args: string[]) {
  if (!isAdmin(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "أدمن فقط!")] });
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const amount = parseInt(args[1] ?? "0");
  if (isNaN(amount) || amount <= 0) return message.reply({ embeds: [errorEmbed("خطأ", "اكتب عدد نقاط صحيح!")] });
  const reason = args.slice(2).join(" ") || "لا يوجد سبب";
  const { newPoints, newRank } = await updateUserPoints(target.id, message.guild!.id, -amount);
  await message.reply({ embeds: [successEmbed("📉 تم سحب نقاط", `**المستخدم:** ${target}\n**النقاط:** -${amount} ⭐\n**النقاط الحالية:** ${newPoints.toLocaleString()}\n**السبب:** ${reason}\n**الرتبة:** ${newRank.emoji} ${newRank.name}`)] });
}

async function handleBalance(message: Message) {
  const target = message.mentions.users.first() ?? message.author;
  const user = await getOrCreateUser(target.id, target.username, message.guild!.id);
  const rank = getRankForPoints(user.points);
  const embed = new EmbedBuilder()
    .setColor(0xFFD700)
    .setTitle(`💰 رصيد ${target.username}`)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: "👛 المحفظة", value: `**${user.balance.toLocaleString()}** 🪙`, inline: true },
      { name: "🏦 البنك", value: `**${user.bank.toLocaleString()}** 🪙`, inline: true },
      { name: "💎 الإجمالي", value: `**${(user.balance + user.bank).toLocaleString()}** 🪙`, inline: true },
      { name: `${rank.emoji} الرتبة`, value: `**${rank.name}**`, inline: true },
      { name: "⭐ النقاط", value: `**${user.points.toLocaleString()}**`, inline: true },
    )
    .setFooter({ text: CREDIT }).setTimestamp();
  await message.reply({ embeds: [embed] });
}

async function handlePoints(message: Message) {
  const target = message.mentions.users.first() ?? message.author;
  const user = await getOrCreateUser(target.id, target.username, message.guild!.id);
  const rank = getRankForPoints(user.points);
  const nextRank = getNextRank(user.points);
  const progress = nextRank ? Math.floor(((user.points - rank.minPoints) / (nextRank.minPoints - rank.minPoints)) * 10) : 10;
  const bar = "█".repeat(progress) + "░".repeat(10 - progress);
  const embed = new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle(`${rank.emoji} ملف ${target.username}`)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: "⭐ النقاط", value: `**${user.points.toLocaleString()}**`, inline: true },
      { name: `${rank.emoji} الرتبة`, value: `**${rank.name}** *(${rank.arabicName})*`, inline: true },
      { name: "📈 التقدم", value: nextRank ? `\`[${bar}]\` → **${nextRank.emoji} ${nextRank.name}**` : "**MAX RANK** 🏆", inline: false },
    )
    .setFooter({ text: CREDIT }).setTimestamp();
  await message.reply({ embeds: [embed] });
}

async function handleLeaderboardPoints(message: Message) {
  const top = await db.select().from(usersTable).where(eq(usersTable.guildId, message.guild!.id)).orderBy(desc(usersTable.points)).limit(10);
  if (!top.length) return message.reply({ embeds: [errorEmbed("فارغ", "لا يوجد أحد بعد!")] });
  const medals = ["🥇", "🥈", "🥉"];
  const lines = top.map((u, i) => { const r = getRankForPoints(u.points); return `${medals[i] ?? `**${i + 1}.**`} **${u.username}** ${r.emoji} — **${u.points.toLocaleString()}** ⭐`; }).join("\n");
  await message.reply({ embeds: [arkEmbed("🏆 ليدر بورد النقاط", lines)] });
}

async function handleLeaderboardBalance(message: Message) {
  const top = await db.select().from(usersTable).where(eq(usersTable.guildId, message.guild!.id)).orderBy(desc(usersTable.bank)).limit(10);
  if (!top.length) return message.reply({ embeds: [errorEmbed("فارغ", "لا يوجد أحد بعد!")] });
  const medals = ["🥇", "🥈", "🥉"];
  const lines = top.map((u, i) => `${medals[i] ?? `**${i + 1}.**`} **${u.username}** — ${(u.balance + u.bank).toLocaleString()} 🪙`).join("\n");
  await message.reply({ embeds: [arkEmbed("🏆 أغنى اللاعبين", lines)] });
}

async function handleUserInfo(message: Message) {
  const target = message.mentions.members?.first() ?? message.member!;
  const { warningsTable } = await import("../utils/db.js");
  const user = await getOrCreateUser(target.user.id, target.user.username, message.guild!.id);
  const warns = await db.select().from(warningsTable).where(and(eq(warningsTable.userId, target.user.id), eq(warningsTable.guildId, message.guild!.id)));
  const rank = getRankForPoints(user.points);
  const embed = new EmbedBuilder()
    .setColor(0x5865F2).setTitle(`👤 معلومات ${target.user.username}`).setThumbnail(target.user.displayAvatarURL())
    .addFields(
      { name: "🆔 الـ ID", value: target.user.id, inline: true },
      { name: "📅 الانضمام", value: target.joinedAt ? `<t:${Math.floor(target.joinedAt.getTime() / 1000)}:R>` : "؟", inline: true },
      { name: "🎂 الحساب", value: `<t:${Math.floor(target.user.createdAt.getTime() / 1000)}:R>`, inline: true },
      { name: "⭐ النقاط", value: `${user.points.toLocaleString()}`, inline: true },
      { name: `${rank.emoji} الرتبة`, value: rank.name, inline: true },
      { name: "⚠️ التحذيرات", value: `${warns.length}`, inline: true },
    )
    .setFooter({ text: CREDIT }).setTimestamp();
  await message.reply({ embeds: [embed] });
}

async function handleServerInfo(message: Message) {
  const g = message.guild!;
  const embed = new EmbedBuilder()
    .setColor(0xFF8C00).setTitle(`🦖 معلومات ${g.name}`).setThumbnail(g.iconURL() ?? "")
    .addFields(
      { name: "🆔 ID", value: g.id, inline: true },
      { name: "👑 الأونر", value: `<@${g.ownerId}>`, inline: true },
      { name: "📅 الإنشاء", value: `<t:${Math.floor(g.createdAt.getTime() / 1000)}:R>`, inline: true },
      { name: "👥 الأعضاء", value: `${g.memberCount.toLocaleString()}`, inline: true },
      { name: "💬 القنوات", value: `${g.channels.cache.size}`, inline: true },
      { name: "🎭 الرتب", value: `${g.roles.cache.size}`, inline: true },
    )
    .setFooter({ text: CREDIT }).setTimestamp();
  await message.reply({ embeds: [embed] });
}

// ─── Main Command Router ───
export async function handlePrefixCommand(message: Message) {
  if (!message.content.startsWith(PREFIX) || message.author.bot || !message.guild) return;
  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const cmd = args.shift()!.toLowerCase();

  try {
    switch (cmd) {
      case "مساعدة": case "help": return await handleHelp(message);
      case "الرتب": case "رتب": return await handleRanks(message);
      case "قول": return await handleSay(message, args);
      case "قول-embed": case "قول_embed": return await handleSayEmbed(message, args);
      case "مودلوق-إعداد": case "مودلوق": return await handleModLogSetup(message, args);
      case "قفل": return await handleLock(message, args);
      case "فتح": return await handleUnlock(message);
      case "بطيء": case "سلومود": return await handleSlowmode(message, args);
      case "مسح": case "كلير": return await handleClear(message, args);
      case "باند": return await handleBan(message, args);
      case "كيك": return await handleKick(message, args);
      case "ميوت": return await handleMute(message, args);
      case "رفع-ميوت": case "رفع_ميوت": return await handleUnmute(message);
      case "تحذير": return await handleWarn(message, args);
      case "تحذيرات": return await handleWarnList(message);
      case "مسح-تحذيرات": case "مسح_تحذيرات": return await handleClearWarns(message);
      case "ترقية": case "نقاط-اعطاء": return await handleGivePoints(message, args);
      case "سحب-نقاط": case "سحب_نقاط": return await handleRemovePoints(message, args);
      case "رصيد": return await handleBalance(message);
      case "نقاط": return await handlePoints(message);
      case "ليدر-نقاط": case "ليدر_نقاط": return await handleLeaderboardPoints(message);
      case "ليدر-رصيد": case "ليدر_رصيد": return await handleLeaderboardBalance(message);
      case "معلومات": return await handleUserInfo(message);
      case "سيرفر": return await handleServerInfo(message);
    }
  } catch (err) {
    logger.error({ err, cmd }, "Error in prefix command");
    message.reply({ embeds: [errorEmbed("خطأ", "حدث خطأ أثناء تنفيذ الأمر!")] }).catch(() => {});
  }
}

async function handleWarnList(message: Message) {
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const { warningsTable } = await import("../utils/db.js");
  const warns = await db.select().from(warningsTable).where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, message.guild!.id))).orderBy(desc(warningsTable.createdAt));
  if (!warns.length) return message.reply({ embeds: [successEmbed("✅ نظيف", `**${target.username}** ليس لديه تحذيرات!`)] });
  const lines = warns.map((w, i) => `**${i + 1}.** ${w.reason} — بواسطة ${w.moderatorName}`).join("\n");
  await message.reply({ embeds: [arkEmbed(`⚠️ تحذيرات ${target.username} (${warns.length})`, lines)] });
}

async function handleClearWarns(message: Message) {
  if (!isMod(message)) return message.reply({ embeds: [errorEmbed("صلاحيات", "مودريتور فقط!")] });
  const target = message.mentions.users.first();
  if (!target) return message.reply({ embeds: [errorEmbed("خطأ", "اذكر المستخدم!")] });
  const { warningsTable } = await import("../utils/db.js");
  await db.delete(warningsTable).where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, message.guild!.id)));
  await message.reply({ embeds: [successEmbed("🧹 مسح التحذيرات", `تم مسح تحذيرات **${target.username}**`)] });
}
