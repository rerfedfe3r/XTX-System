import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { db, usersTable, getOrCreateUser, addTransaction, eq, and } from "../utils/db.js";
import { successEmbed, errorEmbed, arkEmbed } from "../utils/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("games")
  .setDescription("العاب لكسب العملة 🎮")
  .addSubcommand(sub =>
    sub.setName("coinflip").setDescription("ارمي عملة — تضاعف أو تخسر!")
      .addIntegerOption(o => o.setName("amount").setDescription("المبلغ للمراهنة").setRequired(true).setMinValue(10))
      .addStringOption(o => o.setName("choice").setDescription("وجه العملة").setRequired(true).addChoices({ name: "👑 نقش", value: "heads" }, { name: "🔄 كتابة", value: "tails" }))
  )
  .addSubcommand(sub =>
    sub.setName("dice").setDescription("لعبة النرد — خمّن الأكبر!")
      .addIntegerOption(o => o.setName("amount").setDescription("المبلغ للمراهنة").setRequired(true).setMinValue(10))
  )
  .addSubcommand(sub =>
    sub.setName("slots").setDescription("السلوتس 🎰 — حظك يقرر!")
      .addIntegerOption(o => o.setName("amount").setDescription("المبلغ للمراهنة").setRequired(true).setMinValue(20))
  )
  .addSubcommand(sub =>
    sub.setName("rps").setDescription("ورقة حجر مقص ✂️")
      .addIntegerOption(o => o.setName("amount").setDescription("المبلغ").setRequired(true).setMinValue(10))
      .addStringOption(o => o.setName("choice").setDescription("اختيارك").setRequired(true)
        .addChoices({ name: "🪨 حجر", value: "rock" }, { name: "📄 ورقة", value: "paper" }, { name: "✂️ مقص", value: "scissors" }))
  )
  .addSubcommand(sub =>
    sub.setName("trivia").setDescription("أسئلة ARK — اختبر معرفتك! 🦖")
  );

const gameCooldowns = new Map<string, number>();

function checkCooldown(userId: string, game: string, ms: number): number {
  const key = `${userId}-${game}`;
  const last = gameCooldowns.get(key) ?? 0;
  const remaining = ms - (Date.now() - last);
  if (remaining > 0) return remaining;
  gameCooldowns.set(key, Date.now());
  return 0;
}

