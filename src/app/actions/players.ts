"use server";

import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { matchPlayers, playerLinks, players, ratingChanges } from "@/db/schema";
import { cloudinaryEnabled, createUploadSignature, destroyPhoto, isOwnPhoto } from "@/lib/cloudinary";
import { parseBulkPlayers, playerInputSchema, ratingSchema } from "@/lib/validation";

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

const idSchema = z.string().uuid();

function refresh() {
  revalidatePath("/", "layout");
}

/** Photo fields from the form: "" means "no photo". Only our own Cloudinary uploads are accepted. */
function photoFromForm(formData: FormData): { photoUrl: string | null; photoPublicId: string | null } | "invalid" | "unchanged" {
  if (!formData.has("photoUrl")) return "unchanged";
  const url = String(formData.get("photoUrl") ?? "").trim();
  const publicId = String(formData.get("photoPublicId") ?? "").trim();
  if (!url && !publicId) return { photoUrl: null, photoPublicId: null };
  if (!isOwnPhoto(url, publicId)) return "invalid";
  return { photoUrl: url, photoPublicId: publicId };
}

/** Signed parameters so the browser can upload one photo straight to Cloudinary. */
export async function getPhotoUploadSignature() {
  await requireAdmin();
  if (!cloudinaryEnabled()) return { ok: false as const, message: "Photo uploads aren't set up. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env." };
  return { ok: true as const, ...createUploadSignature()! };
}

function fromForm(formData: FormData) {
  return {
    name: formData.get("name") ?? "",
    nickname: formData.get("nickname") ?? "",
    rating: formData.get("rating") ?? "",
    position: formData.get("position") ?? "MID",
    notes: formData.get("notes") ?? "",
  };
}

export async function createPlayer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = playerInputSchema.safeParse(fromForm(formData));
  if (!parsed.success) {
    return { ok: false, message: "Please fix the errors.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const photo = photoFromForm(formData);
  if (photo === "invalid") return { ok: false, message: "That photo couldn't be verified. Upload it again." };
  await getDb()
    .insert(players)
    .values({ ...parsed.data, ...(photo === "unchanged" ? {} : photo) });
  refresh();
  return { ok: true, message: `${parsed.data.name} added.` };
}

export async function updatePlayer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Unknown player." };
  const parsed = playerInputSchema.safeParse(fromForm(formData));
  if (!parsed.success) {
    return { ok: false, message: "Please fix the errors.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const photo = photoFromForm(formData);
  if (photo === "invalid") return { ok: false, message: "That photo couldn't be verified. Upload it again." };
  const db = getDb();
  const [before] = await db
    .select({ rating: players.rating, photoPublicId: players.photoPublicId })
    .from(players)
    .where(eq(players.id, id.data));
  if (!before) return { ok: false, message: "Unknown player." };
  const update = db
    .update(players)
    .set({ ...parsed.data, ...(photo === "unchanged" ? {} : photo) })
    .where(eq(players.id, id.data));
  if (before.rating !== parsed.data.rating) {
    await db.batch([
      update,
      db.insert(ratingChanges).values({
        playerId: id.data,
        oldRating: before.rating,
        newRating: parsed.data.rating,
        reason: "manual",
      }),
    ]);
  } else {
    await update;
  }
  // The old photo was replaced or removed: delete it from Cloudinary.
  if (photo !== "unchanged" && before.photoPublicId && before.photoPublicId !== photo.photoPublicId) {
    await destroyPhoto(before.photoPublicId);
  }
  refresh();
  return { ok: true, message: "Saved." };
}

export async function setPlayerRating(id: string, rating: number): Promise<ActionState> {
  await requireAdmin();
  const pid = idSchema.safeParse(id);
  const r = ratingSchema.safeParse(rating);
  if (!pid.success || !r.success) return { ok: false, message: "Invalid rating." };
  const db = getDb();
  const [before] = await db.select({ rating: players.rating }).from(players).where(eq(players.id, pid.data));
  if (!before) return { ok: false, message: "Unknown player." };
  if (before.rating === r.data) return { ok: true };
  await db.batch([
    db.update(players).set({ rating: r.data }).where(eq(players.id, pid.data)),
    db.insert(ratingChanges).values({
      playerId: pid.data,
      oldRating: before.rating,
      newRating: r.data,
      reason: "manual",
    }),
  ]);
  refresh();
  return { ok: true };
}

export async function setPlayerArchived(id: string, archived: boolean): Promise<ActionState> {
  await requireAdmin();
  const pid = idSchema.safeParse(id);
  if (!pid.success) return { ok: false, message: "Unknown player." };
  await getDb().update(players).set({ archived }).where(eq(players.id, pid.data));
  refresh();
  return { ok: true, message: archived ? "Player archived." : "Player restored." };
}

/** Hard delete only works for players with no match history; otherwise archive them. */
export async function deletePlayer(id: string): Promise<ActionState> {
  await requireAdmin();
  const pid = idSchema.safeParse(id);
  if (!pid.success) return { ok: false, message: "Unknown player." };
  const db = getDb();
  const history = await db
    .select({ id: matchPlayers.id })
    .from(matchPlayers)
    .where(eq(matchPlayers.playerId, pid.data))
    .limit(1);
  if (history.length) {
    return { ok: false, message: "This player has match history. Archive them instead." };
  }
  const [gone] = await db.delete(players).where(eq(players.id, pid.data)).returning({ photoPublicId: players.photoPublicId });
  await destroyPhoto(gone?.photoPublicId);
  refresh();
  return { ok: true, message: "Player deleted." };
}

export async function bulkAddPlayers(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const text = String(formData.get("bulk") ?? "");
  const defaultRating = ratingSchema.catch(5).parse(formData.get("defaultRating") ?? 5);
  const { rows, errors } = parseBulkPlayers(text, defaultRating);
  if (!rows.length) {
    return { ok: false, message: errors[0] ?? "Paste at least one name (one per line)." };
  }
  await getDb().insert(players).values(rows);
  refresh();
  return {
    ok: true,
    message: `Added ${rows.length} player${rows.length === 1 ? "" : "s"}.${errors.length ? ` Skipped: ${errors.join("; ")}` : ""}`,
  };
}

/* ---------------- keep apart / keep together rules ---------------- */

const linkSchema = z
  .object({
    a: idSchema,
    b: idSchema,
    type: z.enum(["apart", "together"]),
  })
  .refine((v) => v.a !== v.b, { message: "Pick two different players." });

export async function addPlayerLink(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = linkSchema.safeParse({
    a: formData.get("a"),
    b: formData.get("b"),
    type: formData.get("type"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid rule." };
  const [a, b] = [parsed.data.a, parsed.data.b].sort();
  const db = getDb();
  // One rule per pair: replace whatever existed before.
  await db
    .delete(playerLinks)
    .where(
      or(
        and(eq(playerLinks.playerAId, a), eq(playerLinks.playerBId, b)),
        and(eq(playerLinks.playerAId, b), eq(playerLinks.playerBId, a)),
      ),
    );
  await db.insert(playerLinks).values({ playerAId: a, playerBId: b, type: parsed.data.type });
  refresh();
  return { ok: true, message: "Rule saved." };
}

export async function removePlayerLink(id: string): Promise<ActionState> {
  await requireAdmin();
  const pid = idSchema.safeParse(id);
  if (!pid.success) return { ok: false };
  await getDb().delete(playerLinks).where(eq(playerLinks.id, pid.data));
  refresh();
  return { ok: true, message: "Rule removed." };
}
