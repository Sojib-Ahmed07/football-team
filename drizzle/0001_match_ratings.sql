CREATE TYPE "public"."rating_reason" AS ENUM('match', 'manual', 'revert');--> statement-breakpoint
CREATE TYPE "public"."ratings_status" AS ENUM('pending', 'applied', 'skipped');--> statement-breakpoint
CREATE TABLE "rating_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"match_id" uuid,
	"old_rating" real NOT NULL,
	"new_rating" real NOT NULL,
	"reason" "rating_reason" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "ratings_status" "ratings_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "rating_changes" ADD CONSTRAINT "rating_changes_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating_changes" ADD CONSTRAINT "rating_changes_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rating_changes_player_idx" ON "rating_changes" USING btree ("player_id","created_at");--> statement-breakpoint
CREATE INDEX "rating_changes_match_idx" ON "rating_changes" USING btree ("match_id");