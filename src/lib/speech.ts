/* Web Speech API helpers: announcements (TTS) + voice commands (STT) */

export function speechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speak(text: string): void {
  if (!speechSynthesisSupported()) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-IN'
    u.rate = 0.95
    u.pitch = 1
    window.speechSynthesis.speak(u)
  } catch {
    /* ignore */
  }
}

interface RecognitionAlt {
  transcript: string
}
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<RecognitionAlt>>
}
interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition

function ctor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export function recognitionSupported(): boolean {
  return !!ctor()
}

export function startListening(handlers: {
  onResult: (text: string) => void
  onError: (message: string) => void
  onEnd: () => void
}): () => void {
  const Ctor = ctor()
  if (!Ctor) {
    handlers.onError('Voice recognition is not supported in this browser.')
    handlers.onEnd()
    return () => undefined
  }
  const rec = new Ctor()
  rec.lang = 'en-IN'
  rec.interimResults = false
  rec.maxAlternatives = 3
  rec.onresult = (e) => {
    const text = e.results[0]?.[0]?.transcript ?? ''
    handlers.onResult(text)
  }
  rec.onerror = (e) => {
    const map: Record<string, string> = {
      'not-allowed': 'Microphone permission was denied.',
      'no-speech': "I didn't hear anything. Please try again.",
      'audio-capture': 'No microphone found.',
      network: 'Voice service is unreachable.',
    }
    handlers.onError(map[e.error] ?? 'Voice input failed. Please try again.')
  }
  rec.onend = () => handlers.onEnd()
  try {
    rec.start()
  } catch {
    handlers.onError('Voice input could not start.')
    handlers.onEnd()
  }
  return () => {
    try {
      rec.stop()
    } catch {
      /* ignore */
    }
  }
}

export type VoiceCommand =
  | { kind: 'floor'; floor: number }
  | { kind: 'open' }
  | { kind: 'close' }
  | { kind: 'emergency' }
  | { kind: 'unknown' }

const WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5,
  six: 6, seven: 7, eight: 8, ate: 8, nine: 9, first: 1, second: 2, third: 3,
  fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
}

export function parseVoiceCommand(raw: string): VoiceCommand {
  const t = raw.toLowerCase().trim()
  if (/emergency|help|alarm|stuck/.test(t)) return { kind: 'emergency' }
  if (/open.*door|door.*open/.test(t)) return { kind: 'open' }
  if (/close.*door|door.*close/.test(t)) return { kind: 'close' }
  if (/basement|parking|\bb\s?1\b|garage/.test(t)) return { kind: 'floor', floor: -1 }
  if (/ground|lobby|\bg\b|entrance/.test(t)) return { kind: 'floor', floor: 0 }
  const digit = t.match(/\b(\d)\b/)
  if (digit) return { kind: 'floor', floor: Number(digit[1]) }
  for (const word of t.split(/\s+/)) {
    if (word in WORDS) return { kind: 'floor', floor: WORDS[word] }
  }
  return { kind: 'unknown' }
}
