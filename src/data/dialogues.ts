import type { CommissionStatus } from './portfolioData'

export type AngelaExpression = 'smile' | 'neutral' | 'open_eyes' | 'talking' | 'serious'

export interface DialogueLine {
  id: string
  speaker: string
  expression: AngelaExpression
  text: string
}

export const ANGELA_SPRITES: Record<AngelaExpression, string> = {
  smile: '/assets/lobcorp/angela/angela_smile.png',
  neutral: '/assets/lobcorp/angela/angela_neutral.png',
  open_eyes: '/assets/lobcorp/angela/angela_open_eyes.png',
  talking: '/assets/lobcorp/angela/angela_talking.png',
  serious: '/assets/lobcorp/angela/angela_serious.png',
} as const

export const ANGELA_MONITOR_BG = '/assets/lobcorp/angela/angela_bg.jpg'

/**
 * Angela's Welcome Briefing lines, dynamically inserting the live Commission Status
 * ('OPEN' | 'WAITLIST' | 'CLOSED'). Uses live rows from Supabase `dialogues` when
 * configured, falling back automatically to the default `portfolio_info.txt` lines.
 */
export function getWelcomeBriefingLines(
  status: CommissionStatus,
  customLines?: string[],
): DialogueLine[] {
  if (customLines && customLines.length > 0) {
    const expressions: AngelaExpression[] = ['smile', status === 'OPEN' ? 'neutral' : 'open_eyes', 'open_eyes']
    return customLines.map((raw, idx) => ({
      id: `welcome-${idx + 1}`,
      speaker: 'ANGELA',
      expression: expressions[idx % expressions.length],
      text: raw
        .replace(/\{\{STATUS\}\}/g, status)
        .replace(
          /Commission Containment Status is currently (OPEN|WAITLIST|CLOSED)/i,
          `Commission Containment Status is currently ${status}`,
        ),
    }))
  }

  const statusLine =
    status === 'OPEN'
      ? "Commission Containment Status is currently OPEN. Please review the Information Team's Terms of Service before initiating any Work orders."
      : status === 'WAITLIST'
        ? "Commission Containment Status is currently WAITLIST. Please review the Information Team's Terms of Service—you may still reserve a queue slot with Agent Aki."
        : "Commission Containment Status is currently CLOSED. You are welcome to browse the Security Team's archive and Information Team's pricing while containment resets."

  return [
    {
      id: 'welcome-1',
      speaker: 'ANGELA',
      expression: 'smile',
      text: "Welcome, Manager. You have arrived at Aki Sato's Portfolio Facility.",
    },
    {
      id: 'welcome-2',
      speaker: 'ANGELA',
      expression: status === 'OPEN' ? 'neutral' : 'open_eyes',
      text: statusLine,
    },
    {
      id: 'welcome-3',
      speaker: 'ANGELA',
      expression: 'open_eyes',
      text: 'If you wish to proceed, contact Agent Aki via Discord (afraid_tostart). Also, please ignore Agent Laverne if she offers you... "blessed sap."',
    },
  ]
}

/**
 * Optional facility commentary lines played when the visitor clicks
 * the "ANGELA BRIEFING" button in the top HUD bar.
 */
export function getAngelaBriefingLines(status: CommissionStatus): DialogueLine[] {
  return [
    {
      id: 'briefing-payment',
      speaker: 'ANGELA',
      expression: 'smile',
      text: "A quick protocol reminder, Manager: Aki accepts Robux (Gamepass with Roblox's 30% tax covered) or Discord Nitro—sent only after your rough sketch is approved.",
    },
    {
      id: 'briefing-credit',
      speaker: 'ANGELA',
      expression: 'neutral',
      text: 'All completed artworks are for personal use with credit to "Sxtx_Sat0". Using facility artworks for AI training or NFTs is strictly prohibited.',
    },
    {
      id: 'briefing-laverne',
      speaker: 'ANGELA',
      expression: 'serious',
      text: `Commission status is currently ${status}. Should Agent Laverne attempt to smuggle Parasite Tree sap behind the Information Team terminal, please disregard her and DM afraid_tostart on Discord instead.`,
    },
  ]
}
