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

function savedShellId(player, role) {
    try {
        const ids = player.getDynamicProperty("sd:shellIds");
        if (typeof ids === "string") {
            const map = JSON.parse(ids);
            return map[role];
        }
    } catch { /* ignore */ }
    return undefined;
}

function saveShellId(player, role, id) {
    try {
        let map = {};
        const ids = player.getDynamicProperty("sd:shellIds");
        if (typeof ids === "string") map = JSON.parse(ids) || {};
        if (id) map[role] = id; else delete map[role];
        player.setDynamicProperty("sd:shellIds", JSON.stringify(map));
    } catch { /* ignore */ }
}

// Every live shell of (player, role), newest last. Lookup by saved entity id
// first (robust across tag loss), then by tags.
export function findShells(player, role) {
    const out = [];
    const seen = new Set();
    const sid = savedShellId(player, role);
    if (sid) {
        try {
            const e = world.getEntity(sid);
            if (e && e.dimension && player.dimension && e.dimension.id === player.dimension.id) {
                out.push(e); seen.add(e.id);
            }
        } catch { /* id no longer valid */ }
    }
    try {
        const list = player.dimension.getEntities({ tags: [ownerTag(player), `sd_role:${role}`] });
        for (const e of list) {
            if (!seen.has(e.id)) { out.push(e); seen.add(e.id); }
        }
    } catch { /* ignore */ }
    return out;
}

export function findShell(player, role) {
    const list = findShells(player, role);
    return list.length ? list[0] : undefined;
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
        saveShellId(player, role, entity.id);
        if (typeof options.variant === "number") {
            try { entity.triggerEvent(`skindeep:variant${options.variant}`); } catch { /* ignore */ }
        }
        return entity;
    } catch {
        return undefined;
    }
}

// Remove EVERY shell of this role (never leave duplicates behind).
export function removeShell(player, role) {
    const shells = findShells(player, role);
    for (const shell of shells) {
        try { shell.remove(); } catch { /* ignore */ }
    }
    saveShellId(player, role, undefined);
    return shells.length;
}

export function removeAllShells(player) {
    for (const role of ["form", "wings", "carry", "ghost"]) removeShell(player, role);
}

export function followShell(player, role, options = {}) {
    const shells = findShells(player, role);
    if (!shells.length) return;
    if (shells.length > 1) {
        // Safety net: never keep duplicate shells of the same role.
        for (let i = 1; i < shells.length; i++) {
            try { shells[i].remove(); } catch { /* ignore */ }
        }
    }
    const shell = shells[0];
    const yaw = player.rotation.y;
    const pitch = player.rotation.x;
    const loc = {
        x: player.location.x + (options.offsetX || 0),
        y: player.location.y + (options.offsetY || 0),
        z: player.location.z + (options.offsetZ || 0)
    };
    try {
        shell.teleport(loc, {
            dimension: player.dimension,
            rotation: options.trackRotation === false ? { x: shell.rotation.x, y: shell.rotation.y }
                                                      : { x: pitch, y: yaw }
        });
    } catch {
        try { shell.teleport(loc); } catch { /* shell despawned mid-tick */ }
    }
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
