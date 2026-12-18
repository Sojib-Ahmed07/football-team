# ⚽ Football Teams

Add your players, rate them 1–10, pick who's playing and get two **genuinely balanced** teams.
Shuffle as often as you like: every result is fair, just different.

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · Drizzle ORM · Neon Postgres · Tailwind CSS 4

## Setup (first time)

1. **Install packages**
   ```bash
   npm install
   ```
2. **Create a Neon database** at https://console.neon.tech → New project → **Connect** → copy the connection string.
3. **Add the connection string**: copy `.env.example` to `.env.local` and paste it:
   ```
   DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
   ```
4. *(Optional)* **Player photos**: create a free account at https://cloudinary.com, copy the
   **API environment variable** from the dashboard and add it to the same env file:
   ```
   CLOUDINARY_URL="cloudinary://API_KEY:API_SECRET@CLOUD_NAME"
   ```
   Without it the app works fine and shows initials instead of photos.
5. **Set your admin login** (visitors can browse read-only; only the admin can change things) in the same env file:
   ```
   ADMIN_USERNAME="admin"
   ADMIN_PASSWORD="choose-a-long-password"
   ```
   Optional: `AUTH_SECRET` (any long random string) to sign the login cookie.
   Changing the password logs out every device.
6. **Create the tables**
   ```bash
   npm run db:migrate
   ```
7. *(Optional)* add 14 sample players: `npm run db:seed`
8. **Run it**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / run |
| `npm test` | Run the balancer tests |
| `npm run lint` | Type-check |
| `npm run db:generate` | Create a migration after you change `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to Neon |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm run db:seed` | Insert sample players |

## How the balancing works (`src/lib/balancer`)

Every possible split gets a **cost** (lower = fairer):

1. **Total**: difference in the teams' rating totals.
2. **Depth**: the two best players are split, and each team has a similar spread of ratings
   (stops "2 stars + 3 weak" vs "5 average", which feels unfair even when totals match).
3. **Positions**: one keeper each, defenders / midfielders / forwards spread evenly.
4. **Rules**: keep-apart / keep-together pairs (Rules page).

Up to 20 players, **every** split is checked; above that a randomised local search is used.
Instead of always returning the single best split (same teams every week), it collects every split
within a small tolerance of the best and picks one at random. That's **Shuffle**: it also remembers
the splits you've already seen this session and avoids repeating them.

*Strict / Normal / Relaxed* controls that tolerance.

## After a match

1. On **Make teams**, tap **Save match**.
2. After the game, open it from **Matches**, set the score, goals / assists / own goals and the ⭐ man of the match, then **Save result**.
3. The **Update ratings** popup suggests changes: winners up, losers down, bigger for big wins and upsets,
   small bonus for goals, assists and MOTM (see `src/lib/ratings.ts`). Edit any number, untick a player, or skip.
4. Changed your mind? **Undo rating changes** on the match puts every rating back. Deleting a match also undoes its ratings.

Every rating change (match, manual +/− on the Players page, undo) is stored in the `rating_changes` table.

## Updating an existing database

When you pull a new batch, run `npm run db:migrate` again to add any new tables/columns.

## Stats

- **/stats**: highlights (top scorer, assists, MOTM, best win rate, in form, longest streak),
  a sortable leaderboard (points per game, win %, goals…) with a minimum-games filter, and best partnerships.
- **/players/[id]**: a player's record, form, streaks, rating history chart, best teammates,
  toughest opponents and recent matches. Tap any player name to open it.

Stats only count **completed** matches (with a score). Logic: `src/lib/stats.ts` (unit-tested).

## Photos

Uploads go straight from the browser to Cloudinary using a short-lived signature made on the server
(`src/lib/cloudinary.ts`), so the API secret never reaches the browser. Images are stored at most
800×800 in the `football-team/players` folder, shown face-cropped, and deleted from Cloudinary when
a photo is replaced/removed or the player is deleted.

## Login

- One admin, set by `ADMIN_USERNAME` / `ADMIN_PASSWORD`. No accounts or roles.
- **Public (read-only):** home, players, player profiles, matches, match details and stats. Visitors don't see
  edit buttons, archived players, private player notes or rating bookkeeping.
- **Admin only:** *Make teams* and *Rules* (`src/proxy.ts` sends visitors to /login, and the pages call `requireAdmin()`),
  plus every add / edit / delete. Every server action checks `requireAdmin()` itself, so hidden buttons aren't the only guard.
- Pages call `isAdmin()` (`src/lib/auth.ts`) to decide whether to show edit controls.
- Log in with **Admin** at the top right. The session is a signed, http-only cookie that lasts 30 days. Log out with the ⎋ button.
- 8 wrong passwords in a row lock login for 10 minutes.

## Install on your phone (PWA)

The app can be installed like a normal app (own icon, full screen, no browser bar). It must be served over
**HTTPS**, so do this on your Vercel link, not on localhost.

- **Android (Chrome):** tap **Install app** in the header, or menu ⋮ → *Install app*.
- **iPhone (Safari):** tap **Share** → **Add to Home Screen** (the home page shows this tip once).
- **Desktop Chrome / Edge:** the install icon in the address bar, or **Install app** in the header.

Pages are always loaded fresh from the server; only the app's code and icons are cached.
Offline you'll see a friendly "You're offline" page.

## Deploy to Vercel

1. **Put the code on GitHub**
   ```bash
   git init
   git add .
   git commit -m "Football Teams"
   ```
   Create an empty repo on github.com, then follow its "push an existing repository" commands.
   `.env` is in `.gitignore`, so your passwords are **not** uploaded.
2. **Import it on Vercel**: https://vercel.com/new → pick the repo → Framework: Next.js (auto-detected).
3. **Environment variables** (Vercel → Project → Settings → Environment Variables), the same as your `.env`:
   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | your Neon connection string |
   | `ADMIN_USERNAME` | your login name |
   | `ADMIN_PASSWORD` | a long password |
   | `AUTH_SECRET` | optional, any long random string |
   | `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | for photos |
4. **Deploy.** Vercel builds and gives you a link like `https://football-team-xyz.vercel.app`.
5. **Database tables**: production uses the same Neon database, so the `npm run db:migrate` you ran locally
   already set it up. After future updates, run `npm run db:migrate` locally again before (or right after) pushing.
6. Open the link on your phone, log in as admin, and install it (see above). Share the same link with your group: they can browse without logging in.

Every `git push` redeploys automatically. Tip: in Neon you can make a separate **branch** for local
testing so experiments don't touch your real data; use its URL in your local `.env`.

## Project layout

```
src/
  app/                 pages (/, /login, /players, /players/[id], /teams, /matches, /matches/[id], /stats, /rules), manifest + server actions
  components/          UI (players manager, team generator, rules)
  db/schema.ts         Drizzle tables: players, player_links, matches, match_players, rating_changes
  lib/balancer/        the team-balancing algorithm (pure TS, unit-tested)
  lib/ratings.ts       after-match rating suggestions (unit-tested)
  lib/stats.ts         player stats, form, streaks, partnerships (unit-tested)
  lib/cloudinary*.ts   photo upload signing / delete
  lib/session.ts       signed login cookie (unit-tested) · lib/auth.ts requireAdmin()
  proxy.ts             sends logged-out visitors from admin-only pages to /login
public/                PWA icons, service worker (sw.js), offline page
  lib/validation.ts    zod schemas + "paste a list" parser
drizzle/               SQL migrations
```
