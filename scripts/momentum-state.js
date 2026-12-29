/**
 * Initiative Momentum
 * Combatant State Management
 */

import {
    MODULE_ID,
    FLAGS,
    MODES
} from "./constants.js";

import {
    debugLog
} from "./settings.js";

export function getMomentum(combatant) {
    if (!combatant) return null;

    const state = combatant.getFlag(
        MODULE_ID,
        FLAGS.STATE
    );

    if (!state) return null;

    if (
        state.mode !== MODES.ADVANTAGE &&
        state.mode !== MODES.DISADVANTAGE
    ) {
        return null;
    }

    if (state.combatId !== combatant.parent?.id) {
        return null;
    }

    return state;
}

export async function assignMomentum(
    combatant,
    natural
) {
    if (!combatant?.parent) return null;

    if (natural !== 20 && natural !== 1) {
        await clearMomentum(combatant);
        return null;
    }

    const state = {
        combatId: combatant.parent.id,
        combatantId: combatant.id,
        natural,
        mode: natural === 20
            ? MODES.ADVANTAGE
            : MODES.DISADVANTAGE,
        assignedAt: Date.now()
    };

    await combatant.setFlag(
        MODULE_ID,
        FLAGS.STATE,
        state
    );

    debugLog(
        "Momentum assigned",
        combatant.name,
        state
    );

    return state;
}

export async function clearMomentum(combatant) {
    if (!combatant) return false;

    const state = combatant.getFlag(
        MODULE_ID,
        FLAGS.STATE
    );

    if (!state) return false;

    await combatant.unsetFlag(
        MODULE_ID,
        FLAGS.STATE
    );

    debugLog(
        "Momentum cleared",
        combatant.name
    );

    return true;
}

export async function consumeMomentum(combatant) {
    const state = getMomentum(combatant);

    if (!state) return null;

    await clearMomentum(combatant);

    debugLog(
        "Momentum consumed",
        combatant.name,
        state
    );

    return state;
}

export async function clearCombatMomentum(combat) {
    if (!combat) return 0;

    let cleared = 0;

    for (const combatant of combat.combatants) {
        if (await clearMomentum(combatant)) {
            cleared++;
        }
    }

    debugLog(
        "Combat momentum cleared",
        combat.id,
        cleared
    );

    return cleared;
}