import { z } from "zod";

export const positionSchema = z.enum(["GK", "DEF", "MID", "FWD"]);

export const ratingSchema = z.coerce
  .number({ message: "Rating must be a number" })
  .min(1, "Rating must be at least 1")
  .max(10, "Rating can't be more than 10")
  .transform((n) => Math.round(n * 10) / 10);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const playerInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
  nickname: optionalText(30),
  rating: ratingSchema,
  position: positionSchema,
  notes: optionalText(300),
});

export type PlayerInput = z.infer<typeof playerInputSchema>;

/** "Rakib 8 FWD" / "Rakib, 7.5, GK" / "Rakib" -> one player per line. */
export function parseBulkPlayers(text: string, defaultRating = 5) {
  const rows: PlayerInput[] = [];
  const errors: string[] = [];
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const parts = line.split(/[,\t;]+|\s+(?=\d|GK\b|DEF\b|MID\b|FWD\b)/i).map((p) => p.trim()).filter(Boolean);
      let name = parts[0] ?? "";
      let rating = defaultRating;
      let position: "GK" | "DEF" | "MID" | "FWD" = "MID";
      for (const p of parts.slice(1)) {
        const up = p.toUpperCase();
        if (/^\d+(\.\d+)?$/.test(p)) rating = Number(p);
        else if (up === "GK" || up === "DEF" || up === "MID" || up === "FWD") position = up;
        else name = `${name} ${p}`;
      }
      const parsed = playerInputSchema.safeParse({ name, rating, position });
      if (parsed.success) rows.push(parsed.data);
      else errors.push(`Line ${i + 1}: ${parsed.error.issues[0]?.message ?? "invalid"}`);
    });
  return { rows, errors };
}
