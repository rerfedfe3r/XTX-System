import {
  SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits,
  EmbedBuilder, GuildMember
} from "discord.js";
import { db, warningsTable, getOrCreateUser, eq, and, desc } from "../utils/db.js";
import { successEmbed, errorEmbed, arkEmbed } from "../utils/embeds.js";
import { randomUUID } from "crypto";

export const data = new SlashCommandBuilder()
  .setName("mod")
  .setDescription("أوامر الإدارة والمودريشن")
  .addSubcommand(sub =>
    sub.setName("ban").setDescription("باند مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName("kick").setDescription("طرد مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName("mute").setDescription("ميوت مستخدم (timeout)")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addIntegerOption(o => o.setName("duration").setDescription("المدة بالدقائق").setRequired(true).setMinValue(1).setMaxValue(40320))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName("unmute").setDescription("إلغاء الميوت")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
  )
  .addSubcommand(sub =>
    sub.setName("warn").setDescription("تحذير مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(true))
  )
  .addSubcommand(sub =>
    sub.setName("warnings").setDescription("شوف تحذيرات مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
  )
  .addSubcommand(sub =>
    sub.setName("clearwarns").setDescription("امسح تحذيرات مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
  )
  .addSubcommand(sub =>
    sub.setName("clear").setDescription("مسح رسائل")
      .addIntegerOption(o => o.setName("amount").setDescription("عدد الرسائل (1-100)").setRequired(true).setMinValue(1).setMaxValue(100))
  )
  .addSubcommand(sub =>
    sub.setName("userinfo").setDescription("معلومات مستخدم")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(false))
  )
  .addSubcommand(sub => sub.setName("serverinfo").setDescription("معلومات السيرفر"));

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const guild = interaction.guild!;

  if (["ban", "kick", "mute", "unmute", "clearwarns", "clear"].includes(sub)) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers) &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [errorEmbed("صلاحيات", "ليس لديك صلاحية لهذا الأمر!")], ephemeral: true });
    }
  }

  if (sub === "ban") {
    const target = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason") ?? "بدون سبب";
    try {
      await guild.members.ban(target.id, { reason });
      return interaction.reply({ embeds: [successEmbed("🔨 باند", `تم باند **${target.username}**\nالسبب: ${reason}`)] });
    } catch {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "لم أستطع باند هذا المستخدم!")], ephemeral: true });
    }
  }

  if (sub === "kick") {
    const target = interaction.options.getMember("user") as GuildMember | null;
    const reason = interaction.options.getString("reason") ?? "بدون سبب";
    if (!target) return interaction.reply({ embeds: [errorEmbed("خطأ", "المستخدم غير موجود في السيرفر!")], ephemeral: true });
    try {
      await target.kick(reason);
      return interaction.reply({ embeds: [successEmbed("👢 كيك", `تم طرد **${target.user.username}**\nالسبب: ${reason}`)] });
    } catch {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "لم أستطع طرد هذا المستخدم!")], ephemeral: true });
    }
  }

  if (sub === "mute") {
    const target = interaction.options.getMember("user") as GuildMember | null;
    const duration = interaction.options.getInteger("duration", true);
    const reason = interaction.options.getString("reason") ?? "بدون سبب";
    if (!target) return interaction.reply({ embeds: [errorEmbed("خطأ", "المستخدم غير موجود!")], ephemeral: true });
    try {
      await target.timeout(duration * 60 * 1000, reason);
      return interaction.reply({ embeds: [successEmbed("🔇 ميوت", `تم ميوت **${target.user.username}** لمدة **${duration}** دقيقة\nالسبب: ${reason}`)] });
    } catch {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "لم أستطع ميوت هذا المستخدم!")], ephemeral: true });
    }
  }

  if (sub === "unmute") {
    const target = interaction.options.getMember("user") as GuildMember | null;
    if (!target) return interaction.reply({ embeds: [errorEmbed("خطأ", "المستخدم غير موجود!")], ephemeral: true });
    try {
      await target.timeout(null);
      return interaction.reply({ embeds: [successEmbed("🔊 إلغاء الميوت", `تم إلغاء ميوت **${target.user.username}**`)] });
    } catch {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "لم أستطع إلغاء الميوت!")], ephemeral: true });
    }
  }

  if (sub === "warn") {
    const target = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers) && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [errorEmbed("صلاحيات", "ليس لديك صلاحية!")], ephemeral: true });
    }
    await db.insert(warningsTable).values({
      id: randomUUID(),
      guildId: guild.id,
      userId: target.id,
      username: target.username,
      moderatorId: interaction.user.id,
      moderatorName: interaction.user.username,
      reason,
    });
    const count = await db.select().from(warningsTable)
      .where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, guild.id)));
    return interaction.reply({ embeds: [successEmbed("⚠️ تحذير", `تم تحذير **${target.username}**\nالسبب: ${reason}\nإجمالي التحذيرات: **${count.length}**`)] });
  }

  if (sub === "warnings") {
    const target = interaction.options.getUser("user", true);
    const warns = await db.select().from(warningsTable)
      .where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, guild.id)))
      .orderBy(desc(warningsTable.createdAt));
    if (!warns.length) return interaction.reply({ embeds: [successEmbed("✅ نظيف", `**${target.username}** ليس لديه أي تحذيرات!`)] });
    const lines = warns.map((w, i) => `**${i + 1}.** ${w.reason} — بواسطة ${w.moderatorName} (${new Date(w.createdAt).toLocaleDateString("ar-SA")})`).join("\n");
    return interaction.reply({ embeds: [arkEmbed(`⚠️ تحذيرات ${target.username} (${warns.length})`, lines)] });
  }

  if (sub === "clearwarns") {
    const target = interaction.options.getUser("user", true);
    await db.delete(warningsTable).where(and(eq(warningsTable.userId, target.id), eq(warningsTable.guildId, guild.id)));
    return interaction.reply({ embeds: [successEmbed("🧹 مسح التحذيرات", `تم مسح جميع تحذيرات **${target.username}**`)] });
  }

  if (sub === "clear") {
    const amount = interaction.options.getInteger("amount", true);
    try {
      const messages = await interaction.channel!.messages.fetch({ limit: amount });
      await (interaction.channel as any).bulkDelete(messages, true);
      return interaction.reply({ embeds: [successEmbed("🧹 مسح", `تم مسح **${messages.size}** رسالة!`)], ephemeral: true });
    } catch {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "لم أستطع مسح الرسائل!")], ephemeral: true });
    }
  }

  if (sub === "userinfo") {
    const target = interaction.options.getMember("user") as GuildMember | null ?? interaction.member as GuildMember;
    const user = await getOrCreateUser(target.user.id, target.user.username, guild.id);
    const warns = await db.select().from(warningsTable).where(and(eq(warningsTable.userId, target.user.id), eq(warningsTable.guildId, guild.id)));
    const roles = target.roles.cache.filter(r => r.id !== guild.id).map(r => r.toString()).join(", ") || "لا يوجد";

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`👤 معلومات ${target.user.username}`)
      .setThumbnail(target.user.displayAvatarURL())
      .addFields(
        { name: "🆔 الـ ID", value: target.user.id, inline: true },
        { name: "📅 انضم للسيرفر", value: target.joinedAt ? `<t:${Math.floor(target.joinedAt.getTime() / 1000)}:R>` : "غير معروف", inline: true },
        { name: "🎂 إنشاء الحساب", value: `<t:${Math.floor(target.user.createdAt.getTime() / 1000)}:R>`, inline: true },
        { name: "⭐ النقاط", value: `${user.points.toLocaleString()}`, inline: true },
        { name: "💰 الرصيد", value: `${(user.balance + user.bank).toLocaleString()} 🪙`, inline: true },
        { name: "⚠️ التحذيرات", value: `${warns.length}`, inline: true },
        { name: "🎭 الرتب", value: roles.length > 900 ? roles.substring(0, 900) + "..." : roles, inline: false },
      )
      .setTimestamp();
    return interaction.reply({ embeds: [embed] });
  }

  if (sub === "serverinfo") {
    const g = guild;
    const embed = new EmbedBuilder()
      .setColor(0xFF8C00)
      .setTitle(`🦖 معلومات ${g.name}`)
      .setThumbnail(g.iconURL() ?? "")
      .addFields(
        { name: "🆔 ID", value: g.id, inline: true },
        { name: "👑 الأونر", value: `<@${g.ownerId}>`, inline: true },
        { name: "📅 تاريخ الإنشاء", value: `<t:${Math.floor(g.createdAt.getTime() / 1000)}:R>`, inline: true },
        { name: "👥 الأعضاء", value: `${g.memberCount.toLocaleString()}`, inline: true },
        { name: "💬 القنوات", value: `${g.channels.cache.size}`, inline: true },
        { name: "🎭 الرتب", value: `${g.roles.cache.size}`, inline: true },
      )
      .setTimestamp();
    return interaction.reply({ embeds: [embed] });
  }
}
