let speciesData = [];
let currentLanguage = "pt";
let currentSpeciesTranslations = {};
let currentSpeciesDetailTranslations = {};
let currentPageTranslations = {};
let _loadToken = 0; // token to avoid race conditions when switching language

/* ---------------- UTIL ---------------- */

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function getUrlParams() {
    return new URLSearchParams(window.location.search);
}

function getSpeciesIdFromUrl() {
    return getUrlParams().get("id");
}

/* ---------------- DETECT PAGE TYPE ---------------- */

function getSpeciesDataSource() {
    const source = getUrlParams().get("source");

    if (source === "birds" || source === "cetaceans" || source === "arrabida" || source === "faq") return source;

    const path = window.location.pathname.split("/").pop();

    if (path.includes("birds")) return "birds";
    if (path.includes("bird")) return "birds";
    if (path.includes("arrabida")) return "arrabida";
    if (path.includes("faq")) return "faq";

    return "cetaceans";
}

/* ---------------- DATA FILES ---------------- */

function getSpeciesDataFile() {
    const source = getSpeciesDataSource();
    const base = source === 'birds' ? 'birds' : (source === 'arrabida' ? 'arrabida' : 'cetaceans');

    // Prefer language-specific file (e.g. data/birds_en.json), fallback handled by loader
    return `data/${base}_${currentLanguage}.json`;
}

/* ---------------- PAGES ---------------- */

function getSpeciesDetailPage() {
    const source = getSpeciesDataSource();
    if (source === "birds") return "bird.html";
    if (source === "arrabida") return "place.html";
    return "species.html";
}

function getSpeciesListPage() {
    const source = getSpeciesDataSource();
    if (source === "birds") return "birds.html";
    if (source === "arrabida") return "arrabida.html";
    return "cetaceans.html";
}

/* ---------------- LANGUAGE UI ---------------- */

function applyPageTranslations(data) {
    currentPageTranslations = data || {};

    setText("site-title", data.siteTitle);
    setText("tagline", data.tagline);

    const pageKey = getSpeciesDataSource();

    setText("page-title", data[pageKey]?.title);
    setText("page-description", data[pageKey]?.description);

    setText("cetaceans-title", data.cetaceans?.title);
    setText("cetaceans-description", data.cetaceans?.description);
    setText("birds-title", data.birds?.title);
    setText("birds-description", data.birds?.description);
    setText("arrabida-title", data.arrabida?.title);
    setText("arrabida-description", data.arrabida?.description);
    setText("faq-title", data.faq?.title);
    setText("faq-description", data.faq?.description);

    if (document.getElementById("faq-accordion")) {
        renderFaqAccordion(data);
    }

    document.title = pageKey === "birds" ? "Aves Marinhas" : (pageKey === "arrabida" ? "Arrábida" : pageKey === "faq" ? "FAQ" : "Cetáceos");
}

/* ---------------- LOAD LANGUAGE ---------------- */

async function loadLanguage(lang) {
    const token = ++_loadToken;
    currentLanguage = lang;
    try {
        localStorage.setItem('lng', lang);
    } catch (e) {
        // ignore storage errors (e.g., privacy mode)
    }

    try {
        const langFile = `data/${lang}.json`;
        console.debug("Fetching language file:", langFile);
        const res = await fetch(langFile);
        const data = await res.json();

        // If a newer load started, abandon this one
        if (token !== _loadToken) return;

        const source = getSpeciesDataSource();
        const isBirds = source === "birds";
        const isArrabida = source === "arrabida";

        currentSpeciesTranslations = isBirds
            ? (data.birdsSpecies || {})
            : (isArrabida ? (data.arrabidaSpecies || {}) : (data.species || {}));

            // Use placeDetail translations for Arrábida places, otherwise speciesDetail
            currentSpeciesDetailTranslations = isArrabida ? (data.placeDetail || {}) : (data.speciesDetail || {});

        applyPageTranslations(data);

        // After loading language translations, reload species data
        // so speciesData always matches `currentLanguage`.
        await loadSpecies(token);

    } catch (err) {
        console.error("Language load error:", err);
    }
}

/* ---------------- LOAD DATA ---------------- */

async function loadSpecies() {
    try {
        // If called with a token (from loadLanguage) it will be used to
        // detect if this load is still current. Otherwise use the
        // global token at start of this function.
        const startToken = arguments[0] || _loadToken;
        const source = getSpeciesDataSource();
        const base = source === 'birds' ? 'birds' : (source === 'arrabida' ? 'arrabida' : 'cetaceans');
        const langFile = `data/${base}_${currentLanguage}.json`;
        const defaultFile = `data/${base}.json`;

        console.debug("Attempting to fetch species data (lang-specific first):", langFile);

        let res;
        try {
            res = await fetch(langFile);
            if (!res.ok) {
                // try default fallback
                console.debug(`Lang-specific file not found (status ${res.status}), falling back to ${defaultFile}`);
                res = await fetch(defaultFile);
            }
        } catch (e) {
            // network error, try fallback
            console.debug("Error fetching lang-specific file, trying fallback:", e);
            res = await fetch(defaultFile);
        }

        const json = await res.json();

        // If a newer load started, abandon applying these results
        if (startToken !== _loadToken) return;

        speciesData = json;

        render(); // render após carregar dados corretos
    } catch (err) {
        console.error("Species load error:", err);
    }
}

