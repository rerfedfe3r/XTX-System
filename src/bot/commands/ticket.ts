import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  ButtonInteraction,
  TextChannel,
} from "discord.js";
import { randomUUID } from "crypto";
import {
  db, ticketsTable, guildSettingsTable, getOrCreateGuildSettings, eq, and, desc
} from "../utils/db.js";
import { successEmbed, errorEmbed, infoEmbed } from "../utils/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("نظام التيكيت")
  .addSubcommand(sub =>
    sub.setName("panel").setDescription("أرسل لوحة فتح التيكيت (أدمن فقط)")
  )
  .addSubcommand(sub =>
    sub.setName("close").setDescription("أغلق التيكيت الحالي")
  )
  .addSubcommand(sub =>
    sub.setName("claim").setDescription("استلم التيكيت الحالي")
  )
  .addSubcommand(sub =>
    sub.setName("setup")
      .setDescription("إعداد نظام التيكيت (أدمن)")
      .addChannelOption(o => o.setName("log_channel").setDescription("قناة اللوق").setRequired(false))
      .addRoleOption(o => o.setName("staff_role").setDescription("رتبة الستاف").setRequired(false))
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const guild = interaction.guild!;

  if (sub === "setup") {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "هذا الأمر للأدمن فقط!")], ephemeral: true });
    }
    const logChannel = interaction.options.getChannel("log_channel");
    const staffRole = interaction.options.getRole("staff_role");
    const settings = await getOrCreateGuildSettings(guild.id);
    await db.update(guildSettingsTable).set({
      ticketLogChannelId: logChannel?.id ?? settings.ticketLogChannelId,
      staffRoleId: staffRole?.id ?? settings.staffRoleId,
      updatedAt: new Date(),
    }).where(eq(guildSettingsTable.guildId, guild.id));
    return interaction.reply({ embeds: [successEmbed("تم الإعداد", `✅ تم تحديث إعدادات التيكيت!\n${logChannel ? `📋 قناة اللوق: ${logChannel}` : ""}\n${staffRole ? `👮 رتبة الستاف: ${staffRole}` : ""}`)], ephemeral: true });
  }

  if (sub === "panel") {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ embeds: [errorEmbed("خطأ", "هذا الأمر للأدمن فقط!")], ephemeral: true });
    }
    const embed = new EmbedBuilder()
      .setColor(0xFF8C00)
      .setTitle("🎫 نظام التيكيت — ARK Mobile")
      .setDescription("اضغط على الزر أدناه لفتح تيكيت دعم.\n\n📌 **متى تفتح تيكيت؟**\n• مشكلة تقنية\n• طلب دعم من الستاف\n• إبلاغ عن مشكلة\n• أي استفسار خاص\n\n⚠️ لا تفتح تيكيت بدون سبب!")
      .setFooter({ text: "ARK Mobile • Support System" })
      .setTimestamp();
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("ticket_open").setLabel("📩 فتح تيكيت").setStyle(ButtonStyle.Primary)
    );
    await interaction.reply({ embeds: [successEmbed("تم الإرسال", "تم إرسال لوحة التيكيت!")], ephemeral: true });
    return interaction.channel?.send({ embeds: [embed], components: [row] });
  }

  if (sub === "close") {
    const ticket = await db.select().from(ticketsTable).where(eq(ticketsTable.channelId, interaction.channelId)).limit(1);
    if (!ticket[0]) return interaction.reply({ embeds: [errorEmbed("خطأ", "هذه القناة ليست تيكيت!")], ephemeral: true });
    if (ticket[0].status === "closed") return interaction.reply({ embeds: [errorEmbed("خطأ", "التيكيت مغلق بالفعل!")], ephemeral: true });

    await db.update(ticketsTable).set({ status: "closed", closedBy: interaction.user.id, closedAt: new Date() })
      .where(eq(ticketsTable.channelId, interaction.channelId));

    const embed = new EmbedBuilder()
      .setColor(0xED4245)
      .setTitle("🔒 تم إغلاق التيكيت")
      .setDescription(`أغلق التيكيت: **${interaction.user.username}**\n\nسيتم حذف هذه القناة خلال 10 ثوانٍ...`)
      .setTimestamp();
    await interaction.reply({ embeds: [embed] });

    const settings = await getOrCreateGuildSettings(guild.id);
    if (settings.ticketLogChannelId) {
      const logCh = guild.channels.cache.get(settings.ticketLogChannelId) as TextChannel | undefined;
      if (logCh) {
        await logCh.send({ embeds: [infoEmbed("📋 تيكيت مُغلق", `التيكيت **#${ticket[0].ticketNumber}** أُغلق بواسطة ${interaction.user}\nفُتح بواسطة: <@${ticket[0].userId}>`, 0xED4245)] });
      }
    }

    setTimeout(async () => {
      try {
        await (interaction.channel as TextChannel)?.delete();
      } catch { /* channel already deleted */ }
    }, 10000);
  }

  if (sub === "claim") {
    const ticket = await db.select().from(ticketsTable).where(eq(ticketsTable.channelId, interaction.channelId)).limit(1);
    if (!ticket[0]) return interaction.reply({ embeds: [errorEmbed("خطأ", "هذه القناة ليست تيكيت!")], ephemeral: true });
    if (ticket[0].claimedBy) return interaction.reply({ embeds: [errorEmbed("خطأ", `التيكيت مُستلم بالفعل بواسطة <@${ticket[0].claimedBy}>`)], ephemeral: true });

    await db.update(ticketsTable).set({ claimedBy: interaction.user.id, claimedByName: interaction.user.username })
      .where(eq(ticketsTable.channelId, interaction.channelId));

    return interaction.reply({ embeds: [successEmbed("تم الاستلام", `استلم التيكيت: **${interaction.user.username}** ✅`)] });
  }
}

