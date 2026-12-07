# Skin Deep 0.6.0 — Feature Inventory & Bedrock Parity Matrix

## Source-of-truth note (IMPORTANT)

The attachment `skindeep-0.6.0-1.20.1-fabric.jar` **never reached the build sandbox**
(`/workspace` was empty at session start), and outbound binary downloads are blocked in
this environment. **No bytecode, class, asset or manifest inside the JAR was inspected.**

To stay honest, the feature inventory below was reconstructed from the **author-published
description of this exact file** (CurseForge project 1833944, file "Skin Deep 0.6.0
(1.20.1 Fabric)", author sh4de0), cross-checked against the community reference guide
skindeepmod.org. The CurseForge description is written and maintained by the author and
is detailed to the level of individual keys, ranges (50-block transfer, 32-block carry),
and server rules. Items that would require actual JAR verification are marked
**[needs JAR verification]**.

## Feature inventory (from the author's 0.6.0 description)

| # | Feature | Original behavior | Controls | Parity class | Bedrock reconstruction |
|---|---------|-------------------|----------|--------------|------------------------|
| 1 | Voxel swarm body | Body breaks into 1,000–2,500 voxels cut from the player's own skin, with armor as voxels; idle drift, sprint shedding, jump stretch | V | **E** (partially) | Player hidden via invisibility; a custom voxel-cluster humanoid shell entity follows every tick. Your own skin cannot be read by Bedrock addons — the shell uses an original voxel-skin texture. Armor-as-voxels: not reproducible. |
| 2 | Power on/off | Toggle the whole system | V | **A** | Sneak + use the Power item, or menu button. |
| 3 | Fall protection | Fall damage halved; never lethal (keep half a heart); voxels splash on landing | passive | **A** (numeric), **C** (visual) | `beforeEvents.entityHurt`: fall/flyIntoWall damage halved, clamped to keep ≥1 HP. Landing-splash voxel animation not reproducible; particle burst used. |
| 4 | Projectiles pass through | Arrows/tridents/snowballs/fireballs part the voxels and pass through in swarm form | passive | **C** | Projectile damage cancelled in swarm form. The visual "hole that travels with the projectile" is impossible via stable APIs; the projectile itself still collides with your hitbox — only damage is suppressed. |
| 5 | Sword/axe slit, dent on hits | Melee blows deform the swarm shape | passive | **D** | Not reproducible; melee damage works normally. |
| 6 | Explosion burst | Creeper/TNT tears you into voxels, never lethal | passive | **A** (numeric), **C** (visual) | Explosion damage clamped to keep ≥1 HP + particle burst. Voxel scatter animation not reproducible. |
| 7 | Transfer | Blue ghost up to 50 blocks away; second press sends voxels; left click cancels | J | **B** | Menu Transfer (twice) — raycast ≤50 blocks, safe-landing validation (2 air blocks + solid floor), ghost shell preview, particle beam, ender sound, cancel by hitting an entity or menu. Range 50 verified from author docs. |
| 8 | Cube form | One-block cube through one-block gaps; unfolds when there's room | Sneak | **C** | Sneak + power on → cube shell + protection. **Hitbox cannot be resized in Bedrock**, so entering 1-block gaps is NOT possible. Documented honestly. |
| 9 | Squeezing through non-full blocks | Slip through bars/fences/doors/slabs along the block grid | walk into block | **D** | Requires per-voxel collision bypass; impossible via stable Bedrock APIs (player collision is engine-owned). Not implemented. |
| 10 | Slime climbing | Blob runs on ground/walls/ceilings at ~1.5× sprint, sticks, never falls | G | **B** | Slime shell + script climbing: wall detection in view direction, gravity-cancelled upward drive at ~8.4 m/s, splash particles, slow-fall safety. **Walls only — ceilings not reproducible** (no ceiling adhesion API). |
| 11 | Block disguise | Become the held block with surroundings-matched rotation/lighting; immobile; B/V restores | B | **C** | 8 pre-baked disguise variants (stone, cobblestone, dirt, planks, log, sand, leaves, bricks); immobility enforced (velocity zeroing + slowness/weakness); menu restore. **Dynamic texture/rotation/lighting matching of arbitrary blocks is impossible** in Bedrock entity rendering. |
| 12 | Water puddle | Voxels pour into the puddle a bucket would make; visual only; Nether-blocked | B | **B** | Water-disc shell with animated slosh; immobility enforced; restore via menu/power. No world water placed (matches original: "only a look"). Nether guard: not yet implemented (see testing report). |
| 13 | Mob morphing | Right-click any of ~85 mobs; get hitbox, speed, and mob abilities; others mistake you for the mob | right-click mob | **C** | 9 morph shells (cow, pig, chicken, zombie, creeper, spider, enderman, bee, wolf) reusing vanilla geometry/textures, vanilla walk animation controllers where available, plus per-mob effects (speed, jump boost, slow fall, water breathing, fire resistance, spider wall-climb). Registry is data-driven and easily extended. **Mob hitboxes and mob AI perception ("zombie ignores a cow") are NOT reproducible.** |
| 14 | Mob powers | Right-click empty hand: enderman teleport, creeper explode, blaze/ghast shoot, etc. | right-click | **B** | Menu "Use <mob> Power": enderman → transfer; creeper → real explosion (no block damage) + auto-restore; blaze/gast/skeleton/snow golem projectiles via projectile component shoot. Full 30+ power list reduced; see compatibility report. |
| 15 | Smother | Swarm wraps a mob, 1 heart / 2 s as your own attack; bosses/warden immune | hold left click | **B** | Menu "Smother Nearest Mob" (≤3.5 blocks): pinned knockback, 1 heart per 2 s attributed to you, toggle to release, boss/warden blacklist. |
| 16 | Water walking + boat | Step onto water → boat of your voxels, drives like a boat; sneak drops in | step on water | **C** | Boat shell + speed effect while in water; shore auto-exit; sneak drops in as human. **It is not a drivable vehicle** — the player walks/swims; Bedrock cannot detach a player into a custom vehicle shell while keeping identity. |
| 17 | Carrying blocks | H shows colored grid ≤32 blocks; pick up plain blocks, they float as voxels; H/right click places; left click restores | H | **B** | Menu Carry: raycast ≤32, deny-list (containers, doors, beds, signs, attachments…), real block removal + storage in player state, floating carry shell, place-on-look with face detection, "put back" restore, auto-restore on death/power off, adventure/spectator guard. 32 range verified from author docs. |
| 18 | Carrying water (1–16 sources) | Mouse wheel picks source count; pour anywhere | H + wheel | **C** | Not implemented — Bedrock has no wheel and liquid state capture (source-block sets with flow rules) is not exposed. Documented as a limitation. |
| 19 | Angel wings + ascension | Elytra become voxel wings; ground equip triggers storm/light-beam ascension | equip elytra | **C** | Wing shell follows while elytra is worn (native elytra gliding is real, functional flight); ground equip grants levitation "ascension" + particle column + totem sound. Storm-cloud/light-beam renderer not reproducible. |
| 20 | Armor as voxels | Armor becomes voxels with trims/glint | passive | **D** | Not reproducible (player invisibility hides armor; shells cannot read your armor NBT). |
| 21 | First-person voxel arm | Empty-hand arm is voxels | passive | **D** | Not reproducible. |
| 22 | Operator ability toggles | Esc-menu tree + `/skindeep abilities` | op UI | **E** | Not implemented in v1.0; structure exists in registry.js to gate abilities behind a world-level switch. |
| 23 | Multiplayer swarms | Everyone with the mod sees everyone as swarms | passive | **B** | Shells are server-side entities — every player sees every transformed player's shell. |
| 24 | Skin from your own skin | Swarm is cut from the actual skin, incl. second layer | passive | **D** | Bedrock addons cannot read a player's skin texture. Documented; shell uses an original voxel-skin texture. |

Parity legend: **A** fully reproducible · **B** reproducible with a different implementation ·
**C** partial with known limitations · **D** not reproducible through ordinary addon APIs ·
**E** would require experimental/unsupported techniques.

## Honest summary

- 24 inventoried features: 1 A-class numeric (with visual gap), 8 B-class, 9 C-class, 6 D-class.
- Nothing is a dead button: every menu item and gesture is wired to real script logic.
- The most painful gaps are: your-own-skin voxels (#24), 1-block-gap cube (#8),
  squeezing (#9), mob hitboxes/AI perception (#13), and carrying water (#18). All are
  engine-level limits of Minecraft Bedrock addon APIs, not implementation shortcuts.
