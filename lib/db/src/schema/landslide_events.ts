import { pgTable, text, serial, timestamp, real, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const landslideEventsTable = pgTable("landslide_events", {
  id: serial("id").primaryKey(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  date: timestamp("date").notNull(),
  severity: text("severity").notNull(),
  casualties: integer("casualties").default(0),
  area: text("area").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertLandslideEventSchema = createInsertSchema(landslideEventsTable).omit({ id: true, createdAt: true });
export type InsertLandslideEvent = z.infer<typeof insertLandslideEventSchema>;
export type LandslideEvent = typeof landslideEventsTable.$inferSelect;