/* ---------------- FAQ ---------------- */

function getFaqEntries(data) {
    const faqData = data?.faq || {};
    const entries = [];

    for (let i = 1; i <= 8; i += 1) {
        const questionId = `faq_q${i}`;
        const answerId = `faq_a${i}`;
        const directQuestion = faqData[questionId] || faqData[questionId.toUpperCase()];
        const directAnswer = faqData[answerId] || faqData[answerId.toUpperCase()];
        const arrayQuestion = Array.isArray(faqData.questions) ? faqData.questions[i - 1] : null;
        const arrayAnswer = Array.isArray(faqData.answers) ? faqData.answers[i - 1] : null;
        const itemQuestion = directQuestion || arrayQuestion || "";
        const itemAnswer = directAnswer || arrayAnswer || "";

        entries.push({ question: itemQuestion, answer: itemAnswer });
    }

    return entries;
}

function setFaqItemState(button, isOpen) {
    const answer = document.getElementById(button.getAttribute("aria-controls"));

    if (!answer) return;

    button.setAttribute("aria-expanded", String(isOpen));

    if (isOpen) {
        answer.hidden = false;
        requestAnimationFrame(() => {
            answer.style.maxHeight = `${answer.scrollHeight}px`;
            answer.style.opacity = "1";
        });
        return;
    }

    answer.style.maxHeight = "0px";
    answer.style.opacity = "0";

    setTimeout(() => {
        if (button.getAttribute("aria-expanded") === "false") {
            answer.hidden = true;
        }
    }, 250);
}

function attachFaqEvents() {
    const items = Array.from(document.querySelectorAll(".faq-item"));

    items.forEach(item => {
        const button = item.querySelector(".faq-question");
        if (!button || button.dataset.bound === "true") return;

        button.dataset.bound = "true";
        button.addEventListener("click", () => {
            const isOpen = button.getAttribute("aria-expanded") === "true";

            items.forEach(otherItem => {
                const otherButton = otherItem.querySelector(".faq-question");
                const otherAnswer = otherItem.querySelector(".faq-answer");

                if (otherButton && otherButton !== button) {
                    otherButton.setAttribute("aria-expanded", "false");
                    if (otherAnswer) {
                        otherAnswer.hidden = true;
                        otherAnswer.style.maxHeight = "0px";
                        otherAnswer.style.opacity = "0";
                    }
                }
            });

            setFaqItemState(button, !isOpen);
        });
    });
}

function renderFaqAccordion(data) {
    const container = document.getElementById("faq-accordion");
    if (!container) return;

    const faqData = data || currentPageTranslations || {};
    const entries = getFaqEntries(faqData);

    entries.forEach((entry, index) => {
        const questionId = `faq_q${index + 1}`;
        const answerId = `faq_a${index + 1}`;
        const questionText = document.getElementById(`${questionId}_text`);
        const answerText = document.getElementById(`${answerId}_text`);

        if (questionText) {
            questionText.textContent = entry.question;
        }

        if (answerText) {
            answerText.textContent = entry.answer;
        }

        const button = document.getElementById(questionId);
        if (button) {
            button.setAttribute("aria-label", entry.question);
        }

        const answer = document.getElementById(answerId);
        if (answer) {
            answer.style.maxHeight = "0px";
            answer.style.opacity = "0";
            answer.hidden = true;
        }
    });

    attachFaqEvents();
}

/* ---------------- RENDER CONTROLLER (FIX PRINCIPAL) ---------------- */

function render() {
    const source = getSpeciesDataSource();

    if (source === "faq") {
        renderFaqAccordion(currentPageTranslations);
        return;
    }

    if (!speciesData.length) return;

    if (source === "arrabida") {
        if (document.getElementById("places-grid")) {
            renderPlacesList();
        }
        if (document.getElementById("species-detail")) {
            renderSpeciesDetail();
        }
        return;
    }

    if (document.getElementById("species-grid")) {
        renderSpeciesList();
    }

    if (document.getElementById("species-detail")) {
        renderSpeciesDetail();
    }
}

/* ---------------- LIST ---------------- */

