/**
 * Initiative Momentum
 * Combat Tracker Visual Indicator Service
 */

import { MODES } from "./constants.js";
import { getMomentum } from "./momentum-state.js";
import { isEnabled, debugLog } from "./settings.js";

const INDICATOR_CLASS = "im-momentum-indicator";

const SELECTORS = Object.freeze({
    ROW: "li[data-combatant-id]",
    NAME: ".token-name",
    INDICATOR: ".im-momentum-indicator"
});

/**
 * Normalize the native tracker element.
 */
export function getTrackerRoot(element) {
    if (element instanceof HTMLElement) {
        return element;
    }

    if (element?.[0] instanceof HTMLElement) {
        return element[0];
    }

    return null;
}

/**
 * Create a combatant-specific momentum indicator.
 */
export function createMomentumIndicator(state) {
    if (!state) return null;

    const advantage = state.mode === MODES.ADVANTAGE;
    const disadvantage = state.mode === MODES.DISADVANTAGE;

    if (!advantage && !disadvantage) {
        return null;
    }

    const indicator = document.createElement("div");

    indicator.classList.add(
        INDICATOR_CLASS,
        advantage
            ? "im-momentum-advantage"
            : "im-momentum-disadvantage"
    );

    indicator.dataset.momentumMode = state.mode;

    const label = advantage
        ? "Initiative Momentum"
        : "Initiative Fumble";

    const description = advantage
        ? "Advantage on your first attack roll of combat."
        : "Disadvantage on your first attack roll of combat.";

    indicator.title = description;
    indicator.setAttribute(
        "aria-label",
        `${label}: ${description}`
    );

    const icon = document.createElement("i");

    icon.className = advantage
        ? "fa-solid fa-angles-up"
        : "fa-solid fa-angles-down";

    icon.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.textContent = label;

    indicator.append(icon, text);

    return indicator;
}

/**
 * Remove only indicators owned by Initiative Momentum.
 */
export function clearMomentumIndicators(element) {
    const root = getTrackerRoot(element);

    if (!root) return 0;

    const indicators = root.querySelectorAll(
        SELECTORS.INDICATOR
    );

    indicators.forEach(indicator => indicator.remove());

    return indicators.length;
}

/**
 * Render momentum indicators for visible combatant rows.
 */
export function renderMomentumIndicators(
    element,
    combat = game.combat
) {
    const root = getTrackerRoot(element);

    if (!root) return 0;

    clearMomentumIndicators(root);

    if (!isEnabled() || !combat) {
        return 0;
    }

    let rendered = 0;

    const rows = root.querySelectorAll(SELECTORS.ROW);

    for (const row of rows) {
        const combatantId = row.dataset.combatantId;

        const combatant = combat.combatants.get(
            combatantId
        );

        if (!combatant) continue;

        const state = getMomentum(combatant);

        if (!state) continue;

        const nameContainer = row.querySelector(
            SELECTORS.NAME
        );

        if (!nameContainer) continue;

        const indicator = createMomentumIndicator(state);

        if (!indicator) continue;

        nameContainer.appendChild(indicator);

        rendered++;
    }

    debugLog("Momentum indicators rendered", rendered);

    return rendered;
}