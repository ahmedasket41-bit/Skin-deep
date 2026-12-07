import { world, system } from "@minecraft/server";
import { load, modify } from "./state.js";
import {
    MOB_DEFS, DISGUISE_BLOCKS, CARRY_DENY, BOSS_DENY,
    TRANSFER_RANGE, CARRY_RANGE, CLIMB_SPEED, TRANSFER_ARM_TICKS
} from "./registry.js";
import {
    spawnShell, removeShell, removeAllShells, findShell, followShell,
    particle, sound, actionbar
} from "./shell_system.js";
import { toBoat, leaveBoat, restoreCarriedBlock, restoreToSwarm } from "./forms.js";

// ------------------------------------------------------------- safe teleport
export function findSafeSpot(player, maxRange) {
    let hit;
    try {
        hit = player.getBlockFromViewDirection({
            maxDistance: maxRange,
            includeLiquidBlocks: false,
            includePassableBlocks: false
        });
    } catch { return null; }
    if (!hit || !hit.block) return null;
    const b = hit.block;
    // Walk upward from the hit block until we find air with air above it.
    for (let dy = 0; dy <= 12; dy++) {
        try {
            const low = player.dimension.getBlock({ x: b.location.x, y: b.location.y + dy, z: b.location.z });
            const high = player.dimension.getBlock({ x: b.location.x, y: b.location.y + dy + 1, z: b.location.z });
            const floor = player.dimension.getBlock({ x: b.location.x, y: b.location.y + dy - 1, z: b.location.z });
            if (low && high && low.isAir && high.isAir && floor && !floor.isAir && !floor.isLiquid) {
                return { x: b.location.x + 0.5, y: b.location.y + dy, z: b.location.z + 0.5 };
            }
        } catch { return null; }
    }
    return null;
}

export function transferArmOrGo(player) {
    const state = load(player);
    if (!state.power || state.form !== "swarm") {
        actionbar(player, "§c[Skin Deep] Transfer needs swarm form and the power on.");
        return;
    }
    const now = system.currentTick;
    if (state.transferArmed && now - state.transferArmed < TRANSFER_ARM_TICKS) {
        const spot = findSafeSpot(player, TRANSFER_RANGE);
        if (!spot) {
            actionbar(player, "§c[Skin Deep] No safe spot within 50 blocks of where you are looking.");
            modify(player, s => { s.transferArmed = 0; });
            return;
        }
        const from = { ...player.location };
        removeShell(player, "ghost");
        try {
            player.teleport(spot, { dimension: player.dimension });
        } catch (e) {
            actionbar(player, "§c[Skin Deep] Transfer failed.");
            modify(player, s => { s.transferArmed = 0; });
            return;
        }
        particle(player, "minecraft:endrod", from);
        particle(player, "minecraft:endrod", spot);
        particle(player, "minecraft:knockback_roar_particle", spot);
        sound(player, "mob.endermen.portal", { volume: 1 });
        actionbar(player, "§d[Skin Deep] §fYour voxels flew across and rebuilt you.");
        modify(player, s => { s.transferArmed = 0; });
        return;
    }
    const spot = findSafeSpot(player, TRANSFER_RANGE);
    if (!spot) {
        actionbar(player, "§c[Skin Deep] No safe destination in sight (max 50 blocks).");
        return;
    }
    spawnShell(player, "ghost", "skindeep:shell_swarm", {
        offsetX: spot.x - player.location.x,
        offsetY: spot.y - player.location.y,
        offsetZ: spot.z - player.location.z
    });
    particle(player, "minecraft:endrod", spot);
    sound(player, "random.orb", { volume: 0.7, pitch: 1.3 });
    modify(player, s => { s.transferArmed = now; });
    actionbar(player, "§b[Skin Deep] §fBlue ghost placed. Use Transfer again within 8s to go. (Open the menu and pick Cancel to abort.)");
}

export function transferCancel(player) {
    const state = load(player);
    if (!state.transferArmed) return;
    removeShell(player, "ghost");
    modify(player, s => { s.transferArmed = 0; });
    actionbar(player, "§d[Skin Deep] Transfer cancelled.");
}