const TRIVIA_QUESTIONS = [
  { q: "ما هو أسرع ديناصور في ARK؟", a: "Gallimimus", opts: ["Rex", "Gallimimus", "Raptor", "Pteranodon"] },
  { q: "ما هو الحيوان الذي يُستخدم لجمع الموارد بكفاءة في الجو؟", a: "Quetzal", opts: ["Pteranodon", "Argent", "Quetzal", "Wyvern"] },
  { q: "ما هي مادة الصنع الأقوى في ARK؟", a: "Tek", opts: ["Metal", "Obsidian", "Tek", "Crystal"] },
  { q: "ما هو المخلوق الذي يُعرف بـ'ملك ARK'؟", a: "Rex", opts: ["Giga", "Rex", "Spino", "Carno"] },
  { q: "ما الذي يُستخدم لترويض الديناصورات في ARK؟", a: "Narcoberry", opts: ["Mejoberry", "Narcoberry", "Stimberry", "Amarberry"] },
  { q: "ما هو أضخم ديناصور في ARK Mobile؟", a: "Giganotosaurus", opts: ["Rex", "Bronto", "Giganotosaurus", "Titan"] },
  { q: "ما الكهف الأصعب في ARK؟", a: "Artifact of the Immune", opts: ["Hunter Cave", "Artifact of the Immune", "Devourer Cave", "Skylord Cave"] },
  { q: "ما الديناصور الذي يحمي المخيم تلقائياً؟", a: "Trike", opts: ["Parasaur", "Trike", "Stego", "Ankylo"] },
];

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId!;
  const userId = interaction.user.id;

  if (sub === "coinflip") {
    const cooldown = checkCooldown(userId, "coinflip", 10000);
    if (cooldown > 0) return interaction.reply({ embeds: [errorEmbed("كولداون", `انتظر ${Math.ceil(cooldown / 1000)} ثانية!`)], ephemeral: true });

    const amount = interaction.options.getInteger("amount", true);
    const choice = interaction.options.getString("choice", true);
    const user = await getOrCreateUser(userId, interaction.user.username, guildId);
    if (user.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${user.balance}** 🪙`)], ephemeral: true });

    const result = Math.random() < 0.5 ? "heads" : "tails";
    const won = choice === result;
    const delta = won ? amount : -amount;
    await db.update(usersTable).set({ balance: user.balance + delta, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));
    if (won) await addTransaction(guildId, userId, amount, "game_win", "فاز في Coinflip");

    const resultEmoji = result === "heads" ? "👑 نقش" : "🔄 كتابة";
    return interaction.reply({ embeds: [
      (won ? successEmbed : errorEmbed)(
        won ? "🎉 فزت!" : "😢 خسرت!",
        `العملة: **${resultEmoji}**\nاختيارك: **${choice === "heads" ? "👑 نقش" : "🔄 كتابة"}**\n${won ? `ربحت **${amount}** 🪙!` : `خسرت **${amount}** 🪙!`}\n💰 رصيدك: **${(user.balance + delta).toLocaleString()}** 🪙`
      )
    ] });
  }

  if (sub === "dice") {
    const cooldown = checkCooldown(userId, "dice", 15000);
    if (cooldown > 0) return interaction.reply({ embeds: [errorEmbed("كولداون", `انتظر ${Math.ceil(cooldown / 1000)} ثانية!`)], ephemeral: true });

    const amount = interaction.options.getInteger("amount", true);
    const user = await getOrCreateUser(userId, interaction.user.username, guildId);
    if (user.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${user.balance}** 🪙`)], ephemeral: true });

    const playerDice = Math.ceil(Math.random() * 6);
    const botDice = Math.ceil(Math.random() * 6);
    const diceEmojis = ["", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣"];

    if (playerDice > botDice) {
      const winAmt = Math.floor(amount * 1.5);
      await db.update(usersTable).set({ balance: user.balance + winAmt, updatedAt: new Date() })
        .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));
      await addTransaction(guildId, userId, winAmt, "game_win", "فاز في النرد");
      return interaction.reply({ embeds: [successEmbed("🎲 فزت!", `أنت: ${diceEmojis[playerDice]} vs البوت: ${diceEmojis[botDice]}\nربحت **${winAmt}** 🪙!\n💰 رصيدك: **${(user.balance + winAmt).toLocaleString()}** 🪙`)] });
    } else if (playerDice < botDice) {
      await db.update(usersTable).set({ balance: user.balance - amount, updatedAt: new Date() })
        .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));
      return interaction.reply({ embeds: [errorEmbed("🎲 خسرت!", `أنت: ${diceEmojis[playerDice]} vs البوت: ${diceEmojis[botDice]}\nخسرت **${amount}** 🪙!\n💰 رصيدك: **${(user.balance - amount).toLocaleString()}** 🪙`)] });
    } else {
      return interaction.reply({ embeds: [arkEmbed("🎲 تعادل!", `أنت: ${diceEmojis[playerDice]} vs البوت: ${diceEmojis[botDice]}\nتعادل! لم تخسر ولم تربح.\n💰 رصيدك: **${user.balance.toLocaleString()}** 🪙`)] });
    }
  }

  if (sub === "slots") {
    const cooldown = checkCooldown(userId, "slots", 20000);
    if (cooldown > 0) return interaction.reply({ embeds: [errorEmbed("كولداون", `انتظر ${Math.ceil(cooldown / 1000)} ثانية!`)], ephemeral: true });

    const amount = interaction.options.getInteger("amount", true);
    const user = await getOrCreateUser(userId, interaction.user.username, guildId);
    if (user.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${user.balance}** 🪙`)], ephemeral: true });

    const symbols = ["🦖", "🏹", "⚔️", "🐉", "💎", "🪙", "🔥"];
    const spin = () => symbols[Math.floor(Math.random() * symbols.length)]!;
    const s1 = spin(), s2 = spin(), s3 = spin();
    const line = `${s1} ${s2} ${s3}`;

    let multiplier = 0;
    let resultText = "";
    if (s1 === s2 && s2 === s3) {
      multiplier = s1 === "💎" ? 10 : s1 === "🦖" ? 7 : 5;
      resultText = `🎊 **JACKPOT! x${multiplier}!**`;
    } else if (s1 === s2 || s2 === s3 || s1 === s3) {
      multiplier = 2;
      resultText = "✨ **زوجين! x2!**";
    } else {
      multiplier = 0;
      resultText = "😢 **خسارة!**";
    }

    const delta = multiplier > 0 ? amount * (multiplier - 1) : -amount;
    await db.update(usersTable).set({ balance: user.balance + delta, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));
    if (delta > 0) await addTransaction(guildId, userId, delta, "game_win", "فاز في السلوتس");

    return interaction.reply({ embeds: [
      new EmbedBuilder()
        .setColor(delta >= 0 ? 0x57F287 : 0xED4245)
        .setTitle("🎰 سلوتس ARK")
        .setDescription(`## ${line}\n\n${resultText}\n\n${delta >= 0 ? `ربحت **${delta}** 🪙!` : `خسرت **${amount}** 🪙!`}\n💰 رصيدك: **${(user.balance + delta).toLocaleString()}** 🪙`)
        .setTimestamp()
    ] });
  }

  if (sub === "rps") {
    const cooldown = checkCooldown(userId, "rps", 10000);
    if (cooldown > 0) return interaction.reply({ embeds: [errorEmbed("كولداون", `انتظر ${Math.ceil(cooldown / 1000)} ثانية!`)], ephemeral: true });

    const amount = interaction.options.getInteger("amount", true);
    const playerChoice = interaction.options.getString("choice", true) as "rock" | "paper" | "scissors";
    const user = await getOrCreateUser(userId, interaction.user.username, guildId);
    if (user.balance < amount) return interaction.reply({ embeds: [errorEmbed("رصيد غير كافٍ", `رصيدك: **${user.balance}** 🪙`)], ephemeral: true });

    const choices: ("rock" | "paper" | "scissors")[] = ["rock", "paper", "scissors"];
    const botChoice = choices[Math.floor(Math.random() * 3)]!;
    const names: Record<string, string> = { rock: "🪨 حجر", paper: "📄 ورقة", scissors: "✂️ مقص" };
    const beats: Record<string, string> = { rock: "scissors", scissors: "paper", paper: "rock" };

    let result = "";
    let delta = 0;
    if (playerChoice === botChoice) { result = "🤝 تعادل!"; delta = 0; }
    else if (beats[playerChoice] === botChoice) { result = "🎉 فزت!"; delta = amount; await addTransaction(guildId, userId, amount, "game_win", "فاز في RPS"); }
    else { result = "😢 خسرت!"; delta = -amount; }

    await db.update(usersTable).set({ balance: user.balance + delta, updatedAt: new Date() })
      .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));

    return interaction.reply({ embeds: [
      new EmbedBuilder()
        .setColor(delta > 0 ? 0x57F287 : delta < 0 ? 0xED4245 : 0x5865F2)
        .setTitle(`✂️ ورقة حجر مقص — ${result}`)
        .setDescription(`أنت: **${names[playerChoice]}** vs البوت: **${names[botChoice]}**\n\n${delta > 0 ? `ربحت **${delta}** 🪙!` : delta < 0 ? `خسرت **${amount}** 🪙!` : "تعادل، لم تخسر شيئاً!"}\n💰 رصيدك: **${(user.balance + delta).toLocaleString()}** 🪙`)
        .setTimestamp()
    ] });
  }

  if (sub === "trivia") {
    const cooldown = checkCooldown(userId, "trivia", 30000);
    if (cooldown > 0) return interaction.reply({ embeds: [errorEmbed("كولداون", `انتظر ${Math.ceil(cooldown / 1000)} ثانية!`)], ephemeral: true });

    const q = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)]!;
    const shuffled = [...q.opts].sort(() => Math.random() - 0.5);
    const letters = ["🇦", "🇧", "🇨", "🇩"];
    const optText = shuffled.map((o, i) => `${letters[i]} ${o}`).join("\n");
    const correctLetter = letters[shuffled.indexOf(q.a)]!;

    await interaction.reply({ embeds: [
      new EmbedBuilder()
        .setColor(0xFF8C00)
        .setTitle("🦖 سؤال ARK — أجب خلال 15 ثانية!")
        .setDescription(`**${q.q}**\n\n${optText}\n\n*اكتب الحرف في الشات!*`)
        .setFooter({ text: "عندك 15 ثانية للإجابة" })
    ] });

    const filter = (m: any) => m.author.id === userId && letters.includes(m.content.trim().toUpperCase());
    try {
      const collected = await interaction.channel!.awaitMessages({ filter, max: 1, time: 15000, errors: ["time"] });
      const answer = collected.first()!.content.trim().toUpperCase();
      if (answer === correctLetter) {
        const reward = 150;
        const user = await getOrCreateUser(userId, interaction.user.username, guildId);
        await db.update(usersTable).set({ balance: user.balance + reward, updatedAt: new Date() })
          .where(and(eq(usersTable.discordId, userId), eq(usersTable.guildId, guildId)));
        await addTransaction(guildId, userId, reward, "game_win", "أجاب صح في التريفيا");
        await interaction.followUp({ embeds: [successEmbed("🎉 إجابة صحيحة!", `ربحت **${reward}** 🪙!\n💰 رصيدك الجديد: **${(user.balance + reward).toLocaleString()}** 🪙`)] });
      } else {
        await interaction.followUp({ embeds: [errorEmbed("❌ إجابة خاطئة!", `الإجابة الصحيحة: ${correctLetter} **${q.a}**`)] });
      }
    } catch {
      await interaction.followUp({ embeds: [errorEmbed("⏰ انتهى الوقت!", `الإجابة الصحيحة كانت: **${q.a}**`)] });
    }
  }
}
