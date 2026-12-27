import { assetUrl } from "../utils/assetUrl";
import { localDb } from '@/services/storage/localStorageDb'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Message } from '@/types/chat'
import { aiService } from '@/services/ai/aiService'
import { AIError } from '@/services/ai/types'
import { ttsService } from '@/services/ttsService'
import {
  GENERIC_ERROR_TEXT,
  RATE_LIMIT_ERROR_TEXT,
  getSystemPrompt,
  getSystemPromptForAnime,
  getSystemPromptForMilf,
  getSystemPromptForEx,
} from '@/constants/prompts'
import { detectInitialLocale } from '@/i18n/locale'

export type CharacterCategory = 'gf' | 'anime' | 'milf' | 'ex'

const FALLBACK_MOCK_TEXT = "oh my sweet boy, I don't even know what to answer to that"

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function cleanResponse(text: string): string {
  return text.replace(/\[video\]/g, '').replace(/\[photo\]/g, '').trim()
}

function getPromptForCharacter(category: CharacterCategory): string {
  switch (category) {
    case 'anime':
      return getSystemPromptForAnime(detectInitialLocale() === 'ru' ? 'ru-RU' : 'en-US')
    case 'milf':
      return getSystemPromptForMilf(detectInitialLocale() === 'ru' ? 'ru-RU' : 'en-US')
    case 'ex':
      return getSystemPromptForEx(detectInitialLocale() === 'ru' ? 'ru-RU' : 'en-US')
    case 'gf':
    default:
      return getSystemPrompt(detectInitialLocale() === 'ru' ? 'ru-RU' : 'en-US')
  }
}

export function getAvatarNumber(avatarPath?: string): number {
  if (!avatarPath) return 0
  const fileName = avatarPath.split('/').pop() || ''
  const num = parseInt(fileName, 10)
  return isNaN(num) ? 0 : num
}

export function getCharacterCategory(avatarPath?: string): CharacterCategory {
  const num = getAvatarNumber(avatarPath)
  if (num >= 11 && num <= 20) return 'anime'
  if (num >= 21 && num <= 25) return 'milf'
  if (num === 26) return 'ex'
  return 'gf'
}

function getRandomGiftResponsePhoto(avatarPath?: string): string {
  const category = getCharacterCategory(avatarPath)

  if (category === 'anime') {
    const randomNum = Math.floor(Math.random() * 262) + 1
    return `https://raw.githubusercontent.com/uvarovn771-blip/anime_additional_pics/main/untitled/test${randomNum}.jpg`
  } else {
    const randomNum = Math.floor(Math.random() * 236) + 1
    return `https://raw.githubusercontent.com/uvarovn771-blip/GF_photos/main/test${randomNum}.jpg`
  }
}

function getRandomPhotoForCharacter(avatarPath?: string): string {
  const category = getCharacterCategory(avatarPath)
  const avatarNum = getAvatarNumber(avatarPath)

  switch (category) {
    case 'anime': {
      const randomPhotoNum = Math.floor(Math.random() * 20) + 1
      return assetUrl(`/photos/${avatarNum}_${randomPhotoNum}.jpg`)
    }
    case 'milf': {
      const randomPhotoNum = Math.floor(Math.random() * 15) + 1
      return assetUrl(`/photos/${avatarNum}_${randomPhotoNum}.jpg`)
    }
    case 'ex': {
      const randomNum = Math.floor(Math.random() * 32) + 1
      return assetUrl(`/photos/ex${randomNum}.jpg`)
    }
    case 'gf':
    default: {
      const blondeAvatars = [1, 2, 4, 7, 10]
      const brunetteAvatars = [3, 5, 6, 8, 9]

      if (blondeAvatars.includes(avatarNum)) {
        const randomNum = Math.floor(Math.random() * 124) + 1
        return assetUrl(`/photos/pic${randomNum}.jpg`)
      } else if (brunetteAvatars.includes(avatarNum)) {
        const randomNum = Math.floor(Math.random() * 115) + 1
        return assetUrl(`/photos/photo${randomNum}.jpg`)
      } else {
        const match = avatarPath?.match(/myGF(\d+)/i)

        if (match) {
          const num = parseInt(match[1], 10)

          if (num >= 1 && num <= 8) {
            const groupNum = Math.ceil(num / 2)
            const randomPhotoNum = Math.floor(Math.random() * 15) + 1
            return assetUrl(`/photos/MyGF_${groupNum}_${randomPhotoNum}.jpg`)
          }
        }

        const randomNum = Math.floor(Math.random() * 124) + 1
        return assetUrl(`/photos/pic${randomNum}.jpg`)
      }
    }
  }
}

