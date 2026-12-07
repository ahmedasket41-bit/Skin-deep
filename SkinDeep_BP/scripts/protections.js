import { world, system } from "@minecraft/server";
import { load } from "./state.js";
import { particle, sound, actionbar } from "./shell_system.js";
import { powerOff } from "./forms.js";

// Original (server-side behaviors from the author docs):
// - swarm fall damage halved; a fall can never kill (keep half a heart)
// - elytra crashes get the same treatment
// - explosions tear you apart but never kill (keep half a heart)
// - projectiles pass through the swarm (arrows, tridents, snowballs, fireballs)

const PASS_THROUGH_CAUSES = new Set(["projectile"]);
const FALL_CAUSES = new Set(["fall", "flyIntoWall"]);
const BURST_CAUSES = new Set(["entityExplosion", "blockExplosion"]);

export function registerProtections() {
    let hurtEvent = null;
    try { hurtEvent = world.beforeEvents.entityHurt; } catch { hurtEvent = null; }
    if (!hurtEvent || typeof hurtEvent.subscribe !== "function") {
        console.warn("[SkinDeep] entityHurt before-event unavailable; protections disabled");
        return;
    }
    hurtEvent.subscribe(event => {
        const hurt = event.hurtEntity;
        if (!hurt || hurt.typeId !== "minecraft:player") return;
        let state;
        try { state = load(hurt); } catch { return; }
        if (!state || !state.power) return;

        const cause = event.damageSource && event.damageSource.cause;
        if (PASS_THROUGH_CAUSES.has(cause) && state.form === "swarm") {
            event.cancel = true;
            return;
        }
        if (FALL_CAUSES.has(cause) || BURST_CAUSES.has(cause)) {
            try {
                const hpComp = hurt.getComponent("minecraft:health");
                const hp = hpComp ? hpComp.currentValue : 20;
                let dmg = event.damage;
                if (FALL_CAUSES.has(cause)) {
                    dmg = Math.ceil(dmg / 2);            // fall damage halved
                }
                if (dmg >= hp) dmg = hp - 1;             // never lethal: keep half a heart
                if (dmg < 0) dmg = 0;
                event.damage = dmg;
            } catch { /* health API unavailable */ }
            if (BURST_CAUSES.has(cause)) {
                // voxels fly off, then rebuild (visual approximation)
                const loc = hurt.location;
                system.run(() => {
                    particle(hurt, "minecraft:large_explosion", loc);
                    sound(hurt, "random.explode", { volume: 0.8 });
                });
            }
        }
    });
}
