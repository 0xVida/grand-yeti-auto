# Grand Yeti Auto: Frost City

A 3D open-world winter sandbox in the browser starring Lofi the Yeti, built with Three.js, Vite, and Sui for CLAY Hackathon III.

Drive around Frost City, walk into shops, run 5 story missions, take cab fares, dodge Frost Patrol, and sync your garage, gear, and YetiCoin ($YETI) balance to Sui testnet when you save.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`. The game plays out of the box without any keys or wallet setup. If you want to enable the on-chain economy, gas sponsorship, or Google zkLogin, copy `.env.example` to `.env` and fill in the values.

Scripts:
- `npm run dev` starts the local dev server on `:5173` (also mounts `/api/gas-relay` locally)
- `npm run build` outputs the production bundle to `dist/`
- `npm run preview` serves the built `dist/` folder
- `npm test` runs all 16 headless Node test suites

## What is in the city

- **Open world**: 8x8 street grid with Glacier Plaza (ice rink and stunt ramp), Frost Downtown, Alpine Village, Snowpine Heights, Aurora Lodges, Glacier Lighthouse Pier, and surrounding mountain border.
- **Enterable places**: Lofi's House (spawn, rest/save, wardrobe, ringing prologue phone), Lofi's Garage, Snowline Motors, Slice & Steam, Spray n Drive, Cold Steel, Drip Lab, Alpine Spa, gas stations, and FrostBank ATMs.
- **Characters and combat**: Procedural 18-bone Yeti rig with multiple builds and outfits, boxing combos and guard, firearms with recoil and reload, Mixamo animation retargeting, overeating weight gain (burn it off by sprinting), and 5-tier Frost Patrol chases with arrest logic and helicopter support.
- **Vehicles and radio**: Snow-drift driving, nitro boost, progressive car damage, four FM radio stations with DJ chatter, plus a Frost Patrol scanner when driving cruisers.
- **Missions and side jobs**: 5 Frost City storyline missions with voiced prologue cutscene, guided beginner tutorial, Yeti OS phone (`P`), Ice Cab pickups, drift contest, and snow pitch penalties.
- **Mobile landscape support**: Touch joystick, swipe camera, on-foot and driving buttons, and a button layout editor.

## Sui integration

### YetiPay (in-game phone, press `P`)
- **SUI tab**: WebAuthn passkey wallet (plus optional Enoki Google zkLogin) on Sui testnet for send/receive and faucet access.
- **Assets tab**: Syncs your in-game **YetiCoin (`$YETI`)** cash, owned **Vehicles** (starter Glacier GT, showroom cars, hijacked rides parked in your garage, Spray n Drive resprays, and wrecked-car burns), **Outfits**, **Weapons**, and **Mission Badges** in a single atomic PTB when you save (`move/`, `wallet/assets.js`).
- **Zero-SUI gas relay**: `api/gas-relay.js` co-signs Save Sync transactions using Sui address-balance gas (`payment: []`) when `FROST_GAS_KEY` is configured on the server, so players can sync on testnet with 0 SUI. Falls back to normal player-paid gas when unset.
- **$LOFI VIP tab**: Read-only Sui mainnet check (`wallet/lofi-vip.js`) for `$LOFI` holders that unlocks and spawns a VIP `$LOFI` Frost Supercar outside Lofi's House.

To publish the Move package on Sui testnet:

```bash
cd move
sui move test
sui client publish --gas-budget 100000000
```

Put the published package ID and `YetiTreasury` object ID into `VITE_FROST_PACKAGE_ID` and `VITE_YETI_TREASURY_ID` in `.env`. Without them, YetiPay stays in preview mode and shows your pending save diff.

### Glacier Plaza Water Drive
The blue water tower in Glacier Plaza (`js/city/lofi-water.js`, `wallet/water-check.js`) lets players paste a Sui mainnet transaction digest for a donation sent to the Lofi Foundation clean-water address (`donate.lofifoundation.com`). The game checks mainnet read-only, turns on the plaza water tap, and rewards in-game street cash. Each digest can only be claimed once.

## Controls

| Key | Action |
|---|---|
| `WASD` / Arrows | Move / Drive |
| `Shift` | Sprint / Nitro |
| `Space` | Jump / Handbrake |
| `F` | Enter / Exit car |
| `G` | Interact |
| `LMB` / `RMB` | Attack / Fire, Guard / Aim |
| `R` | Reload / Next radio station |
| `1-5` / `Q` `E` | Switch weapons |
| `P` | Open phone |
| `M` / `Tab` | Full map |
| `Y` / `T` / `N` | Weather / Time / Mute |
| `Esc` | Pause and settings |

Progress autosaves every 20 seconds and when returning to the main menu.

## Layout

```text
api/            Serverless gas relay (/api/gas-relay)
assets/         Audio, radio, 3D gear, Mixamo clips, fonts, UI art
css/            Main HUD, controls, and phone stylesheets
js/             Engine, graphics, city, characters, gameplay, interface, main loop
move/           Sui Move package (yeti_coin, frost_city) and compiled bytecode
tests/          16 headless Node test suites
wallet/         Passkey/zkLogin vault, save-sync PTB builder, relay client, VIP & water checks
```

## License

MIT. Copyright (c) 2026 0xVida. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).