export async function handleTicketOpen(interaction: ButtonInteraction) {
  const guild = interaction.guild!;
  const settings = await getOrCreateGuildSettings(guild.id);

  const existingTicket = await db.select().from(ticketsTable)
    .where(and(eq(ticketsTable.userId, interaction.user.id), eq(ticketsTable.guildId, guild.id), eq(ticketsTable.status, "open")))
    .limit(1);

  if (existingTicket[0]) {
    return interaction.reply({ embeds: [errorEmbed("خطأ", `لديك تيكيت مفتوح بالفعل! <#${existingTicket[0].channelId}>`)], ephemeral: true });
  }

  await db.update(guildSettingsTable).set({ ticketCounter: (settings.ticketCounter || 0) + 1, updatedAt: new Date() })
    .where(eq(guildSettingsTable.guildId, guild.id));
  const ticketNumber = (settings.ticketCounter || 0) + 1;

  const overwrites: any[] = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
  ];
  if (settings.staffRoleId) {
    overwrites.push({ id: settings.staffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }

  const channel = await guild.channels.create({
    name: `ticket-${String(ticketNumber).padStart(4, "0")}-${interaction.user.username}`,
    type: ChannelType.GuildText,
    parent: settings.ticketCategoryId ?? undefined,
    permissionOverwrites: overwrites,
  });

  await db.insert(ticketsTable).values({
    id: randomUUID(),
    guildId: guild.id,
    channelId: channel.id,
    userId: interaction.user.id,
    username: interaction.user.username,
    subject: "دعم عام",
    status: "open",
    ticketNumber,
    claimedBy: null,
    claimedByName: null,
    closedBy: null,
    closedAt: null,
  });

  const welcomeEmbed = new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle(`🎫 تيكيت #${String(ticketNumber).padStart(4, "0")}`)
    .setDescription(`مرحباً ${interaction.user}! 👋\n\nشرح مشكلتك وسيرد عليك أحد أعضاء الستاف في أقرب وقت.\n\n📌 **تذكر:**\n• كن واضحاً في وصف مشكلتك\n• لا تضغط على الستاف\n• الصبر مطلوب`)
    .setFooter({ text: `ARK Mobile • Ticket #${String(ticketNumber).padStart(4, "0")}` })
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("ticket_close_btn").setLabel("🔒 إغلاق التيكيت").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("ticket_claim_btn").setLabel("✋ استلام التيكيت").setStyle(ButtonStyle.Secondary)
  );

  await channel.send({ content: settings.staffRoleId ? `<@&${settings.staffRoleId}>` : "", embeds: [welcomeEmbed], components: [row] });

  return interaction.reply({ embeds: [successEmbed("تم الفتح", `تم فتح تيكيتك! ${channel}`)], ephemeral: true });
}
