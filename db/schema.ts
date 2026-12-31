import { pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const feedback = pgTable("feedback", {
  id: uuid().primaryKey(),
  name: varchar({ length: 80 }).notNull(),
  message: varchar({ length: 2000 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