export function transferExpireCheck(player, state) {
    if (state.transferArmed && system.currentTick - state.transferArmed >= TRANSFER_ARM_TICKS) {
        removeShell(player, "ghost");
        state.transferArmed = 0;
    }
}

// ------------------------------------------------------------- climbing (slime)
export function climbTick(player, state) {
    const climbing = state.power && (state.form === "swarm" && state.climbOn) ||
        (state.form === "mob" && state.mob && MOB_DEFS[state.mob] && MOB_DEFS[state.mob].climb);
    if (!climbing) return;

    const dir = player.getViewDirection();
    const horiz = { x: dir.x, z: dir.z };
    const len = Math.hypot(horiz.x, horiz.z);
    const vel = player.getVelocity();
    const moving = Math.hypot(vel.x, vel.z);
    const pressing = moving > 0.02;
    if (len < 0.05 || !pressing) return;
    horiz.x /= len; horiz.z /= len;

    const eye = player.getHeadLocation();
    let wall = false;
    for (const p of [eye, player.location]) {
        const probe = {
            x: Math.floor(p.x + horiz.x * 0.7),
            y: Math.floor(p.y + (p === eye ? 1.2 : 0.3)),
            z: Math.floor(p.z + horiz.z * 0.7)
        };
        try {
            const b = player.dimension.getBlock(probe);
            if (b && !b.isAir && !b.isLiquid) { wall = true; break; }
        } catch { /* ignore */ }
    }
    if (!wall) return;

    // Actual climbing: cancel gravity and drive the player up the wall face.
    // Newer runtimes: applyKnockback(VectorXZ, vertical). Older: 4-arg form.
    let climbed = false;
    try { player.applyKnockback({ x: 0, z: 0 }, CLIMB_SPEED); climbed = true; } catch { /* try legacy */ }
    if (!climbed) {
        try { player.applyKnockback(0, 0, 0, CLIMB_SPEED); climbed = true; } catch { /* legacy unavailable */ }
    }
    if (!climbed) {
        try { player.setVelocity({ x: vel.x * 0.2, y: CLIMB_SPEED, z: vel.z * 0.2 }); } catch { /* ignore */ }
    }
    try { player.addEffect("slow_falling", 20, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
    if (system.currentTick % 6 === 0) {
        particle(player, "minecraft:villager_happy", {
            x: player.location.x + horiz.x, y: player.location.y + 0.5, z: player.location.z + horiz.z
        });
    }
}

export function toggleClimb(player) {
    const state = load(player);
    if (!state.power || state.form !== "swarm") {
        actionbar(player, "§c[Skin Deep] Slime climbing needs swarm form and the power on.");
        return;
    }
    const on = !state.climbOn;
    modify(player, s => { s.climbOn = on; });
    if (on) {
        removeShell(player, "form");
        spawnShell(player, "form", "skindeep:shell_slime");
        try { player.addEffect("speed", 260, { amplifier: 1, showParticles: false }); } catch { /* ignore */ }
        sound(player, "mob.slime.big", { volume: 0.8 });
        actionbar(player, "§d[Skin Deep] §fSlime blob — walk into a wall to climb it. G again to stand up.");
    } else {
        removeShell(player, "form");
        spawnShell(player, "form", "skindeep:shell_swarm");
        try { player.removeEffect("speed"); } catch { /* ignore */ }
        sound(player, "mob.slime.small", { volume: 0.8 });
        actionbar(player, "§d[Skin Deep] §fStood back up into swarm.");
    }
}

// ------------------------------------------------------------- carrying blocks
function carryDenied(typeId) {
    const short = typeId.replace("minecraft:", "");
    return CARRY_DENY.some(d => short.includes(d));
}

export function carryPickup(player) {
    const state = load(player);
    if (!state.power || state.form !== "swarm") {
        actionbar(player, "§c[Skin Deep] Carrying needs swarm form.");
        return;
    }
    if (state.carry) {
        actionbar(player, "§c[Skin Deep] You are already carrying a block. Place or put it back first.");
        return;
    }
    let hit;
    try {
        hit = player.getBlockFromViewDirection({ maxDistance: CARRY_RANGE, includeLiquidBlocks: false });
    } catch { /* ignore */ }
    if (!hit || !hit.block) {
        actionbar(player, `§c[Skin Deep] No block in sight (max ${CARRY_RANGE} blocks).`);
        return;
    }
    const block = hit.block;
    const typeId = block.typeId;
    if (typeId === "minecraft:air" || carryDenied(typeId)) {
        actionbar(player, "§c[Skin Deep] That block can't be carried (plain full blocks only).");
        return;
    }
    try {
        const gm = String(player.getGameMode()).toLowerCase();
        if (gm === "adventure" || gm === "spectator") {
            actionbar(player, "§c[Skin Deep] Your game mode forbids taking blocks here.");
            return;
        }
    } catch { /* gamemode API unavailable -> continue with world rule checks */ }
    const loc = { x: block.location.x, y: block.location.y, z: block.location.z };
    try {
        block.setType("minecraft:air");
    } catch {
        actionbar(player, "§c[Skin Deep] The world refused the pickup (protected area?).");
        return;
    }
    spawnShell(player, "carry", "skindeep:shell_carry", { offsetY: 2.2 });
    modify(player, s => { s.carry = { type: typeId, x: loc.x, y: loc.y, z: loc.z }; });
    particle(player, "minecraft:crop_growth_emitter", loc);
    sound(player, "dig.stone", { volume: 0.7 });
    actionbar(player, `§d[Skin Deep] §fPicked up ${typeId.replace("minecraft:", "")}. It will return to its spot if you power off or die.`);
}

export function carryPlace(player) {
    const state = load(player);
    if (!state.carry) return;
    let hit;
    try {
        hit = player.getBlockFromViewDirection({ maxDistance: CARRY_RANGE, includeLiquidBlocks: false });
    } catch { /* ignore */ }
    if (!hit || !hit.block) {
        actionbar(player, "§c[Skin Deep] Look at where you want to put the block.");
        return;
    }
    const target = hit.block;
    let place = null;
    if (target.isAir) {
        place = target.location;
    } else {
        // place against the hit face
        const face = hit.face || undefined;
        const offsets = {
            Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1],
            West: [-1, 0, 0], East: [1, 0, 0], Side: [0, 1, 0]
        };
        const o = offsets[face] || [0, 1, 0];
        place = { x: target.location.x + o[0], y: target.location.y + o[1], z: target.location.z + o[2] };
    }
    try {
        const b = player.dimension.getBlock(place);
        if (!b || !b.isAir) {
            actionbar(player, "§c[Skin Deep] No space there.");
            return;
        }
        b.setType(state.carry.type);
    } catch {
        actionbar(player, "§c[Skin Deep] The world refused the placement (protected area?).");
        return;
    }
    removeShell(player, "carry");
    modify(player, s => { s.carry = null; });
    particle(player, "minecraft:crop_growth_emitter", place);
    sound(player, "dig.stone", { volume: 0.7 });
    actionbar(player, "§d[Skin Deep] §fBlock set down.");
}

export function carryTick(player, state) {
    if (!state.carry) return;
    const shell = findShell(player, "carry");
    if (!shell) {
        spawnShell(player, "carry", "skindeep:shell_carry", { offsetY: 2.2 });
        return;
    }
    followShell(player, "carry", { offsetY: 2.2, trackRotation: true });
}

// ------------------------------------------------------------- mob powers
export function useMobPower(player) {
    const state = load(player);
    if (state.form !== "mob" || !state.mob) {
        actionbar(player, "§c[Skin Deep] You must be morphed into a mob first.");
        return;
    }
    const def = MOB_DEFS[state.mob];
    if (!def || !def.power) {
        actionbar(player, "§c[Skin Deep] This mob has no usable power.");
        return;
    }
    const dir = player.getViewDirection();
    const eye = player.getHeadLocation();
    if (def.power === "teleport") {
        transferArmOrGo(player);
        return;
    }
    if (def.power === "explode") {
        particle(player, "minecraft:large_explosion", player.location);
        sound(player, "random.explode", { volume: 1 });
        try {
            player.dimension.createExplosion(player.location, 3, {
                breaksBlocks: false, causesFire: false, source: player
            });
        } catch { /* ignore */ }
        actionbar(player, "§d[Skin Deep] §fYou blew apart — rebuilding as yourself.");
        restoreToSwarm(player);
        return;
    }
    actionbar(player, "§c[Skin Deep] Unknown power.");
}

const PROJECTILE_FOR_MOB = {
    blaze: "minecraft:small_fireball",
    ghast: "minecraft:fireball",
    skeleton: "minecraft:arrow",
    stray: "minecraft:arrow",
    snow_golem: "minecraft:snowball"
};

export function shootProjectile(player, entityTypeId) {
    const dir = player.getViewDirection();
    const eye = player.getHeadLocation();
    const loc = { x: eye.x + dir.x, y: eye.y + dir.y, z: eye.z + dir.z };
    try {
        const proj = player.dimension.spawnEntity(entityTypeId, loc);
        const comp = proj.getComponent("minecraft:projectile");
        const vel = { x: dir.x * 24, y: dir.y * 24, z: dir.z * 24 };
        if (comp && typeof comp.shoot === "function") {
            comp.shoot(vel);
        } else {
            proj.applyImpulse({ x: dir.x * 2.4, y: dir.y * 2.4, z: dir.z * 2.4 });
        }
        sound(player, "mob.blaze.shoot", { volume: 0.8 });
        return true;
    } catch {
        actionbar(player, "§c[Skin Deep] This world version refused the projectile.");
        return false;
    }
}

// ------------------------------------------------------------- smothering
export function smotherStart(player) {
    const state = load(player);
    if (!state.power || state.form !== "swarm") {
        actionbar(player, "§c[Skin Deep] Smothering needs swarm form.");
        return;
    }
    if (state.smotherTarget) {
        smotherStop(player);
        return;
    }
    let targets = [];
    try {
        targets = player.dimension.getEntities({
            location: player.location,
            maxDistance: 3.5,
            excludeTypes: ["minecraft:player", ...Object.values(MOB_DEFS).map(m => m.typeId),
                "skindeep:shell_swarm", "skindeep:shell_cube", "skindeep:shell_slime",
                "skindeep:shell_block", "skindeep:shell_water", "skindeep:shell_boat",
                "skindeep:shell_wings", "skindeep:shell_carry"]
        });
    } catch { /* ignore */ }
    const target = targets.find(e => !BOSS_DENY.includes(e.typeId));
    if (!target) {
        actionbar(player, "§c[Skin Deep] No smotherable mob nearby (bosses and the warden are immune).");
        return;
    }
    modify(player, s => { s.smotherTarget = target.id; });
    actionbar(player, "§d[Skin Deep] §fYour swarm wrapped the mob. It will choke for as long as you hold on — smother again to let go.");
}

export function smotherStop(player) {
    modify(player, s => { s.smotherTarget = null; });
    actionbar(player, "§d[Skin Deep] §fYou let go.");
}

export function smotherTick(player, state) {
    if (!state.smotherTarget) return;
    let target;
    try { target = world.getEntity(state.smotherTarget); } catch { target = undefined; }
    if (!target) { smotherStop(player); return; }
    const dist = distance(player.location, target.location);
    if (dist > 5) { smotherStop(player); return; }
    try {
        target.applyKnockback({ x: 0, z: 0 }, 0);
    } catch {
        try { target.applyKnockback(0, 0, 0, 0); } catch { /* ignore */ }
    }
    if (system.currentTick % 40 === 0) {
        try {
            target.applyDamage(2, { cause: "entityAttack", damagingEntity: player });
        } catch { /* ignore */ }
        particle(player, "minecraft:smoke_particle", target.location);
    }
    if (system.currentTick % 10 === 0) {
        actionbar(player, "§d[Skin Deep] §fSmothering… (smother again to let go)");
    }
}

// ------------------------------------------------------------- angel wings
export function hasElytra(player) {
    try {
        const eq = player.getComponent("minecraft:equippable");
        const chest = eq && eq.getEquipment("Chest");
        return chest && chest.typeId === "minecraft:elytra";
    } catch { return false; }
}

export function wingsTick(player, state) {
    if (!state.power || !hasElytra(player)) {
        if (findShell(player, "wings")) removeShell(player, "wings");
        return;
    }
    if (!findShell(player, "wings")) {
        spawnShell(player, "wings", "skindeep:shell_wings");
        ascend(player);
    }
    followShell(player, "wings", { trackRotation: true });
}

export function ascend(player) {
    try {
        player.addEffect("levitation", 40, { amplifier: 3, showParticles: false });
    } catch { /* ignore */ }
    for (let i = 0; i < 8; i++) {
        particle(player, "minecraft:endrod", { x: player.location.x, y: player.location.y + i, z: player.location.z });
    }
    sound(player, "random.totem", { volume: 0.8 });
    actionbar(player, "§d[Skin Deep] §fAscension — the wings unfold with one huge beat.");
}

// ------------------------------------------------------------- per-tick upkeep
export function movementTick(player, state) {
    if (!state.power) return;

    transferExpireCheck(player, state);

    if (state.form === "block" || state.form === "water") {
        const vel = player.getVelocity();
        if (Math.abs(vel.x) + Math.abs(vel.z) > 0.01) {
            try { player.applyKnockback({ x: 0, z: 0 }, 0); } catch { /* ignore */ }
            try { player.setVelocity({ x: 0, y: vel.y, z: 0 }); } catch { /* ignore */ }
        }
        try { player.addEffect("slowness", 20, { amplifier: 6, showParticles: false }); } catch { /* ignore */ }
        try { player.addEffect("weakness", 20, { amplifier: 3, showParticles: false }); } catch { /* ignore */ }
    }

    if (state.form === "swarm" && player.isInWater && !state.climbOn) {
        // water holds a swarm up: gentle buoyancy support + no drowning penalty
        try { player.addEffect("water_breathing", 30, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
    }

    // stepping onto water from land/air -> boat (original behavior)
    if (state.form === "swarm" && !state.climbOn && player.isInWater &&
        Math.abs(player.getVelocity().y) < 0.08) {
        toBoat(player);
    }
    if (state.form === "boat") {
        if (!player.isInWater) {
            // reached the shore: out of the boat, walk on land
            removeShell(player, "form");
            spawnShell(player, "form", "skindeep:shell_swarm");
            try { player.removeEffect("speed"); } catch { /* ignore */ }
            modify(player, s => { s.form = "swarm"; });
            actionbar(player, "§d[Skin Deep] §fYou hit the shore and stepped out of the boat.");
        } else if (player.isSneaking) {
            leaveBoat(player, state);
        } else {
            followShell(player, "form", { offsetY: -0.4 });
        }
        return;
    }

    // sneak while in swarm water -> power off and drop in (original behavior)
    if (state.form === "swarm" && player.isInWater && player.isSneaking) {
        powerOffWithDrop(player);
        return;
    }

    climbTick(player, state);
    smotherTick(player, state);
    wingsTick(player, state);
    carryTick(player, state);

    // refresh the invisibility that hides the real body behind the shell
    try { player.addEffect("invisibility", 260, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
}

export function powerOffWithDrop(player) {
    // Original: sneak on water with power on -> turn human and drop in
    const state = load(player);
    restoreCarriedBlock(player, state);
    removeAllShells(player);
    try { player.removeEffect("invisibility"); } catch { /* ignore */ }
    try { player.removeEffect("speed"); } catch { /* ignore */ }
    modify(player, s => {
        s.power = false; s.form = "none"; s.mob = null; s.climbOn = false;
        s.transferArmed = 0; s.smotherTarget = null;
    });
    sound(player, "random.splash", { volume: 0.8, pitch: 0.7 });
    actionbar(player, "§d[Skin Deep] §fYou turned human and dropped into the water.");
}

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
