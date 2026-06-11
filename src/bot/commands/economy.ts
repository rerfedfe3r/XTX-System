import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { db, usersTable, transactionsTable, getOrCreateUser, addTransaction, eq, and, desc } from "../utils/db.js";
import { successEmbed, errorEmbed, arkEmbed } from "../utils/embeds.js";
import { getRankForPoints, getNextRank } from "../config/ranks.js";
import { randomUUID } from "crypto";

export const data = new SlashCommandBuilder()
  .setName("economy")
  .setDescription("نظام الإيكونومي والبنك")
  .addSubcommand(sub => sub.setName("balance").setDescription("اعرض رصيدك").addUserOption(o => o.setName("user").setDescription("المستخدم").setRequired(false)))
  .addSubcommand(sub => sub.setName("deposit").setDescription("أودع في البنك").addIntegerOption(o => o.setName("amount").setDescription("المبلغ (أو all)").setRequired(true).setMinValue(1)))
  .addSubcommand(sub => sub.setName("withdraw").setDescription("اسحب من البنك").addIntegerOption(o => o.setName("amount").setDescription("المبلغ").setRequired(true).setMinValue(1)))
  .addSubcommand(sub => sub.setName("transfer").setDescription("حوّل عملة").addUserOption(o => o.setName("user").setDescription("المستلم").setRequired(true)).addIntegerOption(o => o.setName("amount").setDescription("المبلغ").setRequired(true).setMinValue(1)))
  .addSubcommand(sub => sub.setName("leaderboard").setDescription("أغنى 10 لاعبين"))
  .addSubcommand(sub => sub.setName("daily").setDescription("احصل على مكافأتك اليومية"));

