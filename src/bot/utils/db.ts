import { db, usersTable, guildSettingsTable, ticketsTable, warningsTable, transactionsTable } from "../../db/index.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { getRankForPoints } from "../config/ranks.js";

export { db, usersTable, guildSettingsTable, ticketsTable, warningsTable, transactionsTable };
export { eq, and, desc, sql };

export async function getOrCreateUser(discordId: string, username: string, guildId: string) {
  const existing = await db.select().from(usersTable)
    .where(and(eq(usersTable.discordId, discordId), eq(usersTable.guildId, guildId)))
    .limit(1);
  if (existing[0]) return existing[0];

  const rank = getRankForPoints(0);
  const newUser = {
    id: randomUUID(),
    discordId,
    username,
    guildId,
    points: 0,
    rank: rank.name,
    balance: 500,
    bank: 0,
    totalEarned: 0,
    messageCount: 0,
    isBanned: false,
  };
  await db.insert(usersTable).values(newUser);
  return newUser;
}

export async function getOrCreateGuildSettings(guildId: string) {
  const existing = await db.select().from(guildSettingsTable)
    .where(eq(guildSettingsTable.guildId, guildId)).limit(1);
  if (existing[0]) return existing[0];

  const newSettings = {
    id: randomUUID(),
    guildId,
    ticketCategoryId: null,
    ticketLogChannelId: null,
    staffRoleId: null,
    ownerRoleId: null,
    ticketCounter: 0,
  };
  await db.insert(guildSettingsTable).values(newSettings);
  return newSettings;
}

export async function updateUserPoints(discordId: string, guildId: string, pointsToAdd: number) {
  const user = await getOrCreateUser(discordId, "", guildId);
  const newPoints = Math.max(0, user.points + pointsToAdd);
  const newRank = getRankForPoints(newPoints);
  await db.update(usersTable)
    .set({ points: newPoints, rank: newRank.name, updatedAt: new Date() })
    .where(and(eq(usersTable.discordId, discordId), eq(usersTable.guildId, guildId)));
  return { user, newPoints, newRank, oldRank: getRankForPoints(user.points) };
}

export async function addTransaction(guildId: string, toUserId: string, amount: number, type: string, description: string, fromUserId?: string) {
  await db.insert(transactionsTable).values({
    id: randomUUID(),
    guildId,
    fromUserId: fromUserId ?? null,
    toUserId,
    amount,
    type,
    description,
  });
}