const GITHUB_VIDEO_POOLS = {
  blond: Array.from(
    { length: 94 },
    (_, i) =>
      `https://raw.githubusercontent.com/npanezai9-ux/vidiosAIGF/main/blondvid/blondVid${i + 1}.mp4`
  ),
  brunet: Array.from(
    { length: 99 },
    (_, i) =>
      `https://raw.githubusercontent.com/npanezai9-ux/vidiosAIGF/main/brunetvid/brunetVid${i + 1}.mp4`
  ),
  anime: Array.from(
    { length: 10 },
    (_, i) =>
      `https://raw.githubusercontent.com/uvarovn771-blip/anime_rol/main/rolVid${i + 11}.mp4`
  ),
}

function pickRandomUrl(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)]
}

async function resolveWorkingVideoUrl(candidates: string[]): Promise<string | undefined> {
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: "HEAD" })
      if (!res.ok) continue
      const len = Number(res.headers.get("content-length") || "0")
      const type = (res.headers.get("content-type") || "").toLowerCase()
      if (type.includes("text/plain") || (len > 0 && len < 1024)) continue
      return url
    } catch {
      // ignore CORS/network on HEAD and fallback
    }
  }
  return candidates[0]
}

async function getVideoForCharacter(avatarPath?: string): Promise<string | undefined> {
  const category = getCharacterCategory(avatarPath)
  const avatarNum = getAvatarNumber(avatarPath)

  let primaryPool = GITHUB_VIDEO_POOLS.blond
  if (category === "anime") {
    primaryPool = GITHUB_VIDEO_POOLS.anime
  } else if ([3, 5, 6, 8, 9].includes(avatarNum)) {
    primaryPool = GITHUB_VIDEO_POOLS.brunet
  } else if ([1, 2, 4, 7, 10].includes(avatarNum)) {
    primaryPool = GITHUB_VIDEO_POOLS.blond
  } else {
    primaryPool = [
      ...GITHUB_VIDEO_POOLS.blond,
      ...GITHUB_VIDEO_POOLS.brunet,
      ...GITHUB_VIDEO_POOLS.anime,
    ]
  }

  const attempts = [
    pickRandomUrl(primaryPool),
    pickRandomUrl(primaryPool),
    pickRandomUrl(GITHUB_VIDEO_POOLS.blond),
    pickRandomUrl(GITHUB_VIDEO_POOLS.brunet),
  ]

  return resolveWorkingVideoUrl(attempts)
}

function formatChatHistory(messages: Message[]): string {
  if (!messages || messages.length === 0) return ''
  const recentMessages = messages.slice(-8)
  const formatted = recentMessages
    .map((msg) => {
      const prefix = msg.role === 'assistant' ? '[girlfriend:]' : '[user:]'
      return `${prefix} ${msg.content || (msg.imageUrl ? '[Sent a photo/gift]' : '')}`
    })
    .join('\n')

  return `\n\nI am attaching our chat history for context:\n${formatted}`
}

interface RetryContext {
  systemPrompt: string
  previousMessages: string
  userText: string
}

function buildFullMessage(ctx: RetryContext, attempt: number): string {
  const { systemPrompt, previousMessages, userText } = ctx

  switch (attempt) {
    case 0:
    case 1:
      return `${systemPrompt}${previousMessages}\n${userText}`
    case 2:
    case 3:
    default:
      return `${systemPrompt}\n${userText}`
  }
}

const MAX_RETRIES = 7

