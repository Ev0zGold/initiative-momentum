import {
    getSheetRoot,
    getSheetActor,
    renderSheetIndicator,
    clearSheetIndicators
} from "./sheet-visuals.js";

import { debugLog } from "./settings.js";

let registered = false;
let refreshQueued = false;
let refreshCount = 0;

const trackedSheets = new Map();

function isSupportedSheet(app) {
    const actor = getSheetActor(app);
    const root = getSheetRoot(app);

    return Boolean(
        actor &&
        root?.isConnected &&
        root.matches(".dnd5e2.actor") &&
        ["character", "npc"].includes(actor.type)
    );
}

function untrackSheet(app) {
    const entry = trackedSheets.get(app);

    if (!entry) return false;

    entry.resizeObserver?.disconnect();
    entry.mutationObserver?.disconnect();

    clearSheetIndicators(entry.root);

    trackedSheets.delete(app);

    return true;
}

function trackSheet(app) {
    if (!isSupportedSheet(app)) return false;

    const root = getSheetRoot(app);
    const existing = trackedSheets.get(app);

    if (existing?.root === root) return true;

    if (existing) untrackSheet(app);

    const entry = {
        root,
        resizeObserver: null,
        mutationObserver: null
    };

    if (getSheetActor(app).type === "character") {
        entry.resizeObserver = new ResizeObserver(() => {
            queueRefresh();
        });

        entry.resizeObserver.observe(root);

        entry.mutationObserver = new MutationObserver(records => {
            const layoutChanged = records.some(record => {
                const target = record.target;

                if (!(target instanceof Element)) {
                    return false;
                }

                if (target.closest(".im-sheet-banner")) {
                    return false;
                }

                return target.matches(
                    ".tab, .ability-scores, .tab-body, .main-content"
                ) || Boolean(
                    target.closest(".ability-scores")
                );
            });

            if (layoutChanged) queueRefresh();
        });

        entry.mutationObserver.observe(root, {
            subtree: true,
            attributes: true,
            attributeFilter: [
                "class",
                "hidden",
                "aria-hidden"
            ]
        });
    }

    trackedSheets.set(app, entry);

    return true;
}

export function refreshSheetVisuals() {
    let rendered = 0;

    for (const [app, entry] of trackedSheets) {
        if (
            !entry.root.isConnected ||
            !isSupportedSheet(app)
        ) {
            untrackSheet(app);
            continue;
        }

        if (getSheetRoot(app) !== entry.root) {
            trackSheet(app);
        }

        try {
            if (renderSheetIndicator(app)) {
                rendered++;
            }
        } catch (error) {
            console.error(
                "Initiative Momentum | Sheet render failed",
                error
            );
        }
    }

    refreshCount++;

    debugLog(
        "Sheet visuals refreshed",
        rendered
    );

    return rendered;
}

function queueRefresh() {
    if (refreshQueued) return;

    refreshQueued = true;

    requestAnimationFrame(() => {
        refreshQueued = false;

        try {
            refreshSheetVisuals();
        } catch (error) {
            console.error(
                "Initiative Momentum | Sheet refresh failed",
                error
            );
        }
    });
}

export function registerSheetHooks() {
    if (registered) return false;

    registered = true;

    Hooks.on("renderActorSheetV2", app => {
        if (trackSheet(app)) {
            queueRefresh();
        }
    });

    Hooks.on("closeActorSheetV2", app => {
        untrackSheet(app);
    });

    const refreshHooks = [
        "createCombatant",
        "updateCombatant",
        "deleteCombatant",
        "createCombat",
        "updateCombat",
        "deleteCombat",
        "updateActor",
        "updateToken",
        "updateSetting",
        "canvasReady"
    ];

    for (const hook of refreshHooks) {
        Hooks.on(hook, queueRefresh);
    }

    for (
        const app of
        foundry.applications.instances.values()
    ) {
        trackSheet(app);
    }

    queueRefresh();

    debugLog("Sheet lifecycle hooks registered");

    return true;
}

export function sheetHooksRegistered() {
    return registered;
}

export function getSheetHookDiagnostics() {
    return {
        registered,
        refreshQueued,
        refreshCount,
        trackedSheetCount: trackedSheets.size,

        sheets: Array.from(
            trackedSheets,
            ([app, entry]) => ({
                actor: getSheetActor(app)?.name ?? null,
                actorType: getSheetActor(app)?.type ?? null,
                connected: entry.root.isConnected,

                resizeObserver:
                    Boolean(entry.resizeObserver),

                mutationObserver:
                    Boolean(entry.mutationObserver),

                bannerCount:
                    entry.root.querySelectorAll(
                        ".im-sheet-banner"
                    ).length
            })
        )
    };
}