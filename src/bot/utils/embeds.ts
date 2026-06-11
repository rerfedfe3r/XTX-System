import { EmbedBuilder, ColorResolvable } from "discord.js";

const CREDIT = "مبرمج بواسطة يوسف سيد Elkhouly • ARK Mobile Bot";

export function successEmbed(title: string, description: string) {
  return new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle(`✅ ${title}`)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}

export function errorEmbed(title: string, description: string) {
  return new EmbedBuilder()
    .setColor(0xED4245)
    .setTitle(`❌ ${title}`)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}

export function infoEmbed(title: string, description: string, color: ColorResolvable = 0x5865F2) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}

export function arkEmbed(title: string, description: string) {
  return new EmbedBuilder()
    .setColor(0xFF8C00)
    .setTitle(`🦖 ${title}`)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}

export function logEmbed(title: string, description: string, color: ColorResolvable = 0x5865F2) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: CREDIT })
    .setTimestamp();
}
