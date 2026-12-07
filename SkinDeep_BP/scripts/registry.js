// Form and ability registry for the Skin Deep Bedrock reconstruction.
// Data mirrors the author-published behavior of Skin Deep 0.6.0 (Java/Fabric).

export const SHELL_TYPE = {
    swarm: "skindeep:shell_swarm",
    cube: "skindeep:shell_cube",
    slime: "skindeep:shell_slime",
    block: "skindeep:shell_block",
    water: "skindeep:shell_water",
    boat: "skindeep:shell_boat",
    wings: "skindeep:shell_wings",
    carry: "skindeep:shell_carry"
};

// Mob morph shells: key -> { typeId, speed (speed effect level, null = none),
// jump (jump_boost amplifier), slowFall, water (water breathing), fire (fire res),
// climb, power }
export const MOB_DEFS = {
    cow: { typeId: "skindeep:shell_cow", speed: -1, jump: null, slowFall: false, water: false, fire: false, climb: false, power: null },
    pig: { typeId: "skindeep:shell_pig", speed: -1, jump: null, slowFall: false, water: false, fire: false, climb: false, power: null },
    chicken: { typeId: "skindeep:shell_chicken", speed: -1, jump: 0, slowFall: true, water: false, fire: false, climb: false, power: null },
    zombie: { typeId: "skindeep:shell_zombie", speed: null, jump: null, slowFall: false, water: true, fire: false, climb: false, power: null },
    creeper: { typeId: "skindeep:shell_creeper", speed: null, jump: null, slowFall: false, water: false, fire: false, climb: false, power: "explode" },
    spider: { typeId: "skindeep:shell_spider", speed: null, jump: 0, slowFall: false, water: false, fire: false, climb: true, power: null },
    enderman: { typeId: "skindeep:shell_enderman", speed: 0, jump: null, slowFall: false, water: false, fire: true, climb: false, power: "teleport" },
    bee: { typeId: "skindeep:shell_bee", speed: null, jump: 3, slowFall: true, water: false, fire: false, climb: false, power: null },
    wolf: { typeId: "skindeep:shell_wolf", speed: 0, jump: 0, slowFall: false, water: false, fire: false, climb: false, power: null }
};

// Block disguise variants (Bedrock limit: pre-baked textures; the Java mod supports
// most vanilla blocks). variant === component-group index on skindeep:shell_block
export const DISGUISE_BLOCKS = [
    { label: "Stone", typeId: "minecraft:stone", variant: 0 },
    { label: "Cobblestone", typeId: "minecraft:cobblestone", variant: 1 },
    { label: "Dirt", typeId: "minecraft:dirt", variant: 2 },
    { label: "Oak Planks", typeId: "minecraft:oak_planks", variant: 3 },
    { label: "Oak Log", typeId: "minecraft:oak_log", variant: 4 },
    { label: "Sand", typeId: "minecraft:sand", variant: 5 },
    { label: "Oak Leaves", typeId: "minecraft:oak_leaves", variant: 6 },
    { label: "Bricks", typeId: "minecraft:brick_block", variant: 7 }
];

// Blocks the carry system refuses (containers/attachments), mirroring the
// original's "plain blocks only" rule.
export const CARRY_DENY = [
    "chest", "trapped_chest", "barrel", "shulker_box", "ender_chest", "furnace",
    "blast_furnace", "smoker", "hopper", "dispenser", "dropper", "jukebox",
    "noteblock", "lectern", "brewing_stand", "beacon", "sign", "hanging_sign",
    "bed", "door", "trapdoor", "gate", "banner", "cake", "candle", "campfire",
    "anvil", "cauldron", "bell", "conduit", "spawner", "end_portal", "portal",
    "command_block", "structure_block", "jigsaw", "moving_block", "piston",
    "sticky_piston", "observer", "daylight_detector", "enchanting_table",
    "grindstone", "stonecutter", "loom", "cartography", "fletching", "smithing",
    "crafter", "chest_boat", "boat", "rail", "torch", "lantern", "flower_pot"
];

export const BOSS_DENY = [
    "minecraft:ender_dragon", "minecraft:wither", "minecraft:warden"
];

export const TRANSFER_RANGE = 50;      // verified: author docs state "up to 50 blocks"
export const CARRY_RANGE = 32;         // verified: author docs state "up to 32 blocks away"
export const CLIMB_SPEED = 0.42;       // ~8.4 m/s ≈ 1.5x sprint speed, from author docs
export const TRANSFER_ARM_TICKS = 160; // 8 s to confirm the transfer