const dailyCooldowns = new Map<string, number>();

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId!;

  if (sub === "balance") {
    const target = interaction.options.getUser("user") ?? interaction.user;
    const user = await getOrCreateUser(target.id, target.username, guildId);
    const rank = getRankForPoints(user.points);
    const nextRank = getNextRank(user.points);
    const total = user.balance + user.bank;

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle(`💰 رصيد ${target.username}`)
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: "👛 المحفظة", value: `**${user.balance.toLocaleString()}** 🪙`, inline: true },
        { name: "🏦 البنك", value: `**${user.bank.toLocaleString()}** 🪙`, inline: true },
        { name: "💎 الإجمالي", value: `**${total.toLocaleString()}** 🪙`, inline: true },
        { name: `${rank.emoji} الرتبة`, value: `**${rank.name}**`, inline: true },
        { name: "⭐ النقاط", value: `**${user.points.toLocaleString()}**`, inline: true },
        { name: "📈 الهدف القادم", value: nextRank ? `**${nextRank.name}** — ${(nextRank.minPoints - user.points).toLocaleString()} نقطة` : "**MAX RANK** 🏆", inline: true },
      )
      .setFooter({ text: "ARK Mobile Economy" })
      .setTimestamp();
    return interaction.reply({ embeds: [embed] });
  }

  if (sub === "deposit") {
    const amount = interaction.options.getInteger("amount", true);
    const user = await getOrCreateUser(interaction.user.id, interaction.user.username, guildId);
    if (user.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${user.balance}** 🪙`)], ephemeral: true });
    await db.update(usersTable).set({ balance: user.balance - amount, bank: user.bank + amount, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, interaction.user.id), eq(usersTable.guildId, guildId)));
    await addTransaction(guildId, interaction.user.id, amount, "deposit", "إيداع في البنك");
    return interaction.reply({ embeds: [successEmbed("إيداع ناجح", `أودعت **${amount.toLocaleString()}** 🪙 في البنك!\n💰 المحفظة: **${(user.balance - amount).toLocaleString()}** | 🏦 البنك: **${(user.bank + amount).toLocaleString()}**`)] });
  }

  if (sub === "withdraw") {
    const amount = interaction.options.getInteger("amount", true);
    const user = await getOrCreateUser(interaction.user.id, interaction.user.username, guildId);
    if (user.bank < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيد البنك: **${user.bank}** 🪙`)], ephemeral: true });
    await db.update(usersTable).set({ balance: user.balance + amount, bank: user.bank - amount, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, interaction.user.id), eq(usersTable.guildId, guildId)));
    await addTransaction(guildId, interaction.user.id, amount, "withdraw", "سحب من البنك");
    return interaction.reply({ embeds: [successEmbed("سحب ناجح", `سحبت **${amount.toLocaleString()}** 🪙 من البنك!\n💰 المحفظة: **${(user.balance + amount).toLocaleString()}** | 🏦 البنك: **${(user.bank - amount).toLocaleString()}**`)] });
  }

  if (sub === "transfer") {
    const target = interaction.options.getUser("user", true);
    const amount = interaction.options.getInteger("amount", true);
    if (target.id === interaction.user.id) return interaction.reply({ embeds: [errorEmbed("خطأ", "لا يمكنك تحويل عملة لنفسك!")], ephemeral: true });
    if (target.bot) return interaction.reply({ embeds: [errorEmbed("خطأ", "لا يمكنك تحويل عملة للبوت!")], ephemeral: true });
    const sender = await getOrCreateUser(interaction.user.id, interaction.user.username, guildId);
    if (sender.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${sender.balance}** 🪙`)], ephemeral: true });
    const receiver = await getOrCreateUser(target.id, target.username, guildId);
    await db.update(usersTable).set({ balance: sender.balance - amount, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, interaction.user.id), eq(usersTable.guildId, guildId)));
    await db.update(usersTable).set({ balance: receiver.balance + amount, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, target.id), eq(usersTable.guildId, guildId)));
    await addTransaction(guildId, target.id, amount, "transfer", `تحويل من ${interaction.user.username}`, interaction.user.id);
    return interaction.reply({ embeds: [successEmbed("تحويل ناجح", `حوّلت **${amount.toLocaleString()}** 🪙 إلى ${target}!\n💰 رصيدك المتبقي: **${(sender.balance - amount).toLocaleString()}** 🪙`)] });
  }

  if (sub === "daily") {
    const key = `${interaction.user.id}-${guildId}`;
    const lastUsed = dailyCooldowns.get(key) ?? 0;
    const now = Date.now();
    const cooldown = 24 * 60 * 60 * 1000;
    if (now - lastUsed < cooldown) {
      const remaining = Math.ceil((cooldown - (now - lastUsed)) / 3600000);
      return interaction.reply({ embeds: [errorEmbed("كولداون", `جمعت مكافأتك اليومية! عود بعد **${remaining}** ساعة ⏳`)], ephemeral: true });
    }
    const reward = Math.floor(Math.random() * 201) + 100;
    dailyCooldowns.set(key, now);
    const user = await getOrCreateUser(interaction.user.id, interaction.user.username, guildId);
    await db.update(usersTable).set({ balance: user.balance + reward, totalEarned: user.totalEarned + reward, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, interaction.user.id), eq(usersTable.guildId, guildId)));
    await addTransaction(guildId, interaction.user.id, reward, "daily", "مكافأة يومية");
    return interaction.reply({ embeds: [successEmbed("مكافأة يومية 🎁", `حصلت على **${reward}** 🪙!\n💰 رصيدك الجديد: **${(user.balance + reward).toLocaleString()}** 🪙`)] });
  }

  if (sub === "leaderboard") {
    const top = await db.select().from(usersTable)
      .where(eq(usersTable.guildId, guildId))
      .orderBy(desc(usersTable.bank))
      .limit(10);

    if (!top.length) return interaction.reply({ embeds: [errorEmbed("فارغ", "لا يوجد أحد في الليدر بورد بعد!")], ephemeral: true });

    const medals = ["🥇", "🥈", "🥉"];
    const desc2 = top.map((u, i) => `${medals[i] ?? `**${i + 1}.**`} **${u.username}** — ${(u.balance + u.bank).toLocaleString()} 🪙`).join("\n");
    return interaction.reply({ embeds: [arkEmbed("🏆 أغنى اللاعبين", desc2)] });
  }
}
