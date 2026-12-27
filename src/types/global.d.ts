declare global {
  interface MessageRecord {
    id: string
    role: 'user' | 'assistant'
    content: string
    timestamp: number
    characterId?: string
  }

  interface CharacterRecord {
    id: string
    name: string
    avatar: string
    mood?: string
  }
}

export {}
