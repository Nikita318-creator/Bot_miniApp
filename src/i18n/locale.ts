export type Locale = 'ru' | 'en'

const STORAGE_KEY = 'ai_gf_locale_v1'

export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en'

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'ru' || saved === 'en') return saved
  } catch {}

  const tgLang = (window as any)?.Telegram?.WebApp?.initDataUnsafe?.user?.language_code
  if (typeof tgLang === 'string' && tgLang.toLowerCase().startsWith('ru')) {
    return 'ru'
  }

  const candidates: string[] = []
  if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages)
  if (navigator.language) candidates.push(navigator.language)

  const hasRu = candidates.some((lang) =>
    String(lang).toLowerCase().replace('_', '-').startsWith('ru'),
  )
  return hasRu ? 'ru' : 'en'
}

export function saveLocale(locale: Locale): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
  } catch {}
}

export const TRANSLATIONS = {
  ru: {
    tabs: {
      chats: 'Чаты',
      create: 'Создать',
      games: 'Игры',
      profile: 'Профиль',
    },
    chats: {
      title: 'Чаты',
      empty: 'Пока нет сообщений...',
      searchPlaceholder: 'Поиск...',
      tabs: {
        all: 'Все',
        girls: 'AI Девушки',
        anime: 'Аниме',
        milf: 'MILF',
        custom: 'Свои',
      },
    },
    create: {
      title: 'Создать вайфу',
      nameLabel: 'Имя',
      namePlaceholder: 'Например, Мира',
      roleLabel: 'Стиль / Роль',
      moodLabel: 'Настроение',
      promptLabel: 'Характер / Промпт',
      submit: 'Создать',
      created: 'Создано',
    },
    common: {
      back: 'Назад',
      save: 'Сохранить',
      cancel: 'Отмена',
      clear: 'Очистить',
      switchLang: 'Переключить язык',
    },
    chat: {
      online: "В сети",
      back: "Назад",
      gift: "Подарок",
      clearHistory: "Очистить историю",
      emptyTitle: "Начните диалог с",
      clearModalTitle: "Очистить историю чата?",
      clearModalBodyPrefix: "Вы уверены, что хотите очистить всю историю с",
      clearModalBodySuffix: "Это действие нельзя отменить.",
      clearConfirm: "Очистить историю",
      placeholder: "Напишите сообщение...",
      send: "Отправить",
      hint: "Enter — отправить · Shift+Enter — новая строка",
      suggestions: {
        photo: "Хочу увидеть твоё фото",
        video: "Хочу получить твоё видео",
        toText: "Можешь писать текстом?",
        toVoice: "Можешь отправлять голосовые?",
      },
    },
    sidebar: {
      yearsOld: "лет",
      location: "Локация",
      about: "О себе",
    },
    gift: {
      title: "Отправить подарок",
      sendWithPrice: "Отправить подарок (🪙 {price})",
      selectGift: "Выберите подарок",
      notEnoughTitle: "Недостаточно монет",
      notEnoughBody: "На балансе не хватает монет для отправки этого подарка.",
      ok: "ОК",
    },
    paywall: {
      title: "Пополнить монеты",
      buyFor: "Купить за {price}",
    },
    basePaywall: {
      defaultTitle: "Открыть безлимитный доступ",
      benefits: [
        "Эксклюзивные фото и видео",
        "Сообщения без лимитов",
        "Создай свою идеальную AI-девушку",
        "Глубокие разговоры по душам",
        "Голосовые сообщения",
      ],
      weekly: "Недельный план",
      perWeek: "в неделю",
      yearly: "Годовой доступ",
      bestValue: "Выгодно",
      cancelAnytime: "Отменить можно в любое время",
      processing: "Обработка...",
      continueBtn: "Продолжить",
      restore: "Восстановить покупки",
      terms: "Условия использования",
      privacy: "Политика конфиденциальности",
    },
    message: {
      unlockPhoto: "Нажмите, чтобы открыть фото",
      unlockVideo: "Нажмите, чтобы открыть видео",
      voiceGenerating: "Генерация голосового...",
      voiceMessage: "Голосовое сообщение",
      copy: "Копировать",
      delete: "Удалить",
    },
    reels: {
      scrollHint: "Листайте или тяните, чтобы сменить видео",
      unlockTitle: "Открыть безлимитную ленту",
    },
    games: {
      title: "Библиотека игр",
      items: {
        "tic-tac-toe": "Крестики-нолики",
        checkers: "Шашки",
        reversi: "Реверси",
        "2048": "2048",
        "sliding-puzzle": "Пятнашки",
        "memory-cards": "Мемори",
      },
    },
    createView: {
      subtitle: "Создай компаньона мечты, настрой характер и начинай общаться",
      emptyTitle: "Пока нет созданных AI-девушек",
      emptyBody: "Ты ещё не создал ни одной AI-девушки. Нажми кнопку ниже, чтобы собрать первую и начать чат!",
      idealRole: "Твоя идеальная AI-девушка",
      online: "В сети",
      openChat: "Открыть чат →",
      initialMessage: "Привет... Я {name}. Я так тебя ждала! ❤️",
    },
    createModal: {
      stepOf: "Шаг {current} из {total}",
      meetIdeal: "Встретить идеальную AI GF 🔥",
      continueBtn: "Продолжить →",
      defaultRole: "Своя GF",
      categoryGirls: "AI Девушки",
      description: "Твой кастомный AI-компаньон. Характер: {personality}. Телосложение: {body}.",
      roles: {
        arrogant: "Доминирующая королева",
        gentle: "Нежная и преданная",
        shy: "Скромняшка",
        playful: "Игривая",
        custom: "Свой характер",
      },
    },
    baseGame: {
      back: "Назад",
      rules: "Правила",
      resetStats: "Сбросить статистику",
      player: "Игрок",
      opponent: "AI Вайфу",
      wins: "Побед",
      score: "Счёт",
      draws: "ничьих",
      challengeQuote: "Готов к вызову? Проигравший раунд снимает один элемент одежды!",
      gotIt: "Понятно",
      reset: "Сброс",
      youLabel: "ТЫ",
      stage: "Этап",
      rulesSuffix: "Правила",
    },




  },
  en: {
    tabs: {
      chats: 'Chats',
      create: 'Create',
      games: 'Games',
      profile: 'Profile',
    },
    chats: {
      title: 'Chats',
      empty: 'No messages yet...',
      searchPlaceholder: 'Search...',
      tabs: {
        all: 'All',
        girls: 'AI Girls',
        anime: 'Anime',
        milf: 'MILF',
        custom: 'Custom',
      },
    },
    create: {
      title: 'Create Waifu',
      nameLabel: 'Name',
      namePlaceholder: 'e.g. Mira',
      roleLabel: 'Style / Role',
      moodLabel: 'Mood',
      promptLabel: 'Personality / Prompt',
      submit: 'Create',
      created: 'Created',
    },
    common: {
      back: 'Back',
      save: 'Save',
      cancel: 'Cancel',
      clear: 'Clear',
      switchLang: 'Switch language',
    },
    chat: {
      online: "Online",
      back: "Back",
      gift: "Gift",
      clearHistory: "Clear History",
      emptyTitle: "Start a conversation with",
      clearModalTitle: "Clear Chat History?",
      clearModalBodyPrefix: "Are you sure you want to clear all history with",
      clearModalBodySuffix: "This action cannot be undone.",
      clearConfirm: "Clear History",
      placeholder: "Type a message...",
      send: "Send",
      hint: "Enter to send · Shift+Enter for new line",
      suggestions: {
        photo: "I want to see your photo",
        video: "I want to get a video of you",
        toText: "Can you send text messages",
        toVoice: "Can you send voice messages",
      },
    },
    sidebar: {
      yearsOld: "y.o.",
      location: "Location",
      about: "About",
    },
    gift: {
      title: "Send a Gift",
      sendWithPrice: "Send Gift (🪙 {price})",
      selectGift: "Select a Gift",
      notEnoughTitle: "Not enough coins",
      notEnoughBody: "You don't have enough coins on your balance to send this gift.",
      ok: "OK",
    },
    paywall: {
      title: "Get More Coins",
      buyFor: "Buy for {price}",
    },
    basePaywall: {
      defaultTitle: "Unlock Unlimited Access",
      benefits: [
        "Unlock exclusive photos and videos",
        "Message without any limits",
        "Design your perfect AI girlfriend",
        "Dive into profound conversations",
        "Receive voice messages",
      ],
      weekly: "Weekly Plan",
      perWeek: "per week",
      yearly: "Yearly Access",
      bestValue: "Best Value",
      cancelAnytime: "Cancel anytime",
      processing: "Processing...",
      continueBtn: "Continue",
      restore: "Restore Purchases",
      terms: "Terms of Use",
      privacy: "Privacy Policy",
    },
    message: {
      unlockPhoto: "Click to Unlock Photo",
      unlockVideo: "Click to Unlock Video",
      voiceGenerating: "Voice message generating...",
      voiceMessage: "Voice message",
      copy: "Copy",
      delete: "Delete",
    },
    reels: {
      scrollHint: "Scroll or drag to change video",
      unlockTitle: "Unlock Unlimited Reels",
    },
    games: {
      title: "Games Library",
      items: {
        "tic-tac-toe": "Tic-Tac-Toe",
        checkers: "Checkers",
        reversi: "Reversi",
        "2048": "2048",
        "sliding-puzzle": "Sliding Puzzle",
        "memory-cards": "Memory Cards",
      },
    },
    createView: {
      subtitle: "Design your dream companion, shape her personality, and start chatting",
      emptyTitle: "No AI Girlfriends Created Yet",
      emptyBody: "You haven't created any AI girlfriends yet. Click the button below to build your first custom companion and start chatting!",
      idealRole: "Your Ideal AI Girlfriend",
      online: "Online",
      openChat: "Open Chat →",
      initialMessage: "Hey master... I'm {name}. I was waiting for you! ❤️",
    },
    createModal: {
      stepOf: "Step {current} of {total}",
      meetIdeal: "Meet Your Ideal AI GF 🔥",
      continueBtn: "Continue →",
      defaultRole: "Custom GF",
      categoryGirls: "AI Girls",
      description: "Your custom dream AI companion. Personality: {personality}. Body type: {body}.",
      roles: {
        arrogant: "Dominant Queen",
        gentle: "Sweet & Devoted",
        shy: "Shy Cutie",
        playful: "Playful Tease",
        custom: "Custom Personality",
      },
    },
    baseGame: {
      back: "Back",
      rules: "Rules",
      resetStats: "Reset stats",
      player: "Player",
      opponent: "AI Waifu",
      wins: "Wins",
      score: "Score",
      draws: "draws",
      challengeQuote: "Ready for the challenge? The loser of the round takes off one item of clothing!",
      gotIt: "Got it",
      reset: "Reset",
      youLabel: "YOU",
      stage: "Stage",
      rulesSuffix: "Rules",
    },




  },
} as const

