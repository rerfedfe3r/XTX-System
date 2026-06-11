import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { db, usersTable, getOrCreateUser, updateUserPoints, eq, and, desc } from "../utils/db.js";
import { successEmbed, errorEmbed, arkEmbed } from "../utils/embeds.js";
import { ARK_RANKS, getRankForPoints, getNextRank } from "../config/ranks.js";

export const data = new SlashCommandBuilder()
  .setName("points")
  .setDescription("نظام النقاط والرتب — ARK Mobile")
  .addSubcommand(sub =>
    sub.setName("give")
      .setDescription("أعطِ نقاطاً لمستخدم (أونر/أدمن فقط)")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addIntegerOption(o => o.setName("amount").setDescription("عدد النقاط").setRequired(true).setMinValue(1))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName("remove")
      .setDescription("اسحب نقاطاً من مستخدم (أونر/أدمن فقط)")
      .addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(true))
      .addIntegerOption(o => o.setName("amount").setDescription("عدد النقاط").setRequired(true).setMinValue(1))
      .addStringOption(o => o.setName("reason").setDescription("السبب").setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName("profile")
      .setDescription("شوف ملفك الشخصي")
      .addUserOption(o => o.setName("user").setDescription("المستخدم (اختياري)").setRequired(false))
  )
  .addSubcommand(sub => sub.setName("leaderboard").setDescription("أفضل 10 لاعبين بالنقاط"))
  .addSubcommand(sub => sub.setName("ranks").setDescription("شوف جميع الرتب ومتطلباتها"));

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId!;

  if (sub === "give" || sub === "remove") {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [errorEmbed("صلاحيات", "هذا الأمر للأدمن والأونر فقط!")], ephemeral: true });
    }
    const target = interaction.options.getUser("user", true);
    const amount = interaction.options.getInteger("amount", true);
    const reason = interaction.options.getString("reason") ?? "لا يوجد سبب";
    if (target.bot) return interaction.reply({ embeds: [errorEmbed("خطأ", "لا يمكن إعطاء نقاط للبوت!")], ephemeral: true });

    const pointsDelta = sub === "give" ? amount : -amount;
    const { newPoints, newRank, oldRank } = await updateUserPoints(target.id, guildId, pointsDelta);

    const rankChanged = newRank.name !== oldRank.name;
    const embed = new EmbedBuilder()
      .setColor(sub === "give" ? 0x57F287 : 0xED4245)
      .setTitle(sub === "give" ? `⭐ تمت إضافة نقاط` : `📉 تم سحب نقاط`)
      .setThumbnail(target.displayAvatarURL())
      .setDescription(`**المستخدم:** ${target}\n**النقاط:** ${sub === "give" ? `+${amount}` : `-${amount}`} ⭐\n**النقاط الحالية:** ${newPoints.toLocaleString()}\n**السبب:** ${reason}`)
      .addFields(
        { name: "الرتبة الحالية", value: `${newRank.emoji} **${newRank.name}**`, inline: true },
        ...(rankChanged ? [{ name: sub === "give" ? "🎉 ترقية!" : "📉 تراجع!", value: `${oldRank.emoji} ${oldRank.name} → ${newRank.emoji} **${newRank.name}**`, inline: true }] : [])
      )
      .setFooter({ text: `بواسطة: ${interaction.user.username}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    if (rankChanged && sub === "give") {
      await interaction.channel?.send({ content: `🎉 مبروك ${target}! ترقيت من **${oldRank.emoji} ${oldRank.name}** إلى **${newRank.emoji} ${newRank.name}**! 🏆` });
    }
  }

  if (sub === "profile") {
    const target = interaction.options.getUser("user") ?? interaction.user;
    const user = await getOrCreateUser(target.id, target.username, guildId);
    const rank = getRankForPoints(user.points);
    const nextRank = getNextRank(user.points);

    const progressToNext = nextRank
      ? Math.floor(((user.points - rank.minPoints) / (nextRank.minPoints - rank.minPoints)) * 10)
      : 10;
    const progressBar = "█".repeat(progressToNext) + "░".repeat(10 - progressToNext);

    const embed = new EmbedBuilder()
      .setColor(0xFF8C00)
      .setTitle(`${rank.emoji} ملف ${target.username}`)
      .setThumbnail(target.displayAvatarURL())
      .setDescription(`**الوصف:** ${rank.description}`)
      .addFields(
        { name: "⭐ النقاط", value: `**${user.points.toLocaleString()}**`, inline: true },
        { name: `${rank.emoji} الرتبة الحالية`, value: `**${rank.name}**`, inline: true },
        { name: "📈 التقدم للرتبة القادمة", value: nextRank
          ? `\`[${progressBar}]\` ${user.points - rank.minPoints}/${nextRank.minPoints - rank.minPoints}\n➡️ **${nextRank.emoji} ${nextRank.name}**`
          : "**MAX RANK** 🏆 أحسنت!", inline: false },
        { name: "💰 الرصيد", value: `${(user.balance + user.bank).toLocaleString()} 🪙`, inline: true },
        { name: "📨 الرسائل", value: `${user.messageCount.toLocaleString()}`, inline: true },
      )
      .setFooter({ text: "ARK Mobile • Profile" })
      .setTimestamp();
    return interaction.reply({ embeds: [embed] });
  }

  if (sub === "leaderboard") {
    const top = await db.select().from(usersTable)
      .where(eq(usersTable.guildId, guildId))
      .orderBy(desc(usersTable.points))
      .limit(10);
    if (!top.length) return interaction.reply({ embeds: [errorEmbed("فارغ", "لا يوجد أحد بعد!")], ephemeral: true });
    const medals = ["🥇", "🥈", "🥉"];
    const lines = top.map((u, i) => {
      const r = getRankForPoints(u.points);
      return `${medals[i] ?? `**${i + 1}.**`} **${u.username}** ${r.emoji} ${r.name} — **${u.points.toLocaleString()}** ⭐`;
    }).join("\n");
    return interaction.reply({ embeds: [arkEmbed("🏆 ليدر بورد النقاط", lines)] });
  }

  if (sub === "ranks") {
    const lines = ARK_RANKS.map(r => `${r.emoji} **${r.name}** — ${r.minPoints.toLocaleString()} نقطة\n↳ ${r.description}`).join("\n\n");
    return interaction.reply({ embeds: [
      new EmbedBuilder()
        .setColor(0xFF8C00)
        .setTitle("🦖 رتب ARK Mobile")
        .setDescription(lines)
        .setFooter({ text: "النقاط تُعطى من الأدمن بناءً على الإنجازات" })
        .setTimestamp()
    ] });
  }
}