export function useChat(activeCharacterId: string | null, characterAvatar?: string) {
  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const [isAudioMode, setIsAudioMode] = useState(false)

  const messagesRef = useRef<Message[]>([])
  messagesRef.current = messages

  const persistMessage = async (msg: Message, charId: string) => {
    try {
      const rawTimestamp =
        msg.timestamp instanceof Date
          ? msg.timestamp.getTime()
          : Number(msg.timestamp) || Date.now()

      await localDb.saveMessage({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: rawTimestamp,
        characterId: charId,
        imageUrl: msg.imageUrl,
        videoUrl: msg.videoUrl,
        isAudio: msg.isAudio ? 1 : 0,
        audioUrl: msg.audioUrl,
      })
    } catch (err) {
      console.error('Failed to persist message to local storage:', err)
    }
  }

  useEffect(() => {
    async function loadHistory() {
      setIsAudioMode(false)

      if (!activeCharacterId) {
        setMessages([])
        return
      }

      try {
        const dbRecords = await localDb.getMessagesByCharacter(activeCharacterId)
        if (Array.isArray(dbRecords)) {
          const loaded: Message[] = dbRecords.map((rec) => ({
            id: String(rec.id),
            role: rec.role as 'user' | 'assistant',
            content: String(rec.content),
            timestamp: new Date(Number(rec.timestamp)),
            characterId: activeCharacterId,
            imageUrl: rec.imageUrl,
            videoUrl: rec.videoUrl,
            isAudio: Boolean(rec.isAudio),
            audioUrl: rec.audioUrl,
          }))
          setMessages(loaded)
        }
      } catch (err) {
        console.error('Failed to load history for character:', err)
      } finally {
        setIsReady(true)
      }
    }

    loadHistory()
  }, [activeCharacterId])

  const sendMessage = useCallback(
    async (text: string) => {
      if (!activeCharacterId) return

      const currentLayout =
        typeof navigator !== 'undefined' && navigator.language
          ? navigator.language
          : 'en-US'

      const lowerText = text.trim().toLowerCase()
      let newAudioMode = isAudioMode

      if (lowerText === 'can you send voice messages'.toLowerCase()) {
        newAudioMode = true
        setIsAudioMode(true)
      } else if (lowerText === 'can you send text messages'.toLowerCase()) {
        newAudioMode = false
        setIsAudioMode(false)
      }

      const shouldBeAudio =
        newAudioMode || lowerText === 'can you send voice messages'.toLowerCase()

      const category = getCharacterCategory(characterAvatar)
      const dynamicPrompt = getPromptForCharacter(category)

      const currentMessages = messagesRef.current
      const formattedHistory = formatChatHistory(currentMessages)

      const userMessage: Message = {
        id: generateId(),
        role: 'user',
        content: text,
        timestamp: new Date(),
        characterId: activeCharacterId,
      }

      setMessages((prev) => [...prev, userMessage])
      await persistMessage(userMessage, activeCharacterId)

      setIsTyping(true)

      // Прямой запрос фото
      if (lowerText === 'i want to see your photo'.toLowerCase()) {
        await new Promise((r) => setTimeout(r, 1500))

        const imageUrl = getRandomPhotoForCharacter(characterAvatar)
        const aiMessage: Message = {
          id: generateId(),
          role: 'assistant',
          content: '',
          timestamp: new Date(),
          characterId: activeCharacterId,
          imageUrl: imageUrl,
        }

        setMessages((prev) => [...prev, aiMessage])
        await persistMessage(aiMessage, activeCharacterId)
        setIsTyping(false)
        return
      }

      // Прямой запрос видео
      if (lowerText === 'i want to get a video of you'.toLowerCase()) {
        await new Promise((r) => setTimeout(r, 2000))

        const videoUrl = await getVideoForCharacter(characterAvatar)

        const aiMessage: Message = {
          id: generateId(),
          role: 'assistant',
          content: '',
          timestamp: new Date(),
          characterId: activeCharacterId,
          videoUrl: videoUrl,
        }

        setMessages((prev) => [...prev, aiMessage])
        await persistMessage(aiMessage, activeCharacterId)
        setIsTyping(false)
        return
      }

      const ctx: RetryContext = {
        systemPrompt: dynamicPrompt,
        previousMessages: formattedHistory,
        userText: text,
      }

      let lastError: unknown

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 1000))
        }

        try {
          const fullMessage = buildFullMessage(ctx, attempt)
          const result = await aiService.fetchAIResponse(fullMessage, '')
          let rawContent = cleanResponse(result.response)

          let imageUrl: string | undefined = undefined
          let videoUrl: string | undefined = undefined

          if (rawContent.toLowerCase().includes('[photo]')) {
            imageUrl = getRandomPhotoForCharacter(characterAvatar)
            rawContent = rawContent.replace(/\[photo\]/gi, '').trim()
          }

          if (rawContent.toLowerCase().includes('[video]')) {
            videoUrl = await getVideoForCharacter(characterAvatar)
            rawContent = rawContent.replace(/\[video\]/gi, '').trim()
          }

          const finalContent = rawContent.length > 0 ? rawContent : FALLBACK_MOCK_TEXT

          const aiMessageId = generateId()

          const aiMessage: Message = {
            id: aiMessageId,
            role: 'assistant',
            content: finalContent,
            timestamp: new Date(),
            characterId: activeCharacterId,
            imageUrl: imageUrl,
            videoUrl: videoUrl,
            isAudio: shouldBeAudio,
            isAudioLoading: shouldBeAudio,
          }

          setMessages((prev) => [...prev, aiMessage])
          setIsTyping(false)

          if (shouldBeAudio) {
            try {
              const audioUrl = await ttsService.synthesizeSpeech(
                finalContent,
                currentLayout
              )
              const updatedMsg = {
                ...aiMessage,
                audioUrl,
                isAudioLoading: false,
              }
              setMessages((prev) =>
                prev.map((m) => (m.id === aiMessageId ? updatedMsg : m))
              )
              await persistMessage(updatedMsg, activeCharacterId)
              if (audioUrl) {
                ttsService.togglePlay(aiMessageId, audioUrl)
              }
            } catch (ttsErr) {
              console.error('Failed to synthesize speech:', ttsErr)
              const fallbackMsg = { ...aiMessage, isAudioLoading: false }
              setMessages((prev) =>
                prev.map((m) => (m.id === aiMessageId ? fallbackMsg : m))
              )
              await persistMessage(fallbackMsg, activeCharacterId)
            }
          } else {
            await persistMessage(aiMessage, activeCharacterId)
          }

          return
        } catch (error) {
          lastError = error
        }
      }

      const errorText =
        lastError instanceof AIError && lastError.code === 'rateLimitExceeded'
          ? RATE_LIMIT_ERROR_TEXT
          : GENERIC_ERROR_TEXT

      const errorMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: errorText,
        timestamp: new Date(),
        characterId: activeCharacterId,
      }

      setMessages((prev) => [...prev, errorMessage])
      await persistMessage(errorMessage, activeCharacterId)
      setIsTyping(false)
    },
    [activeCharacterId, characterAvatar, isAudioMode]
  )

  const sendImageMessage = useCallback(
    async (imageUrl: string) => {
      if (!activeCharacterId) return

      const userMessage: Message = {
        id: generateId(),
        role: 'user',
        content: '',
        imageUrl: imageUrl,
        timestamp: new Date(),
        characterId: activeCharacterId,
      }

      setMessages((prev) => [...prev, userMessage])
      await persistMessage(userMessage, activeCharacterId)

      setIsTyping(true)
      await new Promise((r) => setTimeout(r, 1500))

      const responsePhotoUrl = getRandomGiftResponsePhoto(characterAvatar)

      const aiMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        characterId: activeCharacterId,
        imageUrl: responsePhotoUrl,
      }

      setMessages((prev) => [...prev, aiMessage])
      await persistMessage(aiMessage, activeCharacterId)
      setIsTyping(false)
    },
    [activeCharacterId, characterAvatar]
  )

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!activeCharacterId) return

      setMessages((prev) => prev.filter((m) => m.id !== messageId))
    },
    [activeCharacterId]
  )

  // ОЧИСТКА ИСТОРИИ ЧАТА ИЗ ЛОКАЛЬНОГО ХРАНИЛИЩА
  const clearHistory = useCallback(async () => {
    if (!activeCharacterId) return

    setMessages([])

    try {
      await localDb.clearCharacterHistory(activeCharacterId)
    } catch (err) {
      console.error('Failed to clear messages from local storage:', err)
    }
  }, [activeCharacterId])

  return {
    messages,
    isTyping,
    isReady,
    isAudioMode,
    sendMessage,
    sendImageMessage,
    deleteMessage,
    clearHistory,
  }
}