function renderSpeciesList() {
    const container = document.getElementById("species-grid");
    if (!container) return;

    const detailPage = getSpeciesDetailPage();
    const source = getSpeciesDataSource();

    container.innerHTML = speciesData.map(item => {
        const t = currentSpeciesTranslations[item.id] || {};

        // For `bottlenose` use the canonical `item.name` (avoid stale translation)
        const name = item.id === 'bottlenose' ? item.name : (t.name || "");
        const subtitle = t.subtitle || "";

        return `
            <a href="${detailPage}?id=${item.id}&source=${source}" class="species-card">
                <div class="species-image-wrap">
                    <img src=${item.image}?v=2 alt="${name}" loading="lazy" onerror="this.style.display='none'">
                </div>
                <div class="species-content">
                    <h3 class="species-name">${name}</h3>
                    <p class="species-subtitle">${subtitle}</p>
                </div>
            </a>
        `;
    }).join("");
}

function renderPlacesList() {
    const container = document.getElementById("places-grid");
    if (!container) return;

    const detailPage = getSpeciesDetailPage();
    const source = getSpeciesDataSource();

    container.innerHTML = speciesData.map(item => {
        const t = currentSpeciesTranslations[item.id] || {};

        const name = t.name || item.name || "";
        const subtitle = t.subtitle || item.subtitle || "";

        return `
            <a href="${detailPage}?id=${item.id}&source=${source}" class="species-card">
                <div class="species-image-wrap">
                    <img src="${item.image}" alt="${name}">
                </div>
                <div class="species-content">
                    <h3 class="species-name">${name}</h3>
                    <p class="species-subtitle">${subtitle}</p>
                </div>
            </a>
        `;
    }).join("");
}

/* ---------------- DETAIL ---------------- */

function renderSpeciesDetail() {
    const container = document.getElementById("species-detail");
    if (!container) return;

    const id = getSpeciesIdFromUrl();
    console.debug("renderSpeciesDetail() id=", id, "language=", currentLanguage, "dataFile=", getSpeciesDataFile());
    const item = speciesData.find(s => s.id === id);

    if (!item) {
        container.innerHTML = "<p>Species not found</p>";
        return;
    }

    const t = currentSpeciesTranslations[item.id] || {};
    const dt = currentSpeciesDetailTranslations;
    const source = getSpeciesDataSource();

    const label = t.name || item.name;
    const subtitle = t.subtitle || item.subtitle;

    // Choose fields per source: Arrábida places have a smaller set
    const fields = source === "arrabida" ? [
        { key: "description", title: dt.description },
        { key: "whatToSee", title: dt.whatToSee || dt.whereToSee },
        { key: "curiosity", title: dt.curiosity }
    ] : [
        { key: "description", title: dt.description },
        { key: "whereToSee", title: dt.whereToSee },
        { key: "length", title: dt.length },
        { key: "weight", title: dt.weight },
        { key: "diet", title: dt.diet },
        { key: "lifespan", title: dt.lifespan },
        { key: "status", title: dt.status },
        { key: "curiosity", title: dt.curiosity }
    ];

    const getFieldValue = (key) => {
        if (key === "description" && t.description) return t.description;
        if ((key === "whereToSee" || key === "whatToSee") && (t.whereToSee || t.whatToSee)) return t.whereToSee || t.whatToSee;
        if (key === "curiosity" && t.curiosity) return t.curiosity;
        return item[key] || "";
    };

    container.innerHTML = `
        <div class="species-hero">
            <img class="species-hero-image" src="${item.image}" alt="${label}" loading="eager" onerror="this.style.display='none'">
            <div class="species-hero-content">
                <h2>${label}</h2>
                ${item.scientificName ? `<p class="species-scientific-name">${item.scientificName}</p>` : ""}
                <p class="species-subtitle">${subtitle}</p>
            </div>
        </div>

        <div class="species-info-grid">
            ${fields.map(f => `
                <div class="species-info-card">
                    <h3>${f.title}</h3>
                    <p>${getFieldValue(f.key)}</p>
                </div>
            `).join("")}
        </div>

        <a href="${getSpeciesListPage()}" class="back-link">
            ← Back
        </a>
    `;
}

/* ---------------- INIT ---------------- */

function init() {
    const lang = document.getElementById("language");

    // Read persisted language from localStorage (default to currentLanguage)
    try {
        const stored = localStorage.getItem('lng');
        const supported = ['pt','en','es','fr','de','it'];
        if (stored && supported.includes(stored)) currentLanguage = stored;
    } catch (e) {
        // ignore storage errors
    }

    if (lang) {
        lang.value = currentLanguage;
        lang.addEventListener("change", e => loadLanguage(e.target.value));
    }

    // Load translations first, then load species data so the correct
    // language-specific species JSON is fetched.
    loadLanguage(currentLanguage);
}

document.addEventListener("DOMContentLoaded", init);