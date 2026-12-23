# Stay In Your Lane

Standalone mobile-first web game published by **The Map Organization** ([themaporg.com](https://themaporg.com)).

Five stages: Adolescent Kid Highway → Teenage City → Young Adult → Full-Grown Adult → Ocean Retirement Yacht and the final boss, The Clock of Time.

## Play locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Controls

- **Phones / touch:** drag or swipe left/right to steer, tap the left or right side to change lanes, swipe up to jump. The bottom button bar stays hidden so the 9:16 view stays clear. A short hint appears on the first touch run: `Drag / Swipe ← → to Steer • Swipe ↑ to Jump`.
- **Desktop / non-touch:** **LEFT / ▲ JUMP / RIGHT** buttons, plus keyboard `A` / `←`, `D` / `→`, `W` / `↑` / `Space`.
- **Touch / Buttons** pill in the top bar switches modes.
- Speed: Cruise (Slow), Normal, Fast

Store, dock, and Endless Side Highway mouths use wide glowing aprons, high-contrast curbs, and animated entry chevrons so pull-offs stay visible from far down the road on a phone. After each stop, a bold Outcome Card names the choice, the point change, and a one-line explanation for about 2.5 seconds.

Trap and lure characters stand on the sidewalk, curb, or dock edge beside each entrance and point toward the open driveway. Touching one pulls you into that store, dock, or Endless Side Highway so the visit can deduct points. Those entrance characters never restart the stage, and road hazards stay out of the entry lane.

Life Points drain while you cruise, recharge at nourishment stops, and must meet each stage target before you can advance. Stage 1 rides a bicycle, Stage 2 a sports car, Stage 3 a young-adult sedan, Stage 4 an executive SUV, and Stage 5 a luxury yacht. Once you have children, the mother and that exact number of children chase behind you and drain Life Points if they catch up.

Personal best Life Points and Highest Stage Reached are stored in `localStorage`.

## Endless Losing Side Highways

Every stage can open a wide branching side highway, or a side ocean channel in Stage 5. Lure characters wave out front beside a glowing **TURN THIS WAY** sign. Regular reward and penalty stops stay normal pull-ins. Steering into a side highway or channel enters the Endless Losing Highway. Along that route, luminous escape ramps such as **BACK TO MAIN HIGHWAY**, **BETTER CHOICE EXIT**, and **RETURN TO YOUR LANE** appear so a player can merge back with **GOOD CHOICE! BACK IN YOUR LANE!**. If the player stays until the hidden 45 seconds run out, a bold **YOU CHOSE THE WRONG ROUTE** lesson names the trap and stays up for about 2.8 seconds with a low warning chime. Then the run resets with **ENDLESS HIGHWAY — BACK TO START!** and **3 → 2 → 1 → START!**. The optional rewarded-ad escape stays available once per stage while you are still on the endless route.

Stage 1 never-grow-up loops include **Endless Arcade / Video Game Loop** and **Never-Grow-Up Playland**. Stage 5 channels use scammer and bad-investment lures.

## Publish

This is a static Vite app. Build with `npm run build` and host the `dist/` folder. `vercel.json` and `public/_redirects` send unknown routes to `index.html` so `/privacy` and `/terms` work. Set `VITE_ADSENSE_CLIENT_ID` before a live ads build, and keep `public/ads.txt`, `/privacy`, and `/terms` in the published output.

For CrazyGames, itch.io, and GameDistribution, run `npm run build:portal`. That writes a self-contained folder at `dist-portal/` with relative asset paths, plus `stay-in-your-lane-portal.zip` for upload.

## Ads

Copy `.env.example` to `.env` and set `VITE_ADSENSE_CLIENT_ID` to a Google AdSense publisher ID (`ca-pub-…`) to enable live H5 Games Ads on the hosted site.

When the game is hosted on CrazyGames, it auto-detects CrazyGames SDK v3 and uses that portal’s midgame and rewarded ads instead.

Interstitial breaks can appear at stage changes and restarts, with at least 3 minutes between breaks. Watching the optional rewarded second-chance ad restarts that same cooldown. The game loop and audio pause during an ad and resume afterward.

With no Publisher ID and no CrazyGames SDK, the game uses **Demo Preview Mode**: a 5-second simulated rewarded break, and no interstitial interruptions. The second chance is optional and limited to once per stage.

`index.html` loads the AdSense script for `ca-pub-4544996934098348`, and `public/ads.txt` lists `google.com, pub-4544996934098348, DIRECT, f08c47fec0942fa0`.

## Sponsors

Edit `src/sponsors.ts` to drop brand names and taglines onto positive stops:

- Bank
- Gym
- Wellness Clinic
- Family Trust Vault
- Starting Businesses
- Going Back to School

Leave `sponsorName` and `tagline` empty to keep the unbranded game names.

## Compliance pages

- `/privacy` — Privacy Policy (local storage + Google AdSense / H5 Games Ads)
- `/terms` — Terms of Use

## Character art

`public/characters-9x16.png` is the 9:16 Character Select artwork.
