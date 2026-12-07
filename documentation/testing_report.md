# Testing Report — honest scope

**No Minecraft runtime exists in this build sandbox.** Nothing here was play-tested in the
game. Everything below is static validation, executed by `tools/validate_build.py`:

| Check | Result |
|-------|--------|
| 50 JSON files parse | PASS |
| 5 manifest UUIDs unique & well-formed | PASS |
| BP→RP dependency link present | PASS |
| Script module entry (`scripts/main.js`) exists | PASS |
| 8/8 JS modules pass `node --check` | PASS |
| 17 BP entities ↔ 17 RP client entities, identifiers matched | PASS |
| All custom geometry identifiers resolve to files | PASS |
| All custom texture paths resolve to PNGs (vanilla refs excluded) | PASS |
| Render controllers defined for every referencing client entity | PASS |
| Custom animations resolve; vanilla animation controllers whitelisted | PASS |
| Block-disguise variant groups/events 0–7 present | PASS |
| JS→entity identifier references all exist | PASS |
| Item atlas texture file exists | PASS |
| Box-UV texture size audit (cube/carry 64×64) | PASS (fixed during build) |
| `.mcpack`/`.mcaddon` zip integrity (`testzip`) | PASS |
| `.mcaddon` contains both packs' manifests | PASS |

Packages: `SkinDeep.mcaddon` (77 files), `SkinDeep_Behavior.mcpack` (30), `SkinDeep_Resources.mcpack` (47).

## Requires on-device play testing (cannot be claimed from here)

- Shell follow smoothness at network tick rates; invisibility refresh timing.
- `beforeEvents.entityHurt` damage-set behavior on 1.21.132 specifically.
- Vanilla animation-controller ids referenced for mob shells (`controller.animation.cow.move`,
  `controller.animation.pig.move`, `controller.animation.chicken.move`,
  `controller.animation.zombie.attack_bare_hand`, `controller.animation.creeper.legs`).
  If any id is absent on a given runtime the entity still renders; remove the entry in
  `SkinDeep_RP/entity/shell_<mob>.json` to silence the content-log warning.
- Multiplayer desync under high player counts; orphan cleanup interval (every 10 s) is the
  safety net.
- Water-puddle Nether guard is planned (original blocks puddles in the Nether); currently the
  puddle is visual-only anywhere.

## Known limitations carried into the addon (by design, documented in the matrix)

Swarm uses an original voxel texture (not your skin) · cube cannot enter 1-block gaps ·
no squeezing through bars · walls-only climbing · 8 disguise blocks · 9 morph mobs ·
boat is not a drivable vehicle · no water carrying · no armor-as-voxels.
