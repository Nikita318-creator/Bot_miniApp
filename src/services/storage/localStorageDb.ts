import { assetUrl } from "../../utils/assetUrl";
import type { CharacterRecordLocal, MessageRecordLocal } from '@/vite-env'

const KEYS = {
  characters: 'ai_gf_characters_v1',
  messages: 'ai_gf_messages_v1',
  seeded: 'ai_gf_seeded_v1',
}

const DEFAULT_CHARACTERS: CharacterRecordLocal[] = [
  // AI Girls (1-10)
  { id: 'sakura', name: 'Sakura', avatar: assetUrl('/avatars/1.jpg'), mood: 'Missing you...' },
  { id: 'yuki', name: 'Yuki', avatar: assetUrl('/avatars/2.jpg'), mood: 'Thinking about you...' },
  { id: 'hana', name: 'Hana', avatar: assetUrl('/avatars/3.jpg'), mood: 'Wants to talk...' },
  { id: 'rin', name: 'Rin', avatar: assetUrl('/avatars/4.jpg'), mood: 'Busy reading...' },
  { id: 'asuka', name: 'Mia', avatar: assetUrl('/avatars/5.jpg'), mood: 'Gaming right now...' },
  { id: 'miku', name: 'Miku', avatar: assetUrl('/avatars/6.jpg'), mood: 'Listening to music...' },
  { id: 'rei', name: 'Rei', avatar: assetUrl('/avatars/7.jpg'), mood: 'Stargazing...' },
  { id: 'hinata', name: 'Hinata', avatar: assetUrl('/avatars/8.jpg'), mood: 'Cooking dinner...' },
  { id: 'akane', name: 'Akane', avatar: assetUrl('/avatars/9.jpg'), mood: 'On a walk...' },
  { id: 'kuro', name: 'Kuro', avatar: assetUrl('/avatars/10.jpg'), mood: 'Chilling...' },

  // Anime (11-20)
  { id: 'anime_11', name: 'Nami', avatar: assetUrl('/avatars/11.jpg'), mood: 'Navigating...' },
  { id: 'anime_12', name: 'Zero Two', avatar: assetUrl('/avatars/12.jpg'), mood: 'Darling~' },
  { id: 'anime_13', name: 'Power', avatar: assetUrl('/avatars/13.jpg'), mood: 'Meowy is hungry' },
  { id: 'anime_14', name: 'Makima', avatar: assetUrl('/avatars/14.jpg'), mood: 'Looking at you...' },
  { id: 'anime_15', name: 'Marin', avatar: assetUrl('/avatars/15.jpg'), mood: 'Making cosplay!' },
  { id: 'anime_16', name: 'Yor', avatar: assetUrl('/avatars/16.jpg'), mood: 'Cooking dinner...' },
  { id: 'anime_17', name: 'Chika', avatar: assetUrl('/avatars/17.jpg'), mood: 'Playing board games' },
  { id: 'anime_18', name: 'Megumin', avatar: assetUrl('/avatars/18.jpg'), mood: 'Charging explosion magic' },
  { id: 'anime_19', name: 'Tohru', avatar: assetUrl('/avatars/19.jpg'), mood: 'Baking for you...' },
  { id: 'anime_20', name: 'Shoko', avatar: assetUrl('/avatars/20.jpg'), mood: 'Reading a book' },

  // MILF (21-25)
  { id: 'milf_21', name: 'Victoria', avatar: assetUrl('/avatars/21.jpg'), mood: 'Sipping wine...' },
  { id: 'milf_22', name: 'Samantha', avatar: assetUrl('/avatars/22.jpg'), mood: 'In the office' },
  { id: 'milf_23', name: 'Monica', avatar: assetUrl('/avatars/23.jpg'), mood: 'Relaxing at home' },
  { id: 'milf_24', name: 'Beatrice', avatar: assetUrl('/avatars/24.jpg'), mood: 'Listening to jazz' },
  { id: 'milf_25', name: 'Diana', avatar: assetUrl('/avatars/25.jpg'), mood: 'Working on art' },

  // Ex (26)
  { id: 'ex_26', name: 'Chloe', avatar: assetUrl('/avatars/26.jpg'), mood: 'Up at 2 AM...' },
]

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.error('localStorage write error:', err)
  }
}

function ensureSeeded(): void {
  if (typeof window === 'undefined') return
  const alreadySeeded = window.localStorage.getItem(KEYS.seeded) === '1'
  const rawChars = window.localStorage.getItem(KEYS.characters)
  if (!alreadySeeded && (!rawChars || rawChars === '[]')) {
    writeJson(KEYS.characters, DEFAULT_CHARACTERS)
    window.localStorage.setItem(KEYS.seeded, '1')
  }
}

export const localDb = {
  async getCharacters(): Promise<CharacterRecordLocal[]> {
    ensureSeeded()
    return readJson<CharacterRecordLocal[]>(KEYS.characters, [])
  },

  async addCharacter(char: CharacterRecordLocal): Promise<void> {
    ensureSeeded()
    const list = await this.getCharacters()
    const idx = list.findIndex((c) => c.id === char.id)
    if (idx >= 0) list[idx] = char
    else list.unshift(char)
    writeJson(KEYS.characters, list)
  },

  async getMessages(): Promise<MessageRecordLocal[]> {
    return readJson<MessageRecordLocal[]>(KEYS.messages, [])
  },

  async saveMessage(msg: MessageRecordLocal): Promise<void> {
    const list = await this.getMessages()
    list.push(msg.lang ? msg : { ...msg })
    writeJson(KEYS.messages, list)
  },

  async getMessagesByCharacter(characterId: string): Promise<MessageRecordLocal[]> {
    const list = await this.getMessages()
    return list.filter((m) => m.characterId === characterId)
  },

  async getLastMessage(characterId: string): Promise<MessageRecordLocal | undefined> {
    const list = await this.getMessagesByCharacter(characterId)
    return list[list.length - 1]
  },

  async clearHistory(): Promise<void> {
    writeJson(KEYS.messages, [])
  },

  async clearCharacterHistory(characterId: string): Promise<void> {
    const list = await this.getMessages()
    writeJson(
      KEYS.messages,
      list.filter((m) => m.characterId !== characterId),
    )
  },
}
