export const INTENSITY_LEVELS = Object.freeze({
    OFF: "off",
    LOW: "low",
    MEDIUM: "medium",
    HIGH: "high"
});

export const DEFAULT_INTENSITY = INTENSITY_LEVELS.HIGH;

export const INTENSITY_PROFILES = Object.freeze({
    off: Object.freeze({
        animated: false,
        borderSpeed: 0,
        settledSpeed: 0,
        glowStrength: 0,
        particleCount: 0,
        diePulse: false
    }),

    low: Object.freeze({
        animated: true,
        borderSpeed: 6,
        settledSpeed: 20,
        glowStrength: 5,
        particleCount: 0,
        diePulse: false
    }),

    medium: Object.freeze({
        animated: true,
        borderSpeed: 4,
        settledSpeed: 16,
        glowStrength: 12,
        particleCount: 6,
        diePulse: true
    }),

    high: Object.freeze({
        animated: true,
        borderSpeed: 2.5,
        settledSpeed: 12,
        glowStrength: 20,
        particleCount: 14,
        diePulse: true
    })
});

export function normalizeIntensity(value) {
    if (
        typeof value === "string" &&
        Object.hasOwn(INTENSITY_PROFILES, value)
    ) {
        return value;
    }

    return DEFAULT_INTENSITY;
}

export function getIntensityProfile(value) {
    const intensity = normalizeIntensity(value);

    return {
        intensity,
        ...INTENSITY_PROFILES[intensity]
    };
}

export function resolveEffectiveIntensity({
    intensity = DEFAULT_INTENSITY,
    animated = true,
    reducedMotion = false,
    paused = false
} = {}) {
    if (!animated || reducedMotion || paused) {
        return INTENSITY_LEVELS.OFF;
    }

    return normalizeIntensity(intensity);
}

export function clearCardIntensity(card) {
    if (!(card instanceof HTMLElement)) return false;

    for (const property of [
        "--im-border-speed",
        "--im-settled-speed",
        "--im-glow-strength"
    ]) {
        card.style.removeProperty(property);
    }

    card.classList.remove(
        "im-intensity-off",
        "im-intensity-low",
        "im-intensity-medium",
        "im-intensity-high",
        "im-no-die-pulse"
    );

    delete card.dataset.imIntensity;

    for (const particle of card.querySelectorAll(
        ".im-celebration-particle"
    )) {
        particle.classList.remove(
            "im-particle-suppressed"
        );
    }

    return true;
}

export function applyCardIntensity(
    card,
    options = {}
) {
    if (!(card instanceof HTMLElement)) return null;

    if (!card.classList.contains("im-celebration")) {
        return null;
    }

    const intensity = resolveEffectiveIntensity(options);
    const profile = getIntensityProfile(intensity);

    clearCardIntensity(card);

    card.dataset.imIntensity = intensity;

    card.classList.add(
        `im-intensity-${intensity}`
    );

    card.style.setProperty(
        "--im-border-speed",
        `${profile.borderSpeed}s`
    );

    card.style.setProperty(
        "--im-settled-speed",
        `${profile.settledSpeed}s`
    );

    card.style.setProperty(
        "--im-glow-strength",
        `${profile.glowStrength}px`
    );

    card.classList.toggle(
        "im-no-die-pulse",
        !profile.diePulse
    );

    const particles = Array.from(
        card.querySelectorAll(
            ".im-celebration-particle"
        )
    );

    particles.forEach((particle, index) => {
        particle.classList.toggle(
            "im-particle-suppressed",
            index >= profile.particleCount
        );
    });

    return {
        ...profile,
        availableParticles: particles.length,
        enabledParticles: Math.min(
            particles.length,
            profile.particleCount
        )
    };
}