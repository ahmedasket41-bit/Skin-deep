import { world, system, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";
import { load, modify, clearAll, givePowerCore } from "./state.js";
import { DISGUISE_BLOCKS, MOB_DEFS, SHELL_TYPE } from "./registry.js";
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

console.warn("[SkinDeep] main.js evaluating...");

// ------------------------------------------------------------------ chat commands
// Real slash commands (Bedrock custom commands, namespace required):
//   /skindeep:active_skin  -> power ON/OFF (the requested /Active_Skin)
//   /skindeep:menu         -> open the touch menu
//   /skindeep:give         -> re-grant the power item
function tryRegisterCommands() {
    try {
        const startup = system.beforeEvents && system.beforeEvents.startup;
        if (!startup || typeof startup.subscribe !== "function") {
            console.warn("[SkinDeep] startup event unavailable; slash commands disabled");
            return;
        }
        startup.subscribe(ev => {
            try {
                const reg = ev.customCommandRegistry;
                if (!reg || typeof reg.registerCommand !== "function") {
                    console.warn("[SkinDeep] customCommandRegistry unavailable");
                    return;
                }
                const makeCmd = (name, desc, fn) => {
                    try {
                        reg.registerCommand({
                            name,
                            description: desc,
                            permissionLevel: CommandPermissionLevel.Any,
                            cheatsRequired: false
                        }, (origin) => {
                            try {
                                const player = origin && origin.sourceEntity;
                                if (!player || player.typeId !== "minecraft:player") return;
                                fn(player);
                            } catch (e) {
                                console.warn("[SkinDeep] command error " + name + ": " + e);
                            }
                            return { status: CustomCommandStatus.Success };
                        });
                        console.warn("[SkinDeep] registered /" + name);
                    } catch (e) {
                        console.warn("[SkinDeep] register failed for /" + name + ": " + e);
                    }
                };
                makeCmd("skindeep:active_skin", "Toggle the Skin Deep power (swarm form)",
                    player => { if (isPowered(player)) powerOff(player); else powerOn(player); });
                makeCmd("skindeep:menu", "Open the Skin Deep menu", player => showMainMenu(player));
                makeCmd("skindeep:give", "Get the Skin Deep Power item", player => givePowerCore(player));
            } catch (e) {
                console.warn("[SkinDeep] command registration error: " + e);
            }
        });
        console.warn("[SkinDeep] startup subscriber set");
    } catch (e) {
        console.warn("[SkinDeep] tryRegisterCommands failed: " + e);
    }
}
tryRegisterCommands();

// Guarded event subscription: a missing event on older runtimes must never
// kill the whole script module.
function onEvent(events, name, handler) {
    try {
        const ev = events && events[name];
        if (ev && typeof ev.subscribe === "function") {
            ev.subscribe(handler);
            console.warn("[SkinDeep] subscribed: " + name);
        } else {
            console.warn("[SkinDeep] event unavailable: " + name);
        }
    } catch (e) {
        console.warn("[SkinDeep] subscribe failed: " + name + " (" + e + ")");
    }
}

function isPowered(player) {
    try { return !!load(player).power; } catch { return false; }
}

// ------------------------------------------------------------------ events
onEvent(world.afterEvents, "itemUse", event => {
    const player = event.source || event.player;
    if (!player || player.typeId !== "minecraft:player") return;
    if (!event.itemStack) return;
    if (event.itemStack.typeId !== POWER_ITEM) {
        // B-key equivalents while powered (water bucket -> puddle)
        if (isPowered(player) && event.itemStack.typeId === "minecraft:water_bucket") {
            toWater(player);
        }
        return;
    }
    if (player.isSneaking) {
        if (isPowered(player)) powerOff(player);
        else powerOn(player);
    } else {
        showMainMenu(player);
    }
});

// itemUseOn was removed in @minecraft/server 2.0.0; on touch, sneak+use while
// looking at a block fires playerInteractWithBlock (not itemUse).
onEvent(world.afterEvents, "playerInteractWithBlock", event => {
    const player = event.player;
    if (!player || player.typeId !== "minecraft:player") return;
    let stack = event.itemStack;
    if (!stack) {
        try {
            const eq = player.getComponent("minecraft:equippable");
            stack = eq && eq.getEquipment("Mainhand");
        } catch { /* ignore */ }
    }
    if (!stack) return;

    if (stack.typeId === POWER_ITEM) {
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
    const id = stack.typeId;
    if (id.startsWith("minecraft:") && !id.includes("bucket")) {
        toBlock(player, id);
    }
});

// Right-click a mob with power on -> morph into it (original behavior).
onEvent(world.afterEvents, "playerInteractWithEntity", event => {
    const player = event.player;
    const target = event.target;
    if (!player || !target) return;
    const state = load(player);
    if (!state.power) return;

    const mobKey = target.typeId.replace("minecraft:", "");
    if (!MOB_DEFS[mobKey]) return;

    if (state.form === "mob" && player.isSneaking) {
        toMob(player, mobKey);
        return;
    }
    if (state.form === "swarm" || state.form === "none") {
        toMob(player, mobKey);
    }
});

// Death: return the carried block, clear all state (original: block goes back).
onEvent(world.afterEvents, "entityDie", event => {
    const dead = event.deadEntity;
    if (!dead || dead.typeId !== "minecraft:player") return;
    try {
        const state = load(dead);
        restoreCarriedBlock(dead, state);
        removeAllShells(dead);
    } catch { /* ignore */ }
    clearAll(dead);
});

// Respawn: clean state, fresh power core, welcome diagnostic.
onEvent(world.afterEvents, "playerSpawn", event => {
    const player = event.player;
    if (event.initialSpawn) {
        clearAll(player);
        givePowerCore(player);
        try {
            player.sendMessage("§d[Skin Deep] §f✔ السكربتات شغالة. استخدم عنصر §eSkin Deep Power§f: ضغطة = قائمة، Sneak + ضغطة = تشغيل/إيقاف. بديل: ‎/scriptevent skindeep:menu");
        } catch { /* ignore */ }
    }
});

// Left click cancels an armed transfer (original rule).
onEvent(world.afterEvents, "entityHitEntity", event => {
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
// In @minecraft/server 2.x scriptEventReceive lives on system.afterEvents;
// on 1.x runtimes it was world.afterEvents. Try both.
const scriptEvents = (system.afterEvents && system.afterEvents.scriptEventReceive)
    ? system.afterEvents
    : world.afterEvents;
onEvent(scriptEvents, "scriptEventReceive", event => {
    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;
    switch (event.id) {
        case "skindeep:menu": showMainMenu(player); break;
        case "skindeep:toggle":
            if (isPowered(player)) powerOff(player);
            else powerOn(player);
            break;
        case "skindeep:help": showHelp(player); break;
        case "skindeep:give": givePowerCore(player); break;
    }
});

// ------------------------------------------------------------------ tick loop
system.runInterval(() => {
    let players = [];
    try { players = world.getAllPlayers(); } catch { return; }
    for (const player of players) {
        const state = load(player);

        if (!state.power) {
            if (findShell(player, "form") || findShell(player, "wings") ||
                findShell(player, "carry") || findShell(player, "ghost")) {
                removeAllShells(player);
            }
            continue;
        }

        const formShell = findShell(player, "form");
        if (!formShell) {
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
    console.warn("[SkinDeep] startup tick OK");
    try {
        world.sendMessage("§d[Skin Deep] §f✔ الحزمة اشتغلت — السكربتات تعمل. استخدم عنصر §eSkin Deep Power");
    } catch { /* ignore */ }
});

// Orphan/duplicate sweep: find EVERY Skin Deep shell by type (covers shells
// whose tags were lost in old sessions), then remove any shell whose owner is
// gone, plus duplicates of the same (owner, role).
const SHELL_TYPE_IDS = new Set([
    ...Object.values(SHELL_TYPE),
    ...Object.values(MOB_DEFS).map(d => d.typeId)
]);
system.runInterval(() => {
    let players = [];
    try { players = world.getAllPlayers(); } catch { return; }
    const ids = new Set(players.map(p => p.id));
    const keepers = new Set();
    for (const dimName of ["overworld", "nether", "the_end"]) {
        const dim = world.getDimension(dimName);
        for (const typeId of SHELL_TYPE_IDS) {
            let shells = [];
            try { shells = dim.getEntities({ type: typeId }); } catch { continue; }
            for (const shell of shells) {
                let owner = null, role = null;
                try {
                    for (const tag of shell.getTags()) {
                        if (tag.startsWith("sd_owner:")) owner = tag.slice(9);
                        else if (tag.startsWith("sd_role:")) role = tag.slice(8);
                    }
                } catch { /* ignore */ }
                const key = owner && role ? owner + "|" + role : null;
                if (!owner || !role || !ids.has(owner) || (key && keepers.has(key))) {
                    try { shell.remove(); } catch { /* ignore */ }
                } else if (key) {
                    keepers.add(key);
                }
            }
        }
    }
}, 100);

// Power core re-grant for players who somehow lost theirs.
system.runInterval(() => {
    try {
        for (const player of world.getAllPlayers()) givePowerCore(player);
    } catch { /* ignore */ }
}, 600);

console.warn("[SkinDeep] main.js fully loaded");
