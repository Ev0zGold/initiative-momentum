import {
    renderNotificationCard
} from "./chat-notifications.js";

import {
    applyCardIntensity,
    resolveEffectiveIntensity
} from "./chat-intensity.js";

import {
    initializeCardAnimation,
    clearCardAnimation,
    prefersReducedMotion
} from "./chat-animation.js";

import {
    getDraftChatPreferences
} from "./chat-settings.js";

const previews = new WeakMap();

function localize(key) {
    return game.i18n.localize(key);
}

function createButton(action, label, icon) {
    const button = document.createElement("button");

    button.type = "button";
    button.dataset.imPreviewAction = action;
    button.className = "im-preview-button";

    const symbol = document.createElement("i");

    symbol.className = `fa-solid ${icon}`;
    symbol.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");

    text.textContent = localize(label);

    button.append(symbol, text);

    return button;
}

export function clearCelebrationPreview(panel) {
    const state = previews.get(panel);

    if (!state) return false;

    if (state.card) {
        clearCardAnimation(state.card);
    }

    state.card = null;

    state.output.replaceChildren();
    state.notice.textContent = "";
    state.clearButton.disabled = true;

    return true;
}

export function showCelebrationPreview(panel, natural) {
    const state = previews.get(panel);

    if (!state) return null;

    if (natural !== 20 && natural !== 1) {
        return null;
    }

    clearCelebrationPreview(panel);

    const preferences = getDraftChatPreferences(
        state.settingsRoot
    );

    const reducedMotion = prefersReducedMotion();

    const effectiveIntensity = resolveEffectiveIntensity({
        intensity: preferences.intensity,
        paused: preferences.paused,
        reducedMotion
    });

    const animated = effectiveIntensity !== "off";

    const template = document.createElement("template");

    template.innerHTML = renderNotificationCard({
        natural,
        actorName: localize("IM.Preview.Combatant"),
        animated: true
    });

    const card = template.content.firstElementChild;

    if (!(card instanceof HTMLElement)) {
        state.notice.textContent = localize(
            "IM.Preview.Error"
        );

        return null;
    }

    applyCardIntensity(card, {
        intensity: preferences.intensity,
        paused: preferences.paused,
        reducedMotion
    });

    card.classList.toggle(
        "im-settled-animation-disabled",
        !preferences.continuous
    );

    state.output.replaceChildren(card);

    state.card = card;
    state.clearButton.disabled = false;

    const phase = initializeCardAnimation(card, {
        createdAt: Date.now(),
        animated,
        reducedMotion
    });

    if (reducedMotion) {
        state.notice.textContent = localize(
            "IM.Preview.ReducedMotion"
        );
    } else if (preferences.paused) {
        state.notice.textContent = localize(
            "IM.Preview.Paused"
        );
    } else {
        state.notice.textContent =
            `${localize("IM.Preview.Intensity")}: ` +
            localize(
                `IM.Intensity.${
                    effectiveIntensity.charAt(0).toUpperCase() +
                    effectiveIntensity.slice(1)
                }`
            );
    }

    return {
        natural,
        preferences,
        effectiveIntensity,
        reducedMotion,
        phase
    };
}

export function createCelebrationPreviewPanel(settingsRoot) {
    if (!(settingsRoot instanceof HTMLElement)) {
        return null;
    }

    const panel = document.createElement("section");

    panel.className = "im-celebration-preview-panel";

    const heading = document.createElement("h3");

    heading.textContent = localize(
        "IM.Preview.Title"
    );

    const hint = document.createElement("p");

    hint.className = "hint";

    hint.textContent = localize(
        "IM.Preview.Hint"
    );

    const buttons = document.createElement("div");

    buttons.className = "im-preview-buttons";

    const natural20 = createButton(
        "natural20",
        "IM.Preview.Natural20",
        "fa-dice-d20"
    );

    const natural1 = createButton(
        "natural1",
        "IM.Preview.Natural1",
        "fa-dice-d20"
    );

    const clearButton = createButton(
        "clear",
        "IM.Preview.Clear",
        "fa-xmark"
    );

    clearButton.disabled = true;

    buttons.append(
        natural20,
        natural1,
        clearButton
    );

    const notice = document.createElement("p");

    notice.className = "im-preview-notice";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");

    const output = document.createElement("div");

    output.className = "im-preview-output";

    const privacy = document.createElement("p");

    privacy.className = "hint";

    privacy.textContent = localize(
        "IM.Preview.LocalOnly"
    );

    panel.append(
        heading,
        hint,
        buttons,
        notice,
        output,
        privacy
    );

    const controller = new AbortController();

    previews.set(panel, {
        settingsRoot,
        output,
        notice,
        clearButton,
        controller,
        card: null
    });

    natural20.addEventListener(
        "click",
        () => showCelebrationPreview(panel, 20),
        { signal: controller.signal }
    );

    natural1.addEventListener(
        "click",
        () => showCelebrationPreview(panel, 1),
        { signal: controller.signal }
    );

    clearButton.addEventListener(
        "click",
        () => clearCelebrationPreview(panel),
        { signal: controller.signal }
    );

    return panel;
}

export function destroyCelebrationPreviewPanel(panel) {
    const state = previews.get(panel);

    if (!state) return false;

    clearCelebrationPreview(panel);

    state.controller.abort();

    previews.delete(panel);

    panel.remove();

    return true;
}

export function getCelebrationPreviewDiagnostics(panel) {
    const state = previews.get(panel);

    return {
        registered: Boolean(state),
        connected: Boolean(panel?.isConnected),
        hasPreview: Boolean(state?.card),
        natural: state?.card
            ? Number(state.card.dataset.imNatural)
            : null,
        intensity:
            state?.card?.dataset.imIntensity ?? null,
        phase:
            state?.card?.dataset.imAnimationPhase ?? null,
        clearEnabled:
            state?.clearButton?.disabled === false
    };
}