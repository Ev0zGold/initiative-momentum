import { MODES } from "./constants.js";

export const CHAT_CARD_VERSION = 1;

export const CHAT_ANIMATION = Object.freeze({
    CELEBRATION_DURATION: 8000,
    PARTICLE_COUNT: 14
});

export function escapeChatHTML(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

export function getNotificationData(natural) {
    if (natural === 20) {
        return {
            natural: 20,
            mode: MODES.ADVANTAGE,
            theme: "golden-triumph",
            title: "Initiative Momentum",
            subtitle: "Natural 20 on initiative!",
            description:
                "Advantage on your first attack roll of combat.",
            icon: "fa-angles-up"
        };
    }

    if (natural === 1) {
        return {
            natural: 1,
            mode: MODES.DISADVANTAGE,
            theme: "crimson-chaos",
            title: "Initiative Fumble",
            subtitle: "Natural 1 on initiative!",
            description:
                "Disadvantage on your first attack roll of combat.",
            icon: "fa-angles-down"
        };
    }

    return null;
}

function renderParticles() {
    return Array.from(
        { length: CHAT_ANIMATION.PARTICLE_COUNT },
        (_, index) => {
            const left = (index * 29 + 7) % 96;
            const top = (index * 37 + 11) % 90;
            const delay = (index * 0.17).toFixed(2);

            return `
                <span
                    class="im-celebration-particle"
                    aria-hidden="true"
                    style="left:${left}%;top:${top}%;animation-delay:${delay}s;"
                ></span>
            `;
        }
    ).join("");
}

function renderDie(natural) {
    return `
        <svg
            class="im-celebration-die"
            viewBox="0 0 80 80"
            aria-hidden="true"
            focusable="false"
        >
            <polygon
                points="40,3 73,22 73,58 40,77 7,58 7,22"
                fill="#242020"
                stroke="currentColor"
                stroke-width="2"
            />

            <path
                d="M40 3 L18 51 L62 51 Z
                   M7 22 L62 51 L40 77
                   L18 51 L73 22
                   M7 58 L18 51
                   M73 58 L62 51"
                fill="none"
                stroke="currentColor"
                opacity=".65"
            />

            <text
                x="40"
                y="45"
                text-anchor="middle"
                font-size="24"
                font-weight="bold"
                fill="currentColor"
            >${natural}</text>
        </svg>
    `;
}

export function renderNotificationCard({
    natural,
    actorName,
    animated = true
} = {}) {
    const data = getNotificationData(natural);

    if (!data) return null;

    const safeName = escapeChatHTML(
        String(actorName ?? "").trim() || "Combatant"
    );

    const animationClass = animated
        ? "im-animation-enabled"
        : "im-animation-disabled";

    const themeClass =
        data.mode === MODES.DISADVANTAGE
            ? "fumble"
            : "momentum";

    return `
        <div
            class="im-celebration ${themeClass} ${animationClass}"
            data-im-card-version="${CHAT_CARD_VERSION}"
            data-im-theme="${data.theme}"
            data-im-natural="${data.natural}"
            data-im-mode="${data.mode}"
            role="group"
            aria-label="${escapeChatHTML(data.title)}"
        >
            <div class="im-celebration-inner">

                ${animated ? renderParticles() : ""}

                <div class="im-celebration-header">

                    ${renderDie(data.natural)}

                    <div class="im-celebration-details">

                        <div class="im-celebration-title">
                            ${escapeChatHTML(data.title)}
                        </div>

                        <div class="im-celebration-actor">
                            ${safeName}
                        </div>

                        <div class="im-celebration-subtitle">
                            ${escapeChatHTML(data.subtitle)}
                        </div>

                    </div>
                </div>

                <div class="im-celebration-effect">

                    <i
                        class="fa-solid ${data.icon}"
                        aria-hidden="true"
                    ></i>

                    ${escapeChatHTML(data.description)}

                </div>
            </div>
        </div>
    `;
}