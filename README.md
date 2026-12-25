# Ironhold: 3D Tactical Arena

A 3D first-person tactical shooter built with React, TypeScript, Tailwind CSS, Three.js, Firebase (Auth + Firestore), and an Express + WebSocket server for up to 10-player online PvP.

## Highlights

- **Pre-Game 3D Hangar & Skin Demo Studio**: Rotate a 360° turntable showcase of your operator, visible armor tier, boots tier, weapons, attachments, vehicles, and skin themes (`standard`, `forest`, `desert`, `snow`, `carbon`, `lava`) before deploying.
- **Three `120m × 120m` Maps**: **Outpost Meridian**, **Frostbite Relay**, and **Obsidian Foundry**, with a dynamic radar minimap and selectable match modes (Team Deathmatch / Free-For-All).
- **Solo vs Bots & 10-Player PvP**: Play offline against AI bots or host/join private rooms via room code or invite link (`?room=CODE`).
- **RPG Progression & Cloud Sync**: Google Sign-In with Firestore profile persistence, unlockable weapons, vehicles, equipment, skins, and the Predator TV-Guided Rocket launcher.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. This runs both the Vite frontend and the Express + WebSocket PvP server (`server.ts`).

### Scripts

- `npm run dev` — Run Vite dev server + WebSocket PvP backend via `tsx server.ts`
- `npm run build` — Build the production Vite SPA into `dist/`
- `npm run build:server` — Bundle `server.ts` into `dist-server/server.mjs`
- `npm run start:prod` — Serve `dist/` and `/ws` in production from `dist-server/server.mjs`
- `npm run lint` — TypeScript check (`tsc --noEmit`)

## Deploying to Vercel (Frontend)

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new). Vercel automatically picks up `vercel.json`:
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - SPA rewrite enabled for invite links (`/?room=CODE`)
3. **Important — Firebase Authorized Domains**:
   - In the Firebase Console, open **Authentication → Settings → Authorized domains** and add your Vercel domain (e.g., `your-project.vercel.app`) so Google Sign-In works.
4. **Online PvP WebSockets on Vercel**:
   - Vercel serves the static frontend cleanly (Solo vs Bots, 3D Hangar Studio, and Firebase progression work immediately).
   - Persistent WebSockets (`/ws`) for 10-player online PvP require a stateful Node.js host (`server.ts`). Deploy the backend using either:
     - **Render**: Connect this repo using the included `render.yaml` Blueprint.
     - **Docker / Railway / Fly.io / Cloud Run**: Use the included `Dockerfile`.
   - Once the PvP server is live, set `VITE_WS_URL` in Vercel **Project Settings → Environment Variables**:
     ```env
     VITE_WS_URL=wss://your-pvp-server.onrender.com/ws
     ```
   - Redeploy Vercel so the Vite build picks up `VITE_WS_URL`.

## Firebase Security Rules

`firebase-applet-config.json` contains public Firebase Web SDK configuration (safe to commit to GitHub; access is enforced by Firestore Security Rules). To deploy updated rules:

```bash
firebase deploy --only firestore:rules
```
