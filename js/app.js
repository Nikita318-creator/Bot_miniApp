const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor?.("#1C1C1E");
  tg.setBackgroundColor?.("#1C1C1E");
}

const STRINGS = {
  ru: {
    title: "ИИ-девушки",
    subtitle: "Выбор персонажа и характера",
    sectionGirls: "Персонажи",
    sectionTraits: "Характер по умолчанию",
    selected: "Выбрана",
    choose: "Выбрать",
    localUser: "Локальный режим · fallback EN",
    tgUserPrefix: "TG",
    traits: {
      long_replies: { title: "Длинные сообщения", desc: "Развёрнутые ответы с деталями" },
      shy: { title: "Стесняшка", desc: "Мягкость и лёгкое смущение" },
      dominant: { title: "Доминантная / дерзкая", desc: "Инициатива и колкий флирт" },
      intimate: { title: "Интимные темы", desc: "Открытость к 18+ диалогам" },
    },
  },
  en: {
    title: "AI Girls",
    subtitle: "Character & personality presets",
    sectionGirls: "Characters",
    sectionTraits: "Default personality",
    selected: "Selected",
    choose: "Select",
    localUser: "Local preview · fallback EN",
    tgUserPrefix: "TG",
    traits: {
      long_replies: { title: "Long messages", desc: "Detailed, immersive replies" },
      shy: { title: "Shy & bashful", desc: "Soft hesitation and blushes" },
      dominant: { title: "Dominant / bold", desc: "Takes charge with sharp teasing" },
      intimate: { title: "Intimate topics", desc: "Open to 18+ conversations" },
    },
  },
};

const GIRLS = [
  { id: "mia", name: { ru: "Миа", en: "Mia" }, tag: { ru: "Тёплая и внимательная", en: "Warm & attentive" } },
  { id: "aria", name: { ru: "Ария", en: "Aria" }, tag: { ru: "Дерзкая и игривая", en: "Bold & playful" } },
  { id: "chloe", name: { ru: "Хлоя", en: "Chloe" }, tag: { ru: "Спокойная и глубокая", en: "Calm & thoughtful" } },
];

const DEFAULT_TRAITS = {
  long_replies: false,
  shy: false,
  dominant: false,
  intimate: true,
};

function resolveLocale() {
  const params = new URLSearchParams(window.location.search);
  const explicit = (params.get("lang") || params.get("locale") || "").trim().toLowerCase();
  if (explicit) {
    return explicit.startsWith("ru") ? "ru" : "en";
  }
  const tgCode = (tg?.initDataUnsafe?.user?.language_code || "").trim().toLowerCase();
  if (tgCode) {
    return tgCode.startsWith("ru") ? "ru" : "en";
  }
  return "en";
}

const state = {
  lang: resolveLocale(),
  selectedGirlId: "mia",
  traits: { ...DEFAULT_TRAITS },
};

function render() {
  const t = STRINGS[state.lang];
  document.documentElement.lang = state.lang;

  document.getElementById("title").textContent = t.title;
  document.getElementById("subtitle").textContent = t.subtitle;
  document.getElementById("section-girls").textContent = t.sectionGirls;
  document.getElementById("section-traits").textContent = t.sectionTraits;

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.lang === state.lang);
  });

  const tgUser = tg?.initDataUnsafe?.user;
  const pill = document.getElementById("user-pill");
  if (tgUser) {
    const handle = tgUser.username ? `@${tgUser.username}` : tgUser.first_name;
    pill.textContent = `${t.tgUserPrefix} · ${handle} (${tgUser.language_code || "en"})`;
  } else {
    const params = new URLSearchParams(window.location.search);
    const rawParam = params.get("lang") || params.get("locale");
    pill.textContent = rawParam ? `locale=${rawParam} -> ${state.lang.toUpperCase()}` : t.localUser;
  }

  const girlsList = document.getElementById("girls-list");
  girlsList.innerHTML = "";
  GIRLS.forEach((girl) => {
    const isSelected = girl.id === state.selectedGirlId;
    const row = document.createElement("div");
    row.className = "ios-row";
    row.innerHTML = `
      <div class="row-meta">
        <div class="row-title">${girl.name[state.lang]}</div>
        <div class="row-desc">${girl.tag[state.lang]}</div>
      </div>
      <button type="button" class="select-btn ${isSelected ? "is-selected" : ""}">
        ${isSelected ? t.selected : t.choose}
      </button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      state.selectedGirlId = girl.id;
      tg?.HapticFeedback?.selectionChanged?.();
      render();
    });
    girlsList.appendChild(row);
  });

  const traitsList = document.getElementById("traits-list");
  traitsList.innerHTML = "";
  Object.keys(DEFAULT_TRAITS).forEach((key) => {
    const isOn = Boolean(state.traits[key]);
    const meta = t.traits[key];
    const row = document.createElement("div");
    row.className = "ios-row";
    row.innerHTML = `
      <div class="row-meta">
        <div class="row-title">${meta.title}</div>
        <div class="row-desc">${meta.desc}</div>
      </div>
      <button type="button" class="ios-switch ${isOn ? "is-on" : ""}" aria-pressed="${isOn}"></button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      state.traits[key] = !state.traits[key];
      tg?.HapticFeedback?.impactOccurred?.("light");
      render();
    });
    traitsList.appendChild(row);
  });
}

document.querySelectorAll(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.lang = btn.dataset.lang === "ru" ? "ru" : "en";
    render();
  });
});

render();
