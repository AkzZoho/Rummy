# Rummy

A real-time, online 13-card Indian Rummy game for 2-6 players. Create a room, share the 4-letter
code with friends, and play together in the browser.

## Stack

- **server/** - Node.js + Express + Socket.IO. Holds all game state (in-memory) and enforces the
  rules: dealing, draw/discard, turn order, drop, and validating a "declare" (win) attempt.
- **client/** - React + Vite. The table UI: your hand, opponents' card counts, the draw/discard
  piles, and round results.

## Rules implemented

- 2 standard decks (108 cards including 4 printed jokers) are shuffled together; 13 cards are
  dealt to each player.
- One card is drawn to set the **wildcard rank** for the round (in addition to the printed jokers).
- On your turn: draw one card (from the closed deck or the discard pile), then either discard a
  card or **Declare**.
- A declared hand is checked automatically: it must split into four groups (three of 3 cards, one
  of 4) that are each a valid **set** (same rank, distinct suits) or **sequence** (3-4 consecutive
  cards, same suit), with at least two sequences and at least one *pure* sequence (no jokers used).
- **Drop**: leave the round early for a reduced penalty (20 points before you've drawn a card, 40
  after). A wrong declare costs 80 points and knocks you out of the round.
- Losing hands are scored by their best possible leftover-card value (capped at 80); the winner
  scores 0. Scores accumulate across rounds if you hit "Play Again".

## Running locally

Requires Node.js 18+.

```bash
# terminal 1 - server (http://localhost:4000)
cd server
npm install
npm run dev

# terminal 2 - client (http://localhost:5173)
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in a couple of browser tabs (or share your machine's LAN IP with
friends) to play. The Vite dev server proxies Socket.IO requests to the server on port 4000.

### Production build

```bash
cd client && npm run build
cd ../server && npm start
```

The server serves the built client from `client/dist` and listens on `PORT` (default `4000`).

## Deploying to Zoho Catalyst (AppSail)

The app is set up as a single self-contained unit for this: `server/` builds the client and
serves it itself (`npm run build` copies `client/dist` into `server/public`), and it already
reads the port from `process.env.PORT`, which AppSail sets automatically. `server/app-config.json`
holds the AppSail config (`command`, `stack`, `memory`, and a `predeploy` script that runs the
build).

1. Install the CLI and log in:
   ```bash
   npm i -g zcatalyst-cli
   catalyst login
   ```
2. From the `server/` directory, initialize a Catalyst project (or link one if you already have
   one):
   ```bash
   cd server
   catalyst init
   ```
   When prompted for resources, choose **AppSail**, then **Catalyst-Managed Runtime** and
   **Node.js**, and point it at the current directory. The CLI will create/update
   `app-config.json` here (it fills in a machine-specific `buildPath` - keep the `command`,
   `stack`, `memory`, and `scripts` values already in the file, or re-add them if the CLI
   overwrites them).
3. Deploy:
   ```bash
   catalyst deploy
   ```
   This zips up `server/` (running the `predeploy` script first, which installs deps and builds
   the client into `server/public`) and pushes it to your Catalyst project. Once it's live,
   Catalyst gives you the AppSail service URL to share.

If you'd rather deploy from the Catalyst web console, upload/point it at the `server/` directory
the same way - just make sure `npm run build` has been run first (or is configured as the
predeploy step) so `server/public` exists.

## Tests

The core rummy logic (hand validation, scoring, room/turn state machine) has unit tests:

```bash
cd server
npm test
```
