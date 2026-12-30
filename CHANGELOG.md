# Changelog - Grand Yeti Auto (Frost City)

## Unreleased
- Lofi Water: a blue water tower in the middle of the city. Give to the Lofi Foundation's clean water wallet from your own wallet, paste the link, and the tap runs.
- Wallet app on the phone: a Sui wallet on the test network, opened with a passkey or Google.
- The game starts with a short lesson after the first call: walking, map, phone, fists, gun and driving, each learned by doing it. It can be skipped.
- The Glacier GT stands in Lofi's garage, and the first mission shows the way to it. A fourth bought car stands on the drive.
- Drivers stuck behind something shout, and after a while go round it, use the other side of the road or get out to fight. Never at a red light.
- People only talk to Lofi on foot and close by. In a car he only hears those he is about to run over.
- Cab drivers with a gun shoot over the bonnet, and everybody who chases Lofi finds a way round walls and cars.
- No more blinking patches: boxes that shared a face (shop fronts, lobbies, awnings, steps, fences) now each sit a hair apart.
- Voices: 201 recorded lines for Lofi, six kinds of citizens, officers, Black Ice, Marco, the car dealer and the cab driver. They replace the text bubbles. Captions for Lofi and the shops, and a volume slider.
- Cab rides: order one on the phone to a place or any spot on the map, ride in the back, skip or stop early. Drivers who are not paid get out; some give up, some keep chasing, some shoot.
- Street life: say hi to anybody and get a polite or a rude answer, couples walk hand in hand, friends gossip about Lofi, and people talk while they fight, winning or losing.
- Benches and new cafe tables in front of Slice & Steam can be sat on. Resting heals, and somebody may join him for a chat.
- The penalty keeper dives, splits, leaps, holds or pushes the ball away, and gets back on his feet.
- Tips on the loading picture and in the pause menu.
- Fist fighters on the street differ in nerve: some soon walk away, others follow you.
- Drift Night on Glacier Plaza and penalties on the snow pitch, where somebody walking past keeps goal.
- Fuel: tanks empty as you drive, with a gauge, a low-fuel warning, two gas stations, pay for what is missing, and fuel cans on the phone.
- Snowline Motors: seven cars to look at, paint and buy, or sell back. Your own four-bay garage next to Lofi's house keeps them, saved with the game.
- Controls can be changed: a table of keys for on foot and in a car, gamepad support with its own table, and on phones every touch button can be dragged, resized and saved. New map button on phones.
- New houses, garages and brick apartment blocks with neon shops, lit windows and chimney smoke.
- Short acted scenes in every shop: eating at Marco's, filling the car, the spray booth, the spa chair, trying a gun, changing clothes, cracking an ATM, sleeping at home. A tap skips them.
- Yeti Phone: new look, on its side and full screen on phones. New apps: Maps with GPS and cab rides, Missions, Music while walking, Camera with selfies, Settings. Friends text as the story moves on. Cars are delivered to the curb.
- Ice Cab: dropping off a passenger no longer breaks the game. Fares follow each other with a streak bonus.
- Low graphics on phones: a sharper picture than High used to have, drawn 30 times a second with much less work per frame, so the phone stays cooler. A Frame Rate setting (30 cooler / 60 smoother) appears on phones. Changing the graphics level now fully applies without a reload.
- Phones: a sharper picture at every graphics level, with smooth edges on Low and Medium. The game lowers the resolution only if frames run slow.
- Phones: tapping the "Enter Car" or shop prompt works, and the joystick only wakes in the lower left of the screen. New reload and car icons.
- Phones: the prologue call and flashback no longer play silently. Their sound runs through the game's own audio, and sound returns after leaving the page or locking the phone.
- M opens the map alone, without the pause menu on top. M, Tab or Esc closes it.
- One star is now two officers on foot who try to arrest Lofi and never shoot. Cars join at two stars, roadblocks at three, the chopper at four. Knocking out mission thugs no longer brings the police.
- Mission 1: the thugs outside Marco's stay and fight instead of wandering off.
- Lofi can climb out of the water onto boats and the pier, and up the high end of a ramp. Ramps are solid from the sides and the high end.
- Drivers react when their car is shot, crashed or on fire: they speed off, get out and run, or come out to argue.
- Phones: new brush lettering for places and cars.
- Snowy weather no longer hisses: it is a low, soft wind now, strongest in a blizzard.
- Lofi's house: welcome-home banner, prison bag, records, pinned photos, porch gear, and souvenirs that appear on the shelf after each mission. The mission marker is a low glow now, and daylight no longer leaks through the front wall.
- Harbour: container yard with a gantry crane, three fishing boats, and lamps, crates and bollards along the pier.
- Downtown: eight kinds of shopfront at street level with awnings, lit at night. The shops you can enter have painted window displays, and Marco's walls are dressed.
- Performance: each shop's still parts are merged, for up to a third fewer draw calls nearby.
- Story: each mission opens with a short acted scene, and beating Viktor leads to a proper ending with his arrest, a sunrise on the pier and an end card. Scenes can be skipped and play once.
- Beating the game parks Viktor's SUV outside Lofi's house.
- Hands: real fingers that close around grips, a trigger finger, and a left hand that stays on every gun while carrying, aiming and reloading. Patrol and gangsters carry the real gun models.
- Arm fur no longer looks like loose shards.
- Bright daylight no longer burns the snow white, on Low graphics above all. Mission markers fade as the camera enters them instead of flooding the picture.
- Fixed faint dark lines across the ground on High graphics.
- Saving: progress, outfit, fur, weight, magazines and volume are kept. The game saves by itself every 20 seconds, on the way to the main menu, and when the tab is hidden or closed.
- **Start Game** asks before erasing a save, and a new game now resets weapons, ammo, outfits, position and Lofi's car.
- Mission 02 can be finished: the respray at the end crashed on a missing function. The courier car no longer vanishes when left behind, losing it fails the mission, and failed attempts clean up their car.
- New test plays all five missions from start to payout.
- Phones: walking and driving buttons no longer show together, menus hide them, the joystick is visible, Nitro has a button, and hints describe touch controls. The title screen and HUD no longer overlap.
- Performance: new view budget (`js/graphics/view-budget.js`) skips what is off screen or too small to see. Phones start on Low graphics.
- Intro video compressed from 13.7 MB to 5.8 MB.
- Mountains: three of them reached into the streets at the north-east and south-east corners. The whole range now starts beyond the border forest, and a test keeps it there.
- The cash counter shows a plain amount.
- Shared links now show a title, text and picture.
- Removed the multiplayer room server, which the game never connected to.
- Added `CREDITS.md`.

