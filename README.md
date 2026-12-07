# Skin Deep — Bedrock Reconstruction

Faithful Bedrock Edition reconstruction of **Skin Deep 0.6.0** (Minecraft Java, Fabric,
by sh4de0, CurseForge project 1833944). Built for Bedrock 1.21.x on Android touch.

- `SkinDeep_BP/` behavior pack (Script API, stable `@minecraft/server` 1.14.0 + `@minecraft/server-ui` 1.2.0)
- `SkinDeep_RP/` resource pack (custom voxel geometry, animations, textures)
- `build/SkinDeep.mcaddon` — importable addon (both packs)
- `build/SkinDeep_Behavior.mcpack`, `build/SkinDeep_Resources.mcpack`
- `documentation/` — feature matrix & parity, compatibility report, installation, testing report

Source-note: the original JAR was not available in the build sandbox; the feature set was
reconstructed from the author's published description of this exact file. See
`documentation/feature_matrix.md` before re-distributing claims.

Rebuild from source: `python3 tools/gen_assets.py && python3 tools/validate_build.py`.
