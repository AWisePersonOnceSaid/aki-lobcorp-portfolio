export const COMMENT_MAX_CHARS = 600
export const USERNAME_MAX_CHARS = 32
export const COMMENT_COOLDOWN_MS = 30_000

const LAST_POST_AT_KEY = 'aki-lobcorp-bulletin-last-post-at'
const LAST_POST_HASH_KEY = 'aki-lobcorp-bulletin-last-post-body'

/**
 * English profanity & severe slurs matched against normalized tokens and
 * obfuscated leetspeak / spaced variants.
 */
const ENGLISH_WORD_BANS = [
  'fuck',
  'fucker',
  'fucking',
  'fucked',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'bitches',
  'bastard',
  'asshole',
  'dickhead',
  'cocksucker',
  'cunt',
  'whore',
  'slut',
  'pussy',
  'retard',
  'retarded',
  'faggot',
  'fag',
  'nigger',
  'nigga',
  'chink',
  'spic',
  'kike',
  'tranny',
  'kys',
] as const

/**
 * Severe slurs & root curses checked even when embedded inside spaced/leetspeak
 * bypass strings like "f u c k", "f.u.c.k", "s h 1 t", "b1tch", "n1gger".
 */
const BYPASS_SUBSTRING_BANS = [
  'motherfucker',
  'fuck',
  'bitch',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'asshole',
  'cocksucker',
  'bullshit',
  'whore',
  'slut',
] as const

/**
 * Common Thai swear words / profanity (checked both directly and with
 * spaces/zero-width separators stripped to prevent spaced bypasses like "เ หี้ ย").
 */
const THAI_PROFANITY_BANS = [
  'เหี้ย',
  'เชี่ย',
  'เxี้ย',
  'สัส',
  'สัด',
  'ไอ้สัส',
  'ไอ้สัด',
  'ไอ้เหี้ย',
  'อีเหี้ย',
  'อีสัส',
  'อีดอก',
  'อีร่าน',
  'อีตอแหล',
  'ควย',
  'หี',
  'แตด',
  'เย็ด',
  'เยด',
  'เงี่ยน',
  'มึง',
  'พ่อมึง',
  'แม่มึง',
  'พ่อง',
  'แม่ง',
  'ชิบหาย',
  'ฉิบหาย',
  'ระยำ',
  'จัญไร',
  'สถุน',
  'สันดาน',
  'ตอแหล',
  'กระหรี่',
  'กะหรี่',
  'ไอ้ควาย',
  'ห่ามึง',
] as const

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '|': 'i',
  '+': 't',
}

function stripInvisible(input: string): string {
  return input.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
}

function deLeet(input: string): string {
  return input.replace(/[013457@$!|+]/g, (ch) => LEET_MAP[ch] ?? ch)
}

function collapseRepeats(input: string): string {
  return input.replace(/(.)\1{2,}/g, '$1$1')
}

function collapseSingleRepeats(input: string): string {
  return input.replace(/(.)\1+/g, '$1')
}

export interface ModerationResult {
  ok: boolean
  reason?: string
}

/**
 * Checks a username or comment message against English profanity, leetspeak /
 * spaced bypasses, and Thai swear words.
 */
export function checkProfanity(rawText: string): ModerationResult {
  const cleaned = stripInvisible(rawText).trim()
  if (!cleaned) return { ok: true }

  // 1. Check Thai profanity (direct + whitespace/punctuation-stripped bypasses)
  const thaiCompact = cleaned.replace(/[\s._\-*/\\~`'"!?@#$%^&()+=[\]{}|:;<>]+/g, '')
  for (const word of THAI_PROFANITY_BANS) {
    if (cleaned.includes(word) || thaiCompact.includes(word)) {
      return {
        ok: false,
        reason:
          'Message blocked by Facility Cognition Filter: profanity or inappropriate language is not allowed on the public bulletin.',
      }
    }
  }

  // 2. Token-level English + leetspeak check
  const lowered = deLeet(cleaned.toLowerCase())
  const tokens = lowered
    .split(/[^a-z]+/)
    .map((tok) => tok.trim())
    .filter(Boolean)

  for (const tok of tokens) {
    const c2 = collapseRepeats(tok)
    const c1 = collapseSingleRepeats(tok)
    for (const ban of ENGLISH_WORD_BANS) {
      if (tok === ban || c2 === ban || c1 === collapseSingleRepeats(ban)) {
        return {
          ok: false,
          reason:
            'Message blocked by Facility Cognition Filter: profanity or slurs are not allowed on the public bulletin.',
        }
      }
    }
  }

  // 3. Spaced / dotted bypass detection (e.g. "f u c k", "f.u.c.k", "s_h_1_t", "b-i-t-c-h")
  const separatedRuns = lowered.match(/(?:^|[\s])(?:[a-z][\s._\-*]+){2,}[a-z](?=$|[\s])/g) ?? []
  for (const run of separatedRuns) {
    const squashed = collapseSingleRepeats(run.replace(/[^a-z]/g, ''))
    for (const ban of ENGLISH_WORD_BANS) {
      if (squashed.includes(collapseSingleRepeats(ban))) {
        return {
          ok: false,
          reason:
            'Message blocked by Facility Cognition Filter: obfuscated profanity detected. Please keep the bulletin respectful!',
        }
      }
    }
  }

  // 4. Severe slur / core curse check on punctuation-stripped words (e.g. "f*ck", "b!tch")
  const compactWords = lowered
    .split(/\s+/)
    .map((w) => collapseRepeats(w.replace(/[^a-z]/g, '')))
    .filter(Boolean)

  for (const w of compactWords) {
    for (const ban of BYPASS_SUBSTRING_BANS) {
      if (w.includes(ban)) {
        return {
          ok: false,
          reason:
            'Message blocked by Facility Cognition Filter: profanity or slurs are not allowed on the public bulletin.',
        }
      }
    }
  }

  return { ok: true }
}

/**
 * Returns remaining cooldown seconds (0 when ready to post).
 */
export function getRemainingCooldownSeconds(): number {
  if (typeof window === 'undefined') return 0
  try {
    const raw = window.localStorage.getItem(LAST_POST_AT_KEY)
    if (!raw) return 0
    const lastAt = Number(raw)
    if (!Number.isFinite(lastAt)) return 0
    const elapsed = Date.now() - lastAt
    if (elapsed >= COMMENT_COOLDOWN_MS) return 0
    return Math.ceil((COMMENT_COOLDOWN_MS - elapsed) / 1000)
  } catch {
    return 0
  }
}

export function isDuplicateBackToBackMessage(message: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    const prev = window.localStorage.getItem(LAST_POST_HASH_KEY)
    const normalized = message.trim().toLowerCase().replace(/\s+/g, ' ')
    return Boolean(prev && prev === normalized)
  } catch {
    return false
  }
}

export function recordBulletinPost(message: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LAST_POST_AT_KEY, String(Date.now()))
    window.localStorage.setItem(
      LAST_POST_HASH_KEY,
      message.trim().toLowerCase().replace(/\s+/g, ' '),
    )
  } catch {
    // ignore storage errors
  }
}
