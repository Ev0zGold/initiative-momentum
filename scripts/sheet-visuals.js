/**
 * Initiative Momentum
 * Actor Sheet Visual Service
 */

import { MODES } from "./constants.js";
import { getMomentum } from "./momentum-state.js";
import { isEnabled, debugLog } from "./settings.js";

const BANNER_CLASS = "im-sheet-banner";

export function getSheetRoot(app) {
    const element = app?.element;

    if (element instanceof HTMLElement) {
        return element;
    }

    if (element?.[0] instanceof HTMLElement) {
        return element[0];
    }

    return null;
}

export function getSheetActor(app) {
    const actor =
        app?.actor ??
        app?.document ??
        app?.object;

    return actor?.documentName === "Actor"
        ? actor
        : null;
}

export function resolveSheetCombatant(
    actor,
    combat = game.combat
) {
    if (!actor || !combat?.combatants) {
        return null;
    }

    const combatants = Array.from(combat.combatants);

    let matches;

    if (actor.isToken) {
        const token = actor.token;

        if (!token?.id || !token.parent?.id) {
            return null;
        }

        matches = combatants.filter(combatant => {
            const sceneId =
                combatant.sceneId ??
                combatant.token?.parent?.id ??
                combat.scene?.id;

            return (
                combatant.tokenId === token.id &&
                sceneId === token.parent.id &&
                combatant.actor?.uuid === actor.uuid
            );
        });
    } else {
        matches = combatants.filter(combatant =>
            combatant.actor?.uuid === actor.uuid
        );
    }

    if (matches.length !== 1) {
        debugLog(
            "Sheet combatant missing or ambiguous",
            actor.name,
            matches.length
        );

        return null;
    }

    const combatant = matches[0];

    if (!game.user.isGM && (
        !actor.isOwner ||
        combatant.hidden ||
        combatant.token?.hidden
    )) {
        return null;
    }

    return combatant;
}

export function createSheetBanner(mode, compact = false) {
    if (
        mode !== MODES.ADVANTAGE &&
        mode !== MODES.DISADVANTAGE
    ) {
        return null;
    }

    const advantage = mode === MODES.ADVANTAGE;

    const banner = document.createElement("div");

    banner.classList.add(
        BANNER_CLASS,
        `im-sheet-banner-${mode}`
    );

    if (compact) {
        banner.classList.add("im-sheet-banner-compact");
    }

    banner.dataset.momentumMode = mode;
    banner.setAttribute("role", "status");

    const icon = document.createElement("i");

    icon.className = advantage
        ? "fa-solid fa-angles-up"
        : "fa-solid fa-angles-down";

    icon.setAttribute("aria-hidden", "true");

    const content = document.createElement("div");
    content.className = "im-sheet-banner-content";

    const title = document.createElement("div");
    title.className = "im-sheet-banner-title";

    title.textContent = advantage
        ? "Initiative Momentum"
        : "Initiative Fumble";

    const description = document.createElement("div");

    description.textContent = advantage
        ? "Advantage on your first attack roll of combat."
        : "Disadvantage on your first attack roll of combat.";

    content.append(title, description);
    banner.append(icon, content);

    return banner;
}

export function clearSheetIndicators(root) {
    if (!root) return 0;

    const banners = root.querySelectorAll(
        `.${BANNER_CLASS}`
    );

    banners.forEach(banner => banner.remove());

    return banners.length;
}

export function positionCharacterBanner(root, banner) {
    if (!root || !banner?.isConnected) {
        return false;
    }

    banner.style.marginTop = "0px";

    const scores = Array.from(
        root.querySelectorAll(
            ".ability-scores .ability-score"
        )
    );

    const visibleElements = scores
        .flatMap(element => [
            element,
            ...element.querySelectorAll("*")
        ])
        .filter(element => {
            const bounds =
                element.getBoundingClientRect();

            const style = getComputedStyle(element);

            return (
                bounds.width > 0 &&
                bounds.height > 0 &&
                style.display !== "none" &&
                style.visibility !== "hidden"
            );
        });

    if (!visibleElements.length) {
        return true;
    }

    const scoreBottom = Math.max(
        ...visibleElements.map(element =>
            element.getBoundingClientRect().bottom
        )
    );

    const clearance = Math.max(
        0,
        Math.ceil(
            scoreBottom -
            banner.getBoundingClientRect().top + 8
        )
    );

    banner.style.marginTop = `${clearance}px`;

    return true;
}

export function renderSheetIndicator(
    app,
    combat = game.combat
) {
    const root = getSheetRoot(app);

    if (!root) return false;

    if (
        !isEnabled() ||
        !root.isConnected ||
        !root.matches(".dnd5e2.actor")
    ) {
        clearSheetIndicators(root);
        return false;
    }

    const actor = getSheetActor(app);

    if (!actor) {
        clearSheetIndicators(root);
        return false;
    }

    const character = actor.type === "character";
    const npc = actor.type === "npc";

    if (!character && !npc) {
        clearSheetIndicators(root);
        return false;
    }

    const combatant = resolveSheetCombatant(
        actor,
        combat
    );

    const state = getMomentum(combatant);

    if (!state) {
        clearSheetIndicators(root);
        return false;
    }

    const target = character
        ? root.querySelector(".main-content > .tab-body")
        : root.querySelector(".sheet-header");

    if (!target) {
        clearSheetIndicators(root);
        return false;
    }

    const existing = Array.from(
        root.querySelectorAll(`.${BANNER_CLASS}`)
    );

    let banner = existing[0];

    const correctPlacement = banner && (
        character
            ? banner.parentElement === target &&
              target.firstElementChild === banner
            : target.nextElementSibling === banner
    );

    if (
        existing.length !== 1 ||
        !correctPlacement ||
        banner.dataset.momentumMode !== state.mode
    ) {
        clearSheetIndicators(root);

        banner = createSheetBanner(
            state.mode,
            character
        );

        if (!banner) return false;

        if (character) {
            target.prepend(banner);
        } else {
            target.insertAdjacentElement(
                "afterend",
                banner
            );
        }
    }

    if (character) {
        positionCharacterBanner(root, banner);
    }

    debugLog(
        "Sheet momentum indicator rendered",
        actor.name,
        state.mode
    );

    return true;
}