import { world, ItemStack } from "@minecraft/server";

const KEY = "sd:state";

export function defaultState() {
    return {
        power: false,
        form: "none",          // none | swarm | cube | slime | block | water | boat | mob
        mob: null,             // "cow" ... when form === "mob"
        disguiseBlock: null,   // block typeId for block form
        climbOn: false,
        carry: null,           // { type, x, y, z }
        transferArmed: 0,      // world tick when armed, 0 = not armed
        smotherTarget: null,   // entity id
        shellIds: {}           // role -> entity id
    };
}

export function load(player) {
    let raw = null;
    try {
        raw = player.getDynamicProperty(KEY);
    } catch { /* property API unavailable */ }
    if (typeof raw !== "string") return defaultState();
    try {
        return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
        return defaultState();
    }
}

export function save(player, state) {
    try {
        player.setDynamicProperty(KEY, JSON.stringify(state));
    } catch { /* ignore */ }
}

export function modify(player, fn) {
    const state = load(player);
    const result = fn(state);
    save(player, state);
    return result;
}

export function clearAll(player) {
    try { player.setDynamicProperty(KEY, undefined); } catch { /* ignore */ }
}

export function givePowerCore(player) {
    try {
        const inv = player.getComponent("minecraft:inventory");
        if (!inv || !inv.container) return;
        for (let i = 0; i < inv.container.size; i++) {
            const item = inv.container.getItem(i);
            if (item && item.typeId === "skindeep:power_core") return;
        }
        inv.container.addItem(new ItemStack("skindeep:power_core", 1));
    } catch { /* ignore */ }
}