## v8.0.0 - Codebase Cleanup & Reorganization
- Renamed all template directories, JS modules, CSS, and asset files into Frost City naming (`engine/`, `graphics/`, `city/`, `characters/`, `gameplay/`, `interface/`, `assets/models/gear/`, `assets/audio/sfx/`, `assets/audio/steps/`).
- Rewrote `README.md`, `CHANGELOG.md`, and headless test suite for Frost City.
- Removed unused dead template geometry methods (`World.tower`, `World.apartment`, `Coast.shell`, `Coast.terraces`) and cleaned leftover coastal/tropical comments and identifiers.
- Fixed Continue button mission count display (`/3` → `/5`).

## v7.x - Shops, Interiors & Living NPCs
- Added 5 enterable shops (**Slice & Steam**, **Spray n Drive**, **Cold Steel**, **Drip Lab**, **Alpine Spa**) plus drive-through **Gas Station** with explosive fuel pumps and animated attendant hose.
- Added open residential **Lofi's House** spawn/safehouse with full interior, solid furniture colliders, and owned Wardrobe.
- Added raw keyboard-driven shop menus (`↑↓` / `←→` / `Enter` / `Backspace`).
- Added living NPCs: 3D speech bubbles, bench sitting, sidewalk hangouts, boxer/shooter temperaments, and chunky/fat civilian variants.
- Added overeating/weight gain system at **Slice & Steam** (works across all body types & outfits) with sprint-to-burn-off.
- Added gun handling overhaul: two-handed Weaver pistol stance, shouldered long-gun grip, low-ready carry, per-weapon recoil, and reload animation (`R`).

## v6.x - Frost City World & Building Archetypes
- Rebuilt city layout with seed `2026`, central **Glacier Plaza** ice rink, single stunt ramp, **Glacier Lighthouse Pier**, and snow-capped Alpine mountains.
- Added 5 distinct base building archetypes (`bungalow`, `storey`, `storeyShop`, `shop`, `highrise`) + `fencedField` lots with street-art murals, icy gardens, fences, and walkable exterior staircases.
- Added realistic dual-layer snow-boot footprints (sunken snow holes vs. fading dry-ground tracks) for player and NPCs.
- Fixed left/right mirrored minimap orientation and added solid outer mountain perimeter bounds.

## v5.x - Yeti Characters & Mixamo Retargeter
- Built custom 18-bone sculpted 3D Yeti rig (`classic`, `slim`, `female`) with 7 outfit styles and 3-hit boxing combo.
- Added zero-dependency GLB parser and Mixamo-to-Yeti retargeter.
- Added CC0 3D `.glb` weapons and raw Frost City loading/title screen.
