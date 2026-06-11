import {
  Client, Events, TextChannel, EmbedBuilder, AuditLogEvent,
  GuildMember, Message, PartialMessage, PermissionFlagsBits,
  ChannelType,
} from "discord.js";
import { db, guildSettingsTable, eq } from "./utils/db.js";
import { logger } from "../lib/logger.js";

const CREDIT = "مبرمج بواسطة يوسف سيد Elkhouly";

async function getLogChannel(client: Client, guildId: string): Promise<TextChannel | null> {
  try {
    const settings = await db.select().from(guildSettingsTable).where(eq(guildSettingsTable.guildId, guildId)).limit(1);
    if (!settings[0]?.modLogChannelId) return null;
    const channel = client.channels.cache.get(settings[0].modLogChannelId);
    if (channel && channel.type === ChannelType.GuildText) return channel as TextChannel;
    return null;
  } catch { return null; }
}

function logEmbed(title: string, description: string, color: number) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}

export function registerModLog(client: Client) {

  // ─── Member Join ───
  client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
    const ch = await getLogChannel(client, member.guild.id);
    if (!ch) return;
    const created = Math.floor(member.user.createdAt.getTime() / 1000);
    ch.send({ embeds: [logEmbed("📥 عضو جديد انضم", `**المستخدم:** ${member.user.tag} (${member.user.id})\n**الحساب أُنشئ:** <t:${created}:R>\n**الأعضاء الكليين:** ${member.guild.memberCount}`, 0x57F287)] }).catch(() => {});
  });

  // ─── Member Leave ───
  client.on(Events.GuildMemberRemove, async (member) => {
    const ch = await getLogChannel(client, member.guild.id);
    if (!ch) return;
    const roles = (member as GuildMember).roles?.cache.filter(r => r.id !== member.guild.id).map(r => r.name).join(", ") || "لا يوجد";
    ch.send({ embeds: [logEmbed("📤 عضو غادر السيرفر", `**المستخدم:** ${member.user?.tag} (${member.user?.id})\n**الرتب:** ${roles.length > 300 ? roles.substring(0, 300) + "..." : roles}`, 0xED4245)] }).catch(() => {});
  });

  // ─── Message Delete ───
  client.on(Events.MessageDelete, async (message: Message | PartialMessage) => {
    if (!message.guild || message.author?.bot) return;
    const ch = await getLogChannel(client, message.guild.id);
    if (!ch) return;
    const content = message.content ? (message.content.length > 1000 ? message.content.substring(0, 1000) + "..." : message.content) : "*لا يوجد نص (مرفق أو embed)*";
    ch.send({ embeds: [logEmbed("🗑️ رسالة محذوفة", `**المستخدم:** ${message.author?.tag ?? "غير معروف"} (${message.author?.id ?? "؟"})\n**القناة:** <#${message.channelId}>\n**المحتوى:**\n${content}`, 0xFFA500)] }).catch(() => {});
  });

  // ─── Message Edit ───
  client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
    if (!oldMsg.guild || oldMsg.author?.bot) return;
    if (oldMsg.content === newMsg.content) return;
    const ch = await getLogChannel(client, oldMsg.guild.id);
    if (!ch) return;
    const before = oldMsg.content ? (oldMsg.content.length > 500 ? oldMsg.content.substring(0, 500) + "..." : oldMsg.content) : "*لا يوجد*";
    const after = newMsg.content ? (newMsg.content.length > 500 ? newMsg.content.substring(0, 500) + "..." : newMsg.content) : "*لا يوجد*";
    ch.send({ embeds: [logEmbed("✏️ رسالة معدّلة", `**المستخدم:** ${oldMsg.author?.tag} (${oldMsg.author?.id})\n**القناة:** <#${oldMsg.channelId}>\n**قبل:**\n${before}\n**بعد:**\n${after}`, 0x5865F2)] }).catch(() => {});
  });

  // ─── Member Ban ───
  client.on(Events.GuildBanAdd, async (ban) => {
    const ch = await getLogChannel(client, ban.guild.id);
    if (!ch) return;
    let mod = "غير معروف";
    try {
      const audit = await ban.guild.fetchAuditLogs({ type: AuditLogEvent.MemberBan, limit: 1 });
      const entry = audit.entries.first();
      if (entry && entry.target?.id === ban.user.id) mod = entry.executor?.tag ?? "غير معروف";
    } catch {}
    ch.send({ embeds: [logEmbed("🔨 عضو مُباند", `**المستخدم:** ${ban.user.tag} (${ban.user.id})\n**السبب:** ${ban.reason ?? "لا يوجد سبب"}\n**بواسطة:** ${mod}`, 0xFF0000)] }).catch(() => {});
  });

  // ─── Member Unban ───
  client.on(Events.GuildBanRemove, async (ban) => {
    const ch = await getLogChannel(client, ban.guild.id);
    if (!ch) return;
    ch.send({ embeds: [logEmbed("✅ رُفع البان", `**المستخدم:** ${ban.user.tag} (${ban.user.id})`, 0x57F287)] }).catch(() => {});
  });

  // ─── Member Kick / Timeout / Role Change ───
  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    const ch = await getLogChannel(client, newMember.guild.id);
    if (!ch) return;

    // Timeout applied
    if (!oldMember.communicationDisabledUntil && newMember.communicationDisabledUntil) {
      const until = Math.floor(newMember.communicationDisabledUntil.getTime() / 1000);
      ch.send({ embeds: [logEmbed("🔇 عضو مُميوت", `**المستخدم:** ${newMember.user.tag} (${newMember.user.id})\n**ينتهي:** <t:${until}:R>`, 0xFFA500)] }).catch(() => {});
    }
    // Timeout removed
    if (oldMember.communicationDisabledUntil && !newMember.communicationDisabledUntil) {
      ch.send({ embeds: [logEmbed("🔊 رُفع الميوت", `**المستخدم:** ${newMember.user.tag} (${newMember.user.id})`, 0x57F287)] }).catch(() => {});
    }
    // Nickname change
    if (oldMember.nickname !== newMember.nickname) {
      ch.send({ embeds: [logEmbed("📝 تغيير الاسم المستعار", `**المستخدم:** ${newMember.user.tag}\n**قبل:** ${oldMember.nickname ?? "لا يوجد"}\n**بعد:** ${newMember.nickname ?? "لا يوجد"}`, 0x9B59B6)] }).catch(() => {});
    }
    // Role changes
    const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id) && r.id !== newMember.guild.id);
    const removedRoles = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id) && r.id !== newMember.guild.id);
    if (addedRoles.size > 0) {
      ch.send({ embeds: [logEmbed("🎭 رتبة مضافة", `**المستخدم:** ${newMember.user.tag}\n**الرتب المضافة:** ${addedRoles.map(r => r.name).join(", ")}`, 0x57F287)] }).catch(() => {});
    }
    if (removedRoles.size > 0) {
      ch.send({ embeds: [logEmbed("🎭 رتبة محذوفة", `**المستخدم:** ${newMember.user.tag}\n**الرتب المحذوفة:** ${removedRoles.map(r => r.name).join(", ")}`, 0xED4245)] }).catch(() => {});
    }
  });

  // ─── Channel Create ───
  client.on(Events.ChannelCreate, async (channel) => {
    if (!("guild" in channel) || !channel.guild) return;
    const ch = await getLogChannel(client, channel.guild.id);
    if (!ch) return;
    ch.send({ embeds: [logEmbed("📢 قناة جديدة", `**الاسم:** ${channel.name}\n**النوع:** ${channel.type}\n**الـ ID:** ${channel.id}`, 0x57F287)] }).catch(() => {});
  });

  // ─── Channel Delete ───
  client.on(Events.ChannelDelete, async (channel) => {
    if (!("guild" in channel) || !channel.guild) return;
    const ch = await getLogChannel(client, channel.guild.id);
    if (!ch) return;
    ch.send({ embeds: [logEmbed("🗑️ قناة محذوفة", `**الاسم:** ${(channel as any).name ?? "؟"}\n**الـ ID:** ${channel.id}`, 0xED4245)] }).catch(() => {});
  });

  // ─── Role Create ───
  client.on(Events.GuildRoleCreate, async (role) => {
    const ch = await getLogChannel(client, role.guild.id);
    if (!ch) return;
    ch.send({ embeds: [logEmbed("🎨 رتبة جديدة", `**الاسم:** ${role.name}\n**اللون:** ${role.hexColor}\n**الـ ID:** ${role.id}`, 0x57F287)] }).catch(() => {});
  });

  // ─── Role Delete ───
  client.on(Events.GuildRoleDelete, async (role) => {
    const ch = await getLogChannel(client, role.guild.id);
    if (!ch) return;
    ch.send({ embeds: [logEmbed("🗑️ رتبة محذوفة", `**الاسم:** ${role.name}\n**الـ ID:** ${role.id}`, 0xED4245)] }).catch(() => {});
  });

  // ─── Voice State ───
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    const guildId = newState.guild?.id ?? oldState.guild?.id;
    if (!guildId) return;
    const ch = await getLogChannel(client, guildId);
    if (!ch) return;
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;

    if (!oldState.channelId && newState.channelId) {
      ch.send({ embeds: [logEmbed("🎙️ دخل قناة صوتية", `**المستخدم:** ${member.user.tag}\n**القناة:** ${newState.channel?.name}`, 0x57F287)] }).catch(() => {});
    } else if (oldState.channelId && !newState.channelId) {
      ch.send({ embeds: [logEmbed("🔌 غادر قناة صوتية", `**المستخدم:** ${member.user.tag}\n**القناة:** ${oldState.channel?.name}`, 0xED4245)] }).catch(() => {});
    } else if (oldState.channelId !== newState.channelId) {
      ch.send({ embeds: [logEmbed("🔄 نقل في القنوات الصوتية", `**المستخدم:** ${member.user.tag}\n**من:** ${oldState.channel?.name}\n**إلى:** ${newState.channel?.name}`, 0xFFA500)] }).catch(() => {});
    }
  });

  logger.info("Mod-log system registered");
}
