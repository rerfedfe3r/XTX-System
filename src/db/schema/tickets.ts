import { pgTable, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ticketsTable = pgTable("tickets", {
  id: text("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  channelId: text("channel_id").notNull().unique(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("open"),
  ticketNumber: integer("ticket_number").notNull(),
  claimedBy: text("claimed_by"),
  claimedByName: text("claimed_by_name"),
  closedBy: text("closed_by"),
  closedAt: timestamp("closed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTicketSchema = createInsertSchema(ticketsTable).omit({ createdAt: true });
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Ticket = typeof ticketsTable.$inferSelect;

export const guildSettingsTable = pgTable("guild_settings", {
  id: text("id").primaryKey(),
  guildId: text("guild_id").notNull().unique(),
  ticketCategoryId: text("ticket_category_id"),
  ticketLogChannelId: text("ticket_log_channel_id"),
  staffRoleId: text("staff_role_id"),
  ownerRoleId: text("owner_role_id"),
  ticketCounter: integer("ticket_counter").notNull().default(0),
  modLogChannelId: text("mod_log_channel_id"),
  modLogViewRoleId: text("mod_log_view_role_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertGuildSettingsSchema = createInsertSchema(guildSettingsTable).omit({ createdAt: true, updatedAt: true });
export type InsertGuildSettings = z.infer<typeof insertGuildSettingsSchema>;
export type GuildSettings = typeof guildSettingsTable.$inferSelect;
