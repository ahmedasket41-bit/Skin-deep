# Bedrock Compatibility Report

## Target environment

- Minecraft Bedrock **1.21.100+** (manifest `min_engine_version: [1, 21, 100]`; tested against 1.21.132). The floor was raised in v1.0.5 because custom slash commands (`/skindeep:active_skin`, `/skindeep:menu`, `/skindeep:give`) are only stable from `@minecraft/server` **2.1.0** (Minecraft 1.21.100).
- Android touch controls: fully supported via the Power item + ActionForm menus (no keyboard needed).
- Single-player: all features. Multiplayer: shells are server-side; each player's transformation is tracked per-player in dynamic properties.

## Script API usage (all stable modules, no experimental toggles required)

| API | Module | Used for |
|-----|--------|----------|
| `world.afterEvents.itemUse`, `playerInteractWithBlock`, `playerInteractWithEntity`, `entityDie`, `playerSpawn`, `entityHitEntity`, `scriptEventReceive` | `@minecraft/server` 2.1.0 | controls, morphing, cleanup, transfer cancel |
| `system.beforeEvents.startup` + `customCommandRegistry` (`CommandPermissionLevel`, `CustomCommandStatus`) | same | real slash commands `/skindeep:active_skin`, `/skindeep:menu`, `/skindeep:give` |
| `world.beforeEvents.entityHurt` | same | fall/explosion/projectile protections — **unavailable in 2.1.0** (returns to stable only in 2.6.0); guarded at runtime, protections are skipped gracefully |
| `system.runInterval`, `system.currentTick` | same | tick loops |
| `player.setDynamicProperty` | same | persistent per-player transformation state |
| `player.getBlockFromViewDirection`, `dimension.getBlock`, `block.setType` | same | transfer targeting, carry pickup/place |
| `dimension.spawnEntity`, `entity.teleport`, `applyKnockback`, `applyDamage` | same | shell followers, climbing, smother |
| `dimension.createExplosion` | same | creeper power |
| `entity.getComponent("minecraft:projectile").shoot` | same | mob projectiles (try/catch fallback: `applyImpulse`) |
| `player.onScreenDisplay.setActionBar` | same | status/cooldown feedback |
| `ActionFormData`, `MessageFormData` | `@minecraft/server-ui` 2.0.0 | mobile UI (v1.0.6: bumped from 1.1.0 — server-ui 1.x is a peer of `@minecraft/server` 1.x and conflicts with server 2.x, which can abort script loading entirely) |

No beta APIs. No player model/skin/hitbox access is attempted (impossible in stable APIs).

## Known Bedrock engine limits that shape this reconstruction

1. Player rendering, skin, hitbox, gravity and collision are engine-owned — replaced with shell entities + invisibility.
2. Custom UI cannot draw native HUD buttons — ActionForms are the supported touch interface.
3. Entities cannot dynamically texture from arbitrary world blocks — disguise is 8 pre-baked variants.
4. Liquid states, per-voxel collision, ceiling adhesion, and mob AI perception are not exposed.

## Android notes

- Menus are single-tap ActionForms; sneak+use shortcuts map to the original V/B/G/H keys.
- Transformation status and cooldowns are shown on the action bar (visible on mobile).

## Version skew

`world.getEntity`, `getGameMode`, `ProjectileComponent.shoot` are wrapped in try/catch with
fallbacks so older 1.21.x runtimes degrade gracefully instead of throwing.
