/**
 * Initiative Momentum
 * Combatant Resolution Service
 */

import { debugLog } from "./settings.js";

/**
 * Resolve a combatant from a chat message speaker.
 *
 * Token and scene identity take priority.
 * Actor-only matching requires a unique result.
 *
 * @param {Combat} combat
 * @param {object} speaker
 * @returns {Combatant|null}
 */
export function resolveCombatant(combat, speaker) {
    if (!combat?.combatants || !speaker) {
        return null;
    }

    const combatants = Array.from(combat.combatants);

    if (speaker.token) {
        const matches = combatants.filter(combatant => {
            const sceneId =
                combatant.sceneId ??
                combatant.token?.parent?.id ??
                combat.scene?.id;

            return (
                combatant.tokenId === speaker.token &&
                (!speaker.scene || sceneId === speaker.scene) &&
                (!speaker.actor ||
                    combatant.actor?.id === speaker.actor)
            );
        });

        if (matches.length === 1) {
            return matches[0];
        }

        debugLog("Token resolution failed", speaker);

        return null;
    }

    if (speaker.actor) {
        const matches = combatants.filter(combatant => {
            const sceneId =
                combatant.sceneId ??
                combatant.token?.parent?.id ??
                combat.scene?.id;

            return (
                combatant.actor?.id === speaker.actor &&
                (!speaker.scene || sceneId === speaker.scene)
            );
        });

        if (matches.length === 1) {
            return matches[0];
        }

        debugLog("Actor resolution ambiguous", speaker);
    }

    return null;
}

/**
 * Resolve a combatant from an initiative chat message.
 *
 * @param {ChatMessage} message
 * @param {Combat} combat
 * @returns {Combatant|null}
 */
export function resolveInitiativeCombatant(
    message,
    combat = game.combat
) {
    if (!message?.flags?.core?.initiativeRoll) {
        return null;
    }

    return resolveCombatant(combat, message.speaker);
}