import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const positionEnum = pgEnum("position", ["GK", "DEF", "MID", "FWD"]);
export const teamSideEnum = pgEnum("team_side", ["A", "B"]);
export const matchStatusEnum = pgEnum("match_status", ["planned", "completed", "cancelled"]);
export const linkTypeEnum = pgEnum("link_type", ["apart", "together"]);
export const ratingsStatusEnum = pgEnum("ratings_status", ["pending", "applied", "skipped"]);
export const ratingReasonEnum = pgEnum("rating_reason", ["match", "manual", "revert"]);

/** A player in your group. `rating` is 1.0 – 10.0. */
export const players = pgTable(
  "players",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    nickname: text("nickname"),
    rating: real("rating").notNull().default(5),
    position: positionEnum("position").notNull().default("MID"),
    /** Archived players are hidden from lists but keep their match history. */
    archived: boolean("archived").notNull().default(false),
    notes: text("notes"),
    /** Cloudinary secure_url and public_id of the player's photo. */
    photoUrl: text("photo_url"),
    photoPublicId: text("photo_public_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("rating_range", sql`${t.rating} >= 1 and ${t.rating} <= 10`),
    index("players_archived_idx").on(t.archived),
  ],
);

/** Pairs of players that should be on different teams ("apart") or the same team ("together"). */
export const playerLinks = pgTable(
  "player_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerAId: uuid("player_a_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    playerBId: uuid("player_b_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    type: linkTypeEnum("type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("player_links_pair_uq").on(t.playerAId, t.playerBId),
    check("player_links_distinct", sql`${t.playerAId} <> ${t.playerBId}`),
  ],
);

/** A game night. Teams are stored in match_players. */
export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title"),
    playedAt: timestamp("played_at", { withTimezone: true }).notNull().defaultNow(),
    status: matchStatusEnum("status").notNull().default("planned"),
    scoreA: integer("score_a"),
    scoreB: integer("score_b"),
    teamAName: text("team_a_name").notNull().default("Team A"),
    teamBName: text("team_b_name").notNull().default("Team B"),
    /** Rating-sum difference at the moment the teams were saved. */
    ratingDiff: real("rating_diff"),
    /** Whether the after-match rating changes were applied, skipped, or still waiting. */
    ratingsStatus: ratingsStatusEnum("ratings_status").notNull().default("pending"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("matches_played_at_idx").on(t.playedAt)],
);

export const matchPlayers = pgTable(
  "match_players",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "restrict" }),
    team: teamSideEnum("team").notNull(),
    /** Snapshot of the player's rating & position when the match was saved. */
    ratingAtTime: real("rating_at_time").notNull(),
    positionAtTime: positionEnum("position_at_time").notNull(),
    goals: integer("goals").notNull().default(0),
    assists: integer("assists").notNull().default(0),
    ownGoals: integer("own_goals").notNull().default(0),
    isMotm: boolean("is_motm").notNull().default(false),
  },
  (t) => [
    uniqueIndex("match_players_match_player_uq").on(t.matchId, t.playerId),
    index("match_players_player_idx").on(t.playerId),
  ],
);

/** Every change to a player's rating: after a match, by hand, or a revert. */
export const ratingChanges = pgTable(
  "rating_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
    oldRating: real("old_rating").notNull(),
    newRating: real("new_rating").notNull(),
    reason: ratingReasonEnum("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("rating_changes_player_idx").on(t.playerId, t.createdAt),
    index("rating_changes_match_idx").on(t.matchId),
  ],
);

export const playersRelations = relations(players, ({ many }) => ({
  matchEntries: many(matchPlayers),
  ratingChanges: many(ratingChanges),
}));

export const matchesRelations = relations(matches, ({ many }) => ({
  players: many(matchPlayers),
  ratingChanges: many(ratingChanges),
}));

export const ratingChangesRelations = relations(ratingChanges, ({ one }) => ({
  player: one(players, { fields: [ratingChanges.playerId], references: [players.id] }),
  match: one(matches, { fields: [ratingChanges.matchId], references: [matches.id] }),
}));

export const matchPlayersRelations = relations(matchPlayers, ({ one }) => ({
  match: one(matches, { fields: [matchPlayers.matchId], references: [matches.id] }),
  player: one(players, { fields: [matchPlayers.playerId], references: [players.id] }),
}));

export const playerLinksRelations = relations(playerLinks, ({ one }) => ({
  playerA: one(players, { fields: [playerLinks.playerAId], references: [players.id] }),
  playerB: one(players, { fields: [playerLinks.playerBId], references: [players.id] }),
}));

export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;
export type PlayerLink = typeof playerLinks.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type MatchPlayer = typeof matchPlayers.$inferSelect;
export type RatingChange = typeof ratingChanges.$inferSelect;
export type Position = (typeof positionEnum.enumValues)[number];
export type TeamSide = (typeof teamSideEnum.enumValues)[number];
