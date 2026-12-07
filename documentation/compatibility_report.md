# Bedrock Compatibility Report

## Target environment

- Minecraft Bedrock **1.21.x** (manifest `min_engine_version: [1, 21, 0]`; runs on 1.21.132 and any later 1.21.x — a lower floor maximizes device compatibility while all used APIs are stable in current 1.21 releases).
- Android touch controls: fully supported via the Power item + ActionForm menus (no keyboard needed).
- Single-player: all features. Multiplayer: shells are server-side; each player's transformation is tracked per-player in dynamic properties.

## Script API usage (all stable modules, no experimental toggles required)

| API | Module | Used for |
|-----|--------|----------|
| `world.afterEvents.itemUse`, `itemUseOn`, `playerInteractWithEntity`, `entityDie`, `playerSpawn`, `entityHitEntity` | `@minecraft/server` 1.14.0 | controls, morphing, cleanup, transfer cancel |
| `world.beforeEvents.entityHurt` | same | fall/explosion/projectile protections |
| `system.runInterval`, `world.currentTick` | same | tick loops |
| `player.setDynamicProperty` | same | persistent per-player transformation state |
| `player.getBlockFromViewDirection`, `dimension.getBlock`, `block.setType` | same | transfer targeting, carry pickup/place |
| `dimension.spawnEntity`, `entity.teleport`, `applyKnockback`, `applyDamage` | same | shell followers, climbing, smother |
| `dimension.createExplosion` | same | creeper power |
| `entity.getComponent("minecraft:projectile").shoot` | same | mob projectiles (try/catch fallback: `applyImpulse`) |
| `player.onScreenDisplay.setActionBar` | same | status/cooldown feedback |
| `ActionFormData`, `MessageFormData` | `@minecraft/server-ui` 1.2.0 | mobile UI |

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
