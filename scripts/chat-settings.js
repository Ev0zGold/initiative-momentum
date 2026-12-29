import { MODULE_ID } from "./constants.js";

import {
    DEFAULT_INTENSITY,
    normalizeIntensity
} from "./chat-intensity.js";

export const CHAT_SETTINGS = Object.freeze({
    INTENSITY: "celebrationIntensity",
    CONTINUOUS: "continuousSettledAnimation",
    PAUSED: "pauseNotificationAnimations"
});

export const CHAT_SETTING_DEFAULTS = Object.freeze({
    intensity: DEFAULT_INTENSITY,
    continuous: true,
    paused: false
});

let registered = false;

export function registerChatSettings() {
    if (registered) return false;

    game.settings.register(
        MODULE_ID,
        CHAT_SETTINGS.INTENSITY,
        {
            name: "IM.Settings.Intensity.Name",
            hint: "IM.Settings.Intensity.Hint",
            scope: "client",
            config: true,
            type: String,
            choices: {
                off: "IM.Intensity.Off",
                low: "IM.Intensity.Low",
                medium: "IM.Intensity.Medium",
                high: "IM.Intensity.High"
            },
            default: CHAT_SETTING_DEFAULTS.intensity
        }
    );

    game.settings.register(
        MODULE_ID,
        CHAT_SETTINGS.CONTINUOUS,
        {
            name: "IM.Settings.Continuous.Name",
            hint: "IM.Settings.Continuous.Hint",
            scope: "client",
            config: true,
            type: Boolean,
            default: CHAT_SETTING_DEFAULTS.continuous
        }
    );

    game.settings.register(
        MODULE_ID,
        CHAT_SETTINGS.PAUSED,
        {
            name: "IM.Settings.Paused.Name",
            hint: "IM.Settings.Paused.Hint",
            scope: "client",
            config: true,
            type: Boolean,
            default: CHAT_SETTING_DEFAULTS.paused
        }
    );

    registered = true;

    return true;
}

export function chatSettingsRegistered() {
    return registered;
}

export function getChatPreferences() {
    if (!registered) {
        return {
            ...CHAT_SETTING_DEFAULTS
        };
    }

    return {
        intensity: normalizeIntensity(
            game.settings.get(
                MODULE_ID,
                CHAT_SETTINGS.INTENSITY
            )
        ),

        continuous: game.settings.get(
            MODULE_ID,
            CHAT_SETTINGS.CONTINUOUS
        ) === true,

        paused: game.settings.get(
            MODULE_ID,
            CHAT_SETTINGS.PAUSED
        ) === true
    };
}

export function getDraftChatPreferences(root) {
    const saved = getChatPreferences();

    if (!(root instanceof HTMLElement)) {
        return saved;
    }

    const intensity = root.querySelector(
        `[name="${MODULE_ID}.${CHAT_SETTINGS.INTENSITY}"]`
    );

    const continuous = root.querySelector(
        `[name="${MODULE_ID}.${CHAT_SETTINGS.CONTINUOUS}"]`
    );

    const paused = root.querySelector(
        `[name="${MODULE_ID}.${CHAT_SETTINGS.PAUSED}"]`
    );

    return {
        intensity: intensity instanceof HTMLSelectElement
            ? normalizeIntensity(intensity.value)
            : saved.intensity,

        continuous: continuous instanceof HTMLInputElement &&
            continuous.type === "checkbox"
            ? continuous.checked
            : saved.continuous,

        paused: paused instanceof HTMLInputElement &&
            paused.type === "checkbox"
            ? paused.checked
            : saved.paused
    };
}

export function getChatSettingsDiagnostics() {
    return {
        registered: chatSettingsRegistered(),
        scope: "client",
        keys: {
            ...CHAT_SETTINGS
        },
        defaults: {
            ...CHAT_SETTING_DEFAULTS
        },
        preferences: getChatPreferences()
    };
}