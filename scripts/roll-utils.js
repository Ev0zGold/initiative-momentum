/**
 * Initiative Momentum
 * Natural Roll Detection Service
 */

import { debugLog } from "./settings.js";

/**
 * Extract the active natural D20 result.
 * Returns null when the result cannot be determined safely.
 *
 * @param {Roll} roll
 * @returns {number|null}
 */
export function getNaturalD20(roll) {
    if (!roll || !Array.isArray(roll.dice)) {
        return null;
    }

    const d20Terms = roll.dice.filter(
        die => die.faces === 20
    );

    if (d20Terms.length !== 1) {
        debugLog("Ambiguous or missing D20 terms");
        return null;
    }

    const die = d20Terms[0];

    if (!Array.isArray(die.results)) {
        return null;
    }

    const activeResults = die.results.filter(
        result =>
            result.active !== false &&
            result.discarded !== true &&
            result.rerolled !== true
    );

    if (activeResults.length !== 1) {
        debugLog("Ambiguous active D20 results");
        return null;
    }

    const natural = activeResults[0].result;

    if (
        !Number.isInteger(natural) ||
        natural < 1 ||
        natural > 20
    ) {
        return null;
    }

    return natural;
}

/**
 * Determine the momentum outcome of a natural roll.
 *
 * @param {number|null} natural
 * @returns {string|null}
 */
export function classifyNaturalRoll(natural) {
    if (natural === 20) return "advantage";
    if (natural === 1) return "disadvantage";

    return null;
}