const MOOD_RU: Record<string, string> = {
  sakura: 'Скучает по тебе...',
  yuki: 'Думает о тебе...',
  hana: 'Хочет поболтать...',
  rin: 'Занята чтением...',
  asuka: 'Сейчас играет...',
  miku: 'Слушает музыку...',
  rei: 'Смотрит на звёзды...',
  hinata: 'Готовит ужин...',
  akane: 'На прогулке...',
  kuro: 'На чилле...',
  anime_11: 'Прокладывает курс...',
  anime_12: 'Дорогой~',
  anime_13: 'Мяусик голоден',
  anime_14: 'Смотрит на тебя...',
  anime_15: 'Делает косплей!',
  anime_16: 'Готовит ужин...',
  anime_17: 'Играет в настолки',
  anime_18: 'Заряжает взрывную магию',
  anime_19: 'Печёт для тебя...',
  anime_20: 'Читает книгу',
  milf_21: 'Пьёт вино...',
  milf_22: 'В офисе',
  milf_23: 'Отдыхает дома',
  milf_24: 'Слушает джаз',
  milf_25: 'Рисует...',
  ex_26: 'Не спит в 2 ночи...',
}

export function getLocalizedMood(
  char: { id: string; mood?: string },
  locale: Locale,
): string {
  if (locale === 'ru' && MOOD_RU[char.id]) return MOOD_RU[char.id]
  return char.mood || ''
}
