import { world } from "@minecraft/server";
import { SHELL_TYPE } from "./registry.js";

// Cosmetic "shells" are server-side entities that teleport-follow their owner
// every tick. They are visuals + hitbox stand-ins; the player remains the real
// player at all times (identity preserved).

export const ROLE_FORM = "form";   // main form shell
export const ROLE_WINGS = "wings"; // elytra wing shell
export const ROLE_CARRY = "carry"; // carried block shell
export const ROLE_GHOST = "ghost"; // transfer preview

function ownerTag(player) {
    return `sd_owner:${player.id}`;
}

export function findShell(player, role) {
    const tag = `sd_role:${role}`;
    try {
        const list = player.dimension.getEntities({ tags: [ownerTag(player), tag] });
        for (const e of list) return e;
    } catch { /* ignore */ }
    return undefined;
}

export function spawnShell(player, role, shellType, options = {}) {
    removeShell(player, role);
    try {
        const loc = {
            x: player.location.x + (options.offsetX || 0),
            y: player.location.y + (options.offsetY || 0),
            z: player.location.z + (options.offsetZ || 0)
        };
        const entity = player.dimension.spawnEntity(shellType, loc);
        entity.nameTag = "";
        entity.addTag(ownerTag(player));
        entity.addTag(`sd_role:${role}`);
        if (typeof options.variant === "number") {
            try { entity.triggerEvent(`skindeep:variant${options.variant}`); } catch { /* ignore */ }
        }
        return entity;
    } catch {
        return undefined;
    }
}

export function removeShell(player, role) {
    const shell = findShell(player, role);
    if (shell) {
        try { shell.remove(); } catch { /* ignore */ }
    }
    const state = { shellIds: {} };
    try {
        const ids = player.getDynamicProperty("sd:shellIds");
        if (typeof ids === "string") {
            const map = JSON.parse(ids);
            delete map[role];
            player.setDynamicProperty("sd:shellIds", JSON.stringify(map));
        }
    } catch { /* ignore */ }
    return state;
}

export function removeAllShells(player) {
    for (const role of ["form", "wings", "carry", "ghost"]) removeShell(player, role);
}

export function followShell(player, role, options = {}) {
    const shell = findShell(player, role);
    if (!shell) return;
    try {
        const yaw = player.rotation.y;
        const pitch = player.rotation.x;
        const loc = {
            x: player.location.x + (options.offsetX || 0),
            y: player.location.y + (options.offsetY || 0),
            z: player.location.z + (options.offsetZ || 0)
        };
        shell.teleport(loc, {
            dimension: player.dimension,
            rotation: options.trackRotation === false ? { x: shell.rotation.x, y: shell.rotation.y }
                                                      : { x: pitch, y: yaw }
        });
    } catch { /* shell despawned mid-tick */ }
}

// Position for each form's shell relative to the player's feet.
export function formShellOptions(form) {
    switch (form) {
        case "swarm": return {};
        case "cube": return {};
        case "slime": return {};
        case "block": return {};
        case "water": return {};
        case "boat": return { offsetY: -0.2 };
        case "mob": return {};
        default: return {};
    }
}

export function particle(player, name, loc, molang) {
    try {
        player.dimension.spawnParticle(name, loc || player.location, molang);
    } catch { /* unknown particle on this version */ }
}

export function sound(player, id, opts) {
    try {
        player.playSound(id, opts || {});
    } catch { /* ignore */ }
}

export function chat(player, msg) {
    try { player.sendMessage(msg); } catch { /* ignore */ }
}

export function actionbar(player, msg) {
    try {
        player.onScreenDisplay.setActionBar(msg);
    } catch { /* ignore */ }
}
