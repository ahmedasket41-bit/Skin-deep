import { world } from "@minecraft/server";
import { load, save, defaultState, modify } from "./state.js";
import { SHELL_TYPE, MOB_DEFS, DISGUISE_BLOCKS } from "./registry.js";
import {
    spawnShell, removeShell, removeAllShells, findShell,
    particle, sound, actionbar, chat
} from "./shell_system.js";

function clearEffects(player) {
    for (const eff of ["invisibility", "speed", "slowness", "jump_boost",
        "slow_falling", "water_breathing", "fire_resistance", "weakness", "resistance"]) {
        try { player.removeEffect(eff); } catch { /* not present */ }
    }
}

// Hide the real player while a shell represents the body.
function hidePlayer(player) {
    try {
        player.addEffect("invisibility", 260, { amplifier: 0, showParticles: false });
    } catch { /* ignore */ }
}

export function powerOn(player) {
    let state = load(player);
    if (state.power) {
        actionbar(player, "§7[Skin Deep] §fPower already on.");
        return;
    }
    if (player.isInWater) {
        // Original: powering on while swimming keeps you a swarm in the water.
        state = modify(player, s => {
            s.power = true;
            s.form = "swarm";
            return s;
        });
    } else {
        state = modify(player, s => {
            s.power = true;
            s.form = "swarm";
            return s;
        });
    }
    enterSwarmVisual(player, state);
    sound(player, "mob.endermen.portal", { volume: 0.6, pitch: 1.4 });
    actionbar(player, "§d[Skin Deep] §fPower ON — you are a voxel swarm.");
    chat(player, "§d[Skin Deep] §a✔ القدرة اشتغلت — أنت الآن سربوكس فوكسل! (Power ON)");
}

export function powerOff(player, silent) {
    const state = load(player);
    if (!state.power) return;
    restoreCarriedBlock(player, state);
    removeAllShells(player);
    clearEffects(player);
    modify(player, s => {
        s.power = false;
        s.form = "none";
        s.mob = null;
        s.disguiseBlock = null;
        s.climbOn = false;
        s.transferArmed = 0;
        s.smotherTarget = null;
    });
    if (!silent) {
        sound(player, "mob.endermen.portal", { volume: 0.6, pitch: 0.8 });
        actionbar(player, "§d[Skin Deep] §fPower off — human again.");
        chat(player, "§d[Skin Deep] §eالقدرة اتقفلت — رجعت إنسان. (Power OFF)");
    }
    particle(player, "minecraft:knockback_roar_particle", player.location);
}

export function enterSwarmVisual(player, state) {
    hidePlayer(player);
    spawnShell(player, "form", SHELL_TYPE.swarm);
}

// Sneak with power on -> cube (original: fits through one-block gaps; Bedrock
// hitboxes cannot be resized, so the cube is a shell + grounded protection).
export function toCube(player) {
    let state = load(player);
    if (!state.power) return;
    if (state.form === "cube") {
        restoreToSwarm(player, state);
        return;
    }
    if (state.form !== "swarm") return;
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.cube);
    modify(player, s => { s.form = "cube"; });
    sound(player, "random.fizz", { volume: 0.5, pitch: 1.2 });
    actionbar(player, "§d[Skin Deep] §fCube form. Open the menu or sneak-use to unfold.");
    chat(player, "§d[Skin Deep] §a✔ تحولت لمكعب! (Cube form)");
}

export function restoreToSwarm(player, state) {
    state = state || load(player);
    if (!state.power) return;
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.swarm);
    clearEffects(player);
    hidePlayer(player);
    modify(player, s => {
        s.form = "swarm";
        s.mob = null;
        s.disguiseBlock = null;
    });
    actionbar(player, "§d[Skin Deep] §fBack to swarm.");
}

// B with a block in hand -> block disguise (pre-baked variant list on Bedrock)
export function toBlock(player, blockTypeId) {
    const def = DISGUISE_BLOCKS.find(b => b.typeId === blockTypeId);
    if (!def) {
        actionbar(player, "§c[Skin Deep] That block cannot be a disguise. Use: stone, cobblestone, dirt, planks, log, sand, leaves, bricks.");
        return;
    }
    let state = load(player);
    if (state.form === "block") {
        restoreToSwarm(player, state);
        return;
    }
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.block, { variant: def.variant });
    modify(player, s => {
        s.form = "block";
        s.disguiseBlock = def.typeId;
        s.climbOn = false;
    });
    sound(player, "dig.stone", { volume: 0.8 });
    actionbar(player, "§d[Skin Deep] §fDisguised as that block. You cannot move — restore from the menu or use the power again.");
    chat(player, "§d[Skin Deep] §a✔ تنكرت كبلوك! (Block disguise)");
}

