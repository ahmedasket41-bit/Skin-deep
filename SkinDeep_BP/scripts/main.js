import { world, system } from "@minecraft/server";
import { load, save, modify, clearAll, givePowerCore, defaultState } from "./state.js";
import { MOB_DEFS } from "./registry.js";
import { DISGUISE_BLOCKS } from "./registry.js";
import {
    removeAllShells, removeShell, followShell, formShellOptions,
    particle, sound, actionbar, findShell, spawnShell
} from "./shell_system.js";
import {
    powerOn, powerOff, toCube, toBlock, toWater, toMob,
    restoreToSwarm, restoreCarriedBlock, leaveBoat, toBoat
} from "./forms.js";
import {
    movementTick, transferCancel, toggleClimb, carryPickup, carryPlace,
    smotherStart, useMobPower
} from "./abilities.js";
import { registerProtections } from "./protections.js";
import { showMainMenu, showHelp } from "./ui.js";

const POWER_ITEM = "skindeep:power_core";

function isPowered(player) {
    try { return !!load(player).power; } catch { return false; }
}

// ------------------------------------------------------------------ events
world.afterEvents.itemUse.subscribe(event => {
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;
    if (event.itemStack.typeId !== POWER_ITEM) return;
    if (player.isSneaking) {
        // quick toggle like pressing V
        if (isPowered(player)) powerOff(player);
        else powerOn(player);
    } else {
        showMainMenu(player);
    }
});

// B key equivalents: use a block / water bucket while powered, sneaking, via
// "use" on the held stack (itemUseOn covers blocks, itemUse covers buckets).
world.afterEvents.itemUse.subscribe(event => {
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;
    if (!isPowered(player)) return;
    const id = event.itemStack.typeId;
    if (id === "minecraft:water_bucket") {
        toWater(player);
    } else if (id === "minecraft:potion") {
        // ignored
    }
});

world.afterEvents.itemUseOn.subscribe(event => {
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;

    // On touch, sneak+use while looking at a block fires itemUseOn (not itemUse).
    if (event.itemStack.typeId === POWER_ITEM) {
        if (player.isSneaking) {
            if (isPowered(player)) powerOff(player);
            else powerOn(player);
        } else {
            showMainMenu(player);
        }
        return;
    }

    if (!isPowered(player)) return;
    if (!player.isSneaking) return;
    // Sneak + use a block item with power on -> block disguise (B with block)
    const id = event.itemStack.typeId;
    if (id.startsWith("minecraft:") && !id.includes("bucket")) {
        toBlock(player, id);
    }
});

// Right-click a mob with power on -> morph into it (original behavior).
world.afterEvents.playerInteractWithEntity.subscribe(event => {
    const player = event.player;
    const target = event.target;
    if (!player || !target) return;
    const state = load(player);
    if (!state.power) return;

    const mobKey = target.typeId.replace("minecraft:", "");
    if (!MOB_DEFS[mobKey]) return;

    if (state.form === "mob" && player.isSneaking) {
        // Shift + right click switches to that mob (original rule)
        toMob(player, mobKey);
        return;
    }
    if (state.form === "swarm" || state.form === "none") {
        toMob(player, mobKey);
    }
});

// Death: return the carried block, clear all state (original: block goes back).
world.afterEvents.entityDie.subscribe(event => {
    const dead = event.deadEntity;
    if (!dead || dead.typeId !== "minecraft:player") return;
    try {
        const state = load(dead);
        restoreCarriedBlock(dead, state);
        removeAllShells(dead);
    } catch { /* ignore */ }
    clearAll(dead);
});

// Respawn: clean state, fresh power core.
world.afterEvents.playerSpawn.subscribe(event => {
    const player = event.player;
    if (event.initialSpawn) {
        clearAll(player);
        givePowerCore(player);
        try {
            player.sendMessage("§d[Skin Deep] §fScripts running. Use the §eSkin Deep Power§f item: tap = menu, sneak+tap = power ON/OFF. Fallback: /scriptevent skindeep:menu");
        } catch { /* ignore */ }
    }
});

// Left click cancels an armed transfer (original rule).
world.afterEvents.entityHitEntity.subscribe(event => {
    const damager = event.damagingEntity;
    if (!damager || damager.typeId !== "minecraft:player") return;
    const state = load(damager);
    if (state.transferArmed) transferCancel(damager);
});

registerProtections();

// Chat-free fallback commands (touch-friendly):
//   /scriptevent skindeep:menu   -> open the menu
//   /scriptevent skindeep:toggle -> power on/off (V)
//   /scriptevent skindeep:help   -> controls help
world.afterEvents.scriptEventReceive.subscribe(event => {
    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;
    switch (event.id) {
        case "skindeep:menu": showMainMenu(player); break;
        case "skindeep:toggle":
            if (isPowered(player)) powerOff(player);
            else powerOn(player);
            break;
        case "skindeep:help": showHelp(player); break;
    }
});

// ------------------------------------------------------------------ tick loop
system.runInterval(() => {
    const tick = world.currentTick;

    for (const player of world.getAllPlayers()) {
        const state = load(player);

        if (!state.power) {
            // recovery: shells without power must not linger
            if (findShell(player, "form") || findShell(player, "wings") || findShell(player, "carry")) {
                removeAllShells(player);
            }
            continue;
        }

        // follow the form shell with the player's position/rotation
        const formShell = findShell(player, "form");
        if (!formShell) {
            // recovery: respawn missing shell so the player is never a bare ghost
            const def = shellForState(state);
            if (def) spawnShell(player, "form", def.type, { variant: def.variant });
        } else {
            followShell(player, "form", formShellOptions(state.form));
        }

        movementTick(player, state);
    }
}, 2);

function shellForState(state) {
    switch (state.form) {
        case "swarm": return { type: "skindeep:shell_swarm" };
        case "cube": return { type: "skindeep:shell_cube" };
        case "slime": return { type: "skindeep:shell_slime" };
        case "block": {
            return { type: "skindeep:shell_block", variant: variantOfBlock(state.disguiseBlock) };
        }
        case "water": return { type: "skindeep:shell_water" };
        case "boat": return { type: "skindeep:shell_boat" };
        case "mob": {
            const def = MOB_DEFS[state.mob];
            return def ? { type: def.typeId } : { type: "skindeep:shell_swarm" };
        }
        default: return null;
    }
}

function variantOfBlock(typeId) {
    const def = DISGUISE_BLOCKS.find(b => b.typeId === typeId);
    return def ? def.variant : 0;
}

// ------------------------------------------------------------------ startup
system.run(() => {
    try {
        world.sendMessage("§d[Skin Deep] §fBedrock reconstruction loaded. Use the §eSkin Deep Power§f item.");
    } catch { /* ignore */ }
});

// Orphan cleanup: shells whose owner is gone (logout mid-transform).
system.runInterval(() => {
    const players = new Set(world.getAllPlayers().map(p => p.id));
    for (const dimName of ["overworld", "nether", "the_end"]) {
        let shells = [];
        try {
            shells = world.getDimension(dimName).getEntities({ tags: ["sd_owner"] });
        } catch { continue; }
        for (const shell of shells) {
            let owner = null;
            for (const tag of shell.getTags()) {
                if (tag.startsWith("sd_owner:")) { owner = tag.slice(9); break; }
            }
            if (!owner || !players.has(owner)) {
                try { shell.remove(); } catch { /* ignore */ }
            }
        }
    }
}, 200);

// Power core re-grant for players who somehow lost theirs.
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        givePowerCore(player);
    }
}, 600);
