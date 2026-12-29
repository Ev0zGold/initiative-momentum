import { MODULE_ID } from "./constants.js";

import {
    createCelebrationPreviewPanel,
    destroyCelebrationPreviewPanel,
    clearCelebrationPreview,
    getCelebrationPreviewDiagnostics
} from "./chat-preview.js";

import {
    chatSettingsRegistered
} from "./chat-settings.js";

import {
    debugLog
} from "./settings.js";

const trackedApplications = new Map();

let registered = false;
let renderCount = 0;
let cleanupCount = 0;

function getSettingsRoot(app) {
    const element = app?.element;

    if (element instanceof HTMLElement) {
        return element;
    }

    if (element?.[0] instanceof HTMLElement) {
        return element[0];
    }

    return null;
}

function getModuleSection(root) {
    if (!(root instanceof HTMLElement)) {
        return null;
    }

    return root.querySelector(
        `section[data-tab="${MODULE_ID}"]`
    );
}

export function detachCelebrationPreview(app) {
    const state = trackedApplications.get(app);

    if (!state) return false;

    trackedApplications.delete(app);

    state.observer?.disconnect();
    state.controller?.abort();

    destroyCelebrationPreviewPanel(state.panel);

    cleanupCount++;

    return true;
}

export function attachCelebrationPreview(app) {
    if (!chatSettingsRegistered()) {
        return null;
    }

    const root = getSettingsRoot(app);
    const section = getModuleSection(root);

    if (!root?.isConnected || !section) {
        detachCelebrationPreview(app);
        return null;
    }

    const existing = trackedApplications.get(app);

    if (
        existing &&
        existing.root === root &&
        existing.section === section &&
        existing.panel.parentElement === section
    ) {
        return existing.panel;
    }

    detachCelebrationPreview(app);

    const panel = createCelebrationPreviewPanel(root);

    if (!panel) return null;

    section.append(panel);

    const controller = new AbortController();

    const state = {
        root,
        section,
        panel,
        controller,
        observer: null
    };

    trackedApplications.set(app, state);

    const observer = new MutationObserver(() => {
        if (
            !root.isConnected ||
            !panel.isConnected ||
            getSettingsRoot(app) !== root ||
            getModuleSection(root) !== section
        ) {
            detachCelebrationPreview(app);
            return;
        }

        if (
            !section.classList.contains("active") ||
            section.hidden
        ) {
            clearCelebrationPreview(panel);
        }
    });

    state.observer = observer;

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    observer.observe(section, {
        attributes: true,
        attributeFilter: [
            "class",
            "hidden"
        ]
    });

    root.addEventListener(
        "click",
        event => {
            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            const resetButton = target.closest(
                '[data-action="resetDefaults"]'
            );

            if (resetButton) {
                clearCelebrationPreview(panel);
            }
        },
        {
            capture: true,
            signal: controller.signal
        }
    );

    root.addEventListener(
        "change",
        event => {
            const target = event.target;

            if (!(target instanceof HTMLElement)) {
                return;
            }

            const name = target.getAttribute("name");

            if (
                name === `${MODULE_ID}.celebrationIntensity` ||
                name === `${MODULE_ID}.continuousSettledAnimation` ||
                name === `${MODULE_ID}.pauseNotificationAnimations`
            ) {
                clearCelebrationPreview(panel);
            }
        },
        {
            capture: true,
            signal: controller.signal
        }
    );

    const motionPreference = globalThis.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
    );

    motionPreference?.addEventListener(
        "change",
        () => clearCelebrationPreview(panel),
        {
            signal: controller.signal
        }
    );

    renderCount++;

    debugLog(
        "Celebration preview attached",
        app.id
    );

    return panel;
}

export function refreshCelebrationPreviews() {
    let attached = 0;

    for (const app of Array.from(
        trackedApplications.keys()
    )) {
        const root = getSettingsRoot(app);

        if (!root?.isConnected) {
            detachCelebrationPreview(app);
        }
    }

    for (const app of
        foundry.applications.instances.values()
    ) {
        if (
            app.constructor.name === "SettingsConfig" &&
            app.rendered
        ) {
            if (attachCelebrationPreview(app)) {
                attached++;
            }
        }
    }

    return attached;
}

export function registerCelebrationPreviewHooks() {
    if (registered) return false;

    if (!chatSettingsRegistered()) {
        return false;
    }

    Hooks.on(
        "renderSettingsConfig",
        app => {
            try {
                attachCelebrationPreview(app);
            } catch (error) {
                console.error(
                    `${MODULE_ID} | Preview attachment failed`,
                    error
                );

                detachCelebrationPreview(app);
            }
        }
    );

    Hooks.on(
        "closeSettingsConfig",
        app => detachCelebrationPreview(app)
    );

    registered = true;

    refreshCelebrationPreviews();

    return true;
}

export function celebrationPreviewHooksRegistered() {
    return registered;
}

export function getCelebrationPreviewHookDiagnostics() {
    return {
        registered,
        renderCount,
        cleanupCount,
        trackedApplicationCount:
            trackedApplications.size,

        applications: Array.from(
            trackedApplications.entries()
        ).map(([app, state]) => ({
            applicationId: app.id,
            applicationType: app.constructor.name,
            rootConnected: state.root.isConnected,
            sectionConnected: state.section.isConnected,
            observerActive: Boolean(state.observer),
            preview: getCelebrationPreviewDiagnostics(
                state.panel
            )
        }))
    };
}