// B with a water bucket -> puddle (visual only; no world water is placed)
// Original rule: doesn't work in the Nether.
export function toWater(player) {
    let state = load(player);
    if (state.form === "water") {
        restoreToSwarm(player, state);
        return;
    }
    if (player.dimension.id === "minecraft:nether") {
        actionbar(player, "§c[Skin Deep] The puddle doesn't work in the Nether.");
        sound(player, "random.fizz", { volume: 0.6, pitch: 0.7 });
        return;
    }
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.water);
    modify(player, s => {
        s.form = "water";
        s.climbOn = false;
    });
    sound(player, "random.fizz", { volume: 0.7 });
    actionbar(player, "§d[Skin Deep] §fWater puddle form (visual only — no real water placed). Restore from the menu or use the power again.");
    chat(player, "§d[Skin Deep] §a✔ تحولت لبركة ماء! (Water puddle)");
}

// Right-click a mob with power on -> morph
export function toMob(player, mobKey) {
    const def = MOB_DEFS[mobKey];
    if (!def) return false;
    let state = load(player);
    if (!state.power) return false;
    removeShell(player, "form");
    spawnShell(player, "form", def.typeId);
    clearEffects(player);
    hidePlayer(player);
    if (typeof def.speed === "number") {
        try { player.addEffect("speed", 260, { amplifier: def.speed, showParticles: false }); } catch { /* ignore */ }
    }
    if (typeof def.jump === "number") {
        try { player.addEffect("jump_boost", 260, { amplifier: def.jump, showParticles: false }); } catch { /* ignore */ }
    }
    if (def.slowFall) {
        try { player.addEffect("slow_falling", 260, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
    }
    if (def.water) {
        try { player.addEffect("water_breathing", 260, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
    }
    if (def.fire) {
        try { player.addEffect("fire_resistance", 260, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
    }
    modify(player, s => {
        s.form = "mob";
        s.mob = mobKey;
        s.climbOn = def.climb;
        s.disguiseBlock = null;
    });
    particle(player, "minecraft:knockback_roar_particle", player.location);
    sound(player, "mob.endermen.portal", { volume: 0.5, pitch: 1.1 });
    actionbar(player, `§d[Skin Deep] §fMorphed into ${mobKey}. Power: ${def.power || "none"}.`);
    chat(player, `§d[Skin Deep] §a✔ تحولت إلى ${mobKey}! (Mob morph)`);
    return true;
}

// Step onto water with power on -> voxel boat (player keeps normal movement;
// the boat shell rows beneath them, and swimming gets a speed boost).
export function toBoat(player) {
    let state = load(player);
    if (!state.power) return;
    if (state.form === "boat") return;
    if (state.form !== "swarm") return;
    if (!player.isInWater) return;
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.boat, { offsetY: -0.4 });
    try { player.addEffect("speed", 260, { amplifier: 1, showParticles: false }); } catch { /* ignore */ }
    modify(player, s => { s.form = "boat"; });
    sound(player, "random.splash", { volume: 0.8 });
    actionbar(player, "§d[Skin Deep] §fVoxel boat. Sneak on the water to drop in as a human.");
    chat(player, "§d[Skin Deep] §a✔ركبت القارب! (Boat form)");
}

export function leaveBoat(player, state) {
    state = state || load(player);
    if (state.form !== "boat") return;
    removeShell(player, "form");
    spawnShell(player, "form", SHELL_TYPE.swarm);
    try { player.removeEffect("speed"); } catch { /* ignore */ }
    modify(player, s => { s.form = "swarm"; });
    sound(player, "random.splash", { volume: 0.6, pitch: 0.8 });
    actionbar(player, "§d[Skin Deep] §fDropped into the water as a human.");
}

// Restore carried block to its original spot (death / power off / manual).
export function restoreCarriedBlock(player, state) {
    state = state || load(player);
    const c = state.carry;
    if (!c) return;
    try {
        const block = player.dimension.getBlock({ x: c.x, y: c.y, z: c.z });
        if (block && block.isAir) {
            block.setType(c.type);
        }
    } catch { /* unloaded chunk etc. */ }
    removeShell(player, "carry");
    modify(player, s => { s.carry = null; });
}
