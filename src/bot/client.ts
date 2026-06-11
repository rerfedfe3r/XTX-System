import {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
  REST,
  Routes,
  ButtonInteraction,
  TextChannel,
  ActivityType,
} from "discord.js";
import { logger } from "../lib/logger.js";
import { db, usersTable, getOrCreateUser, eq, and } from "./utils/db.js";
import { handleTicketOpen } from "./commands/ticket.js";
import { registerModLog } from "./modlog.js";
import { handlePrefixCommand } from "./prefix/handler.js";

import * as ticketCmd from "./commands/ticket.js";
import * as economyCmd from "./commands/economy.js";
import * as gamesCmd from "./commands/games.js";
import * as pointsCmd from "./commands/points.js";
import * as modCmd from "./commands/moderation.js";

const commands = [ticketCmd, economyCmd, gamesCmd, pointsCmd, modCmd];

const CREDIT = "مبرمج بواسطة يوسف سيد Elkhouly";

const statusMessages = [
  { name: "ARK Mobile 🦖 | $مساعدة", type: ActivityType.Playing },
  { name: "قبائل ARK ⚔️", type: ActivityType.Watching },
  { name: "$مساعدة للأوامر", type: ActivityType.Listening },
  { name: "Ascended ✨ | أعلى رتبة", type: ActivityType.Competing },
];
let statusIndex = 0;

export function createDiscordClient() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID;

  if (!token || !clientId) {
    logger.warn("DISCORD_TOKEN or DISCORD_CLIENT_ID not set — bot will not start");
    return null;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
  });

  const commandMap = new Collection<string, (typeof commands)[0]>();
  for (const cmd of commands) {
    commandMap.set(cmd.data.name, cmd);
  }

  // ─── Ready ───
  client.once("ready", async (c) => {
    logger.info({ tag: c.user.tag }, "Discord bot is online!");

    // Register slash commands globally
    const rest = new REST({ version: "10" }).setToken(token);
    try {
      const body = commands.map((c) => c.data.toJSON());
      await rest.put(Routes.applicationCommands(clientId), { body });
      logger.info("Slash commands registered successfully");
    } catch (err) {
      logger.error({ err }, "Failed to register slash commands");
    }

    // Rotating status
    const setStatus = () => {
      const s = statusMessages[statusIndex % statusMessages.length]!;
      c.user.setActivity(s.name, { type: s.type });
      statusIndex++;
    };
    setStatus();
    setInterval(setStatus, 30_000);
  });

  // ─── Auto-reconnect on disconnect ───
  client.on("disconnect" as any, () => {
    logger.warn("Bot disconnected — attempting reconnect...");
  });

  client.on("error", (err) => {
    logger.error({ err }, "Discord client error");
  });

  client.on("warn", (info) => {
    logger.warn({ info }, "Discord client warning");
  });

  client.on("shardReady", (id) => {
    logger.info({ shardId: id }, "Shard ready");
  });

  client.on("shardDisconnect" as any, (event: any, id: number) => {
    logger.warn({ shardId: id, code: event?.code }, "Shard disconnected — discord.js will auto-reconnect");
  });

  // ─── Slash Commands & Buttons ───
  client.on("interactionCreate", async (interaction) => {
    if (interaction.isChatInputCommand()) {
      const cmd = commandMap.get(interaction.commandName);
      if (!cmd) return;
      try {
        await cmd.execute(interaction);
      } catch (err) {
        logger.error({ err, command: interaction.commandName }, "Error executing command");
        const msg = { content: "❌ حدث خطأ أثناء تنفيذ الأمر!", ephemeral: true };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(msg).catch(() => {});
        } else {
          await interaction.reply(msg).catch(() => {});
        }
      }
    }

    if (interaction.isButton()) {
      const btn = interaction as ButtonInteraction;
      try {
        if (btn.customId === "ticket_open") {
          await handleTicketOpen(btn);
        } else if (btn.customId === "ticket_close_btn") {
          const { db: _db, ticketsTable: tt, eq: _eq } = await import("./utils/db.js");
          const ticket = await _db.select().from(tt).where(_eq(tt.channelId, btn.channelId)).limit(1);
          if (!ticket[0]) return btn.reply({ content: "❌ هذه القناة ليست تيكيت!", ephemeral: true });
          await _db.update(tt).set({ status: "closed", closedBy: btn.user.id, closedAt: new Date() }).where(_eq(tt.channelId, btn.channelId));
          await btn.reply({ content: `🔒 تم إغلاق التيكيت بواسطة **${btn.user.username}**\nسيتم حذف القناة خلال 10 ثوانٍ...\n\n*${CREDIT}*` });
          setTimeout(async () => { try { await (btn.channel as TextChannel)?.delete(); } catch {} }, 10000);
        } else if (btn.customId === "ticket_claim_btn") {
          const { db: _db, ticketsTable: tt, eq: _eq } = await import("./utils/db.js");
          const ticket = await _db.select().from(tt).where(_eq(tt.channelId, btn.channelId)).limit(1);
          if (!ticket[0]) return btn.reply({ content: "❌ هذه القناة ليست تيكيت!", ephemeral: true });
          if (ticket[0].claimedBy) return btn.reply({ content: `❌ التيكيت مُستلم بالفعل بواسطة <@${ticket[0].claimedBy}>`, ephemeral: true });
          await _db.update(tt).set({ claimedBy: btn.user.id, claimedByName: btn.user.username }).where(_eq(tt.channelId, btn.channelId));
          await btn.reply({ content: `✅ استلم التيكيت: **${btn.user.username}**` });
        }
      } catch (err) {
        logger.error({ err, buttonId: btn.customId }, "Error handling button");
        btn.reply({ content: "❌ حدث خطأ!", ephemeral: true }).catch(() => {});
      }
    }
  });

  // ─── Message: Prefix commands + XP ───
  client.on("messageCreate", async (message) => {
    if (message.author.bot || !message.guild) return;

    // Handle $ prefix commands
    if (message.content.startsWith("$")) {
      await handlePrefixCommand(message);
      return;
    }

    // Award coins on messages (5 coins every 10 messages)
    try {
      const user = await getOrCreateUser(message.author.id, message.author.username, message.guild.id);
      const newCount = user.messageCount + 1;
      const coinBonus = newCount % 10 === 0 ? 5 : 0;
      await db.update(usersTable).set({
        messageCount: newCount,
        balance: user.balance + coinBonus,
        totalEarned: user.totalEarned + coinBonus,
        updatedAt: new Date(),
      }).where(and(eq(usersTable.discordId, message.author.id), eq(usersTable.guildId, message.guild.id)));
    } catch { /* silent */ }
  });

  // ─── Register Mod-Log ───
  registerModLog(client);

  // ─── Login with retry ───
  function loginWithRetry(attempt = 1) {
    client.login(token).catch((err) => {
      logger.error({ err, attempt }, "Failed to login to Discord — retrying in 10s...");
      if (attempt < 10) {
        setTimeout(() => loginWithRetry(attempt + 1), 10_000);
      } else {
        logger.error("Max login retries reached — giving up");
      }
    });
  }

  loginWithRetry();

  return client;
}
