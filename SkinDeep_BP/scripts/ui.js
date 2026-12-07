import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { load } from "./state.js";
import { MOB_DEFS, DISGUISE_BLOCKS } from "./registry.js";
import {
    powerOn, powerOff, toCube, toBlock, toWater,
    restoreToSwarm, restoreCarriedBlock
} from "./forms.js";
import {
    transferArmOrGo, transferCancel, toggleClimb,
    carryPickup, carryPlace,
    useMobPower, smotherStart
} from "./abilities.js";
import { actionbar } from "./shell_system.js";

const C = "§d[Skin Deep]§r ";

export function showMainMenu(player) {
    const state = load(player);
    const actions = [];
    const form = new ActionFormData();
    form.title("Skin Deep — Power");
    const lines = [];
    lines.push(state.power
        ? `Power: §aON§r  |  Form: §e${formLabel(state)}§r`
        : "Power: §7OFF§r");
    if (state.carry) lines.push(`Carrying: §e${state.carry.type.replace("minecraft:", "")}§r`);
    form.body(lines.join("\n"));

    const add = (label, sub, fn) => {
        form.button(sub ? `${label}\n§7${sub}` : label);
        actions.push(fn);
    };

    if (!state.power) {
        add("Turn Power ON", "become the voxel swarm", () => powerOn(player));
    } else {
        add("Turn Power OFF", "back to human", () => powerOff(player));
        add("Transfer (50 blocks)", "aim, then confirm", () => transferArmOrGo(player));
        add(state.climbOn ? "Stand Up (stop climbing)" : "Slime Climb (G)", "walls & ceilings", () => toggleClimb(player));
        add("Block Disguise", "pick a block to hide as", () => showDisguiseMenu(player));
        add("Water Puddle", "visual only puddle", () => toWater(player));
        if (state.form === "swarm" && !state.climbOn) add("Cube (Sneak)", "one-block form", () => toCube(player));
        if (state.carry) {
            add("Carry: Place Block", "set it down where you look", () => carryPlace(player));
            add("Carry: Put Block Back", "restore to its original spot", () => restoreCarriedBlock(player));
        } else if (state.form === "swarm") {
            add("Carry: Pick Up Block", "aim at a block (max 32)", () => carryPickup(player));
        }
        if (state.form === "mob" && state.mob && MOB_DEFS[state.mob] && MOB_DEFS[state.mob].power) {
            add(`Use ${state.mob} Power`, "right-click equivalent", () => useMobPower(player));
        }
        if (state.form === "swarm") add("Smother Nearest Mob", "hold/toggle", () => smotherStart(player));
        if (state.form !== "swarm") add("Back to Swarm", "leave current form", () => restoreToSwarm(player));
        if (state.transferArmed) add("Cancel Transfer", "if a ghost is armed", () => transferCancel(player));
    }

    form.show(player).then(res => {
        if (res.canceled) return;
        const fn = actions[res.selection];
        if (fn) fn();
    }).catch(() => { /* UI closed */ });
}

function formLabel(state) {
    switch (state.form) {
        case "swarm": return "Swarm";
        case "cube": return "Cube";
        case "slime": return "Slime (climbing)";
        case "block": return `Block (${(state.disguiseBlock || "?").replace("minecraft:", "")})`;
        case "water": return "Water Puddle";
        case "boat": return "Boat";
        case "mob": return `Mob: ${state.mob}`;
        default: return "Human";
    }
}

export function showDisguiseMenu(player) {
    const form = new ActionFormData();
    form.title("Skin Deep — Block Disguise");
    form.body("Pick a block to become. §7(Bedrock limit: 8 pre-baked disguise blocks — the Java mod supports most vanilla blocks.)");
    for (const b of DISGUISE_BLOCKS) {
        form.button(`${b.label}\n§7disguise`);
    }
    form.button("Back to Swarm");
    form.show(player).then(res => {
        if (res.canceled) return;
        if (res.selection === DISGUISE_BLOCKS.length) {
            restoreToSwarm(player);
            return;
        }
        const b = DISGUISE_BLOCKS[res.selection];
        if (b) toBlock(player, b.typeId);
    }).catch(() => { /* UI closed */ });
}

export function showHelp(player) {
    const form = new MessageFormData();
    form.title("Skin Deep — Controls");
    form.body(
        "Use the Skin Deep Power item:\n" +
        "• §eTap (use)§r → menu does everything\n" +
        "• §eSneak + use§r → quick power ON/OFF\n" +
        "• Power ON + tap a mob → morph into it\n" +
        "• Sneak with power ON → cube form\n" +
        "• Original Java keys: V power, J transfer, G climb, B block/water, H carry\n\n" +
        "§7This addon reproduces those controls with touch-friendly menus and gestures."
    );
    form.button1("Got it");
    form.button2("Close");
    form.show(player).catch(() => { /* ignore */ });
}
