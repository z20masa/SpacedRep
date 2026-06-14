import 'dotenv/config'
import { google } from 'googleapis'
import { randomUUID } from 'node:crypto'

// ─── Env validation ───────────────────────────────────────────────────────────
const SPREADSHEET_ID = process.env.SHEETS_SPREADSHEET_ID
const CREDENTIALS_PATH = process.env.SHEETS_CREDENTIALS_PATH

if (!SPREADSHEET_ID || !CREDENTIALS_PATH) {
  console.error('[sheets] 環境変数 SHEETS_SPREADSHEET_ID と SHEETS_CREDENTIALS_PATH を設定してください')
  process.exit(1)
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
})
const sheets = google.sheets({ version: 'v4', auth })

// ─── Types ────────────────────────────────────────────────────────────────────
export interface Deck { id: string; name: string; color: string; created_at: string }
export interface Card {
  id: string; deck_id: string; type: 'flashcard' | 'note'
  front: string; back: string | null
  ease_factor: number; interval: number; repetitions: number
  next_review_date: string; created_at: string; last_reviewed_at: string | null
  deck_name?: string; deck_color?: string
}
export interface NewCard { deck_id: string; type: 'flashcard' | 'note'; front: string; back?: string }
export interface DailyStats { date: string; count: number }
export interface DeckStats { id: string; name: string; color: string; total: number; due: number }

// ─── SM-2 ─────────────────────────────────────────────────────────────────────
function sm2(ef: number, interval: number, reps: number, q: number) {
  let newEf = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  newEf = Math.max(1.3, parseFloat(newEf.toFixed(4)))
  let newInt = interval, newReps = reps
  if (q < 3) { newReps = 0; newInt = 0 }
  else {
    newInt = newReps === 0 ? 1 : newReps === 1 ? 6 : Math.round(newInt * newEf)
    newReps += 1
  }
  const d = new Date()
  d.setDate(d.getDate() + (newInt === 0 ? 1 : newInt))
  return { easeFactor: newEf, interval: newInt, repetitions: newReps, nextReviewDate: d.toISOString().split('T')[0] }
}

// ─── Low-level Sheets I/O ─────────────────────────────────────────────────────

async function readSheet(tab: string): Promise<string[][]> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID!,
    range: `${tab}!A2:ZZ`,
  })
  return (res.data.values as string[][] | null | undefined) ?? []
}

async function appendRow(tab: string, row: (string | number | null)[]): Promise<void> {
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID!,
    range: `${tab}!A1`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [row] },
  })
}

// sheetRow is 1-based sheet row number (data row 0 → sheet row 2, so pass rowIndex+2)
async function updateRow(tab: string, sheetRow: number, row: (string | number | null)[]): Promise<void> {
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID!,
    range: `${tab}!A${sheetRow}`,
    valueInputOption: 'RAW',
    requestBody: { values: [row] },
  })
}

// Cache sheet metadata (sheetId per tab name) to avoid repeated spreadsheet.get calls
const sheetIdCache: Record<string, number> = {}

async function getSheetId(tab: string): Promise<number> {
  if (sheetIdCache[tab] !== undefined) return sheetIdCache[tab]
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID! })
  for (const s of meta.data.sheets ?? []) {
    const title = s.properties?.title ?? ''
    const id = s.properties?.sheetId ?? 0
    sheetIdCache[title] = id
  }
  return sheetIdCache[tab] ?? 0
}

// sheetRow is 1-based sheet row number
async function deleteSheetRow(tab: string, sheetRow: number): Promise<void> {
  const sheetId = await getSheetId(tab)
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID!,
    requestBody: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId,
            dimension: 'ROWS',
            startIndex: sheetRow - 1, // 0-based
            endIndex: sheetRow,       // exclusive
          },
        },
      }],
    },
  })
}

// ─── Row mappers ──────────────────────────────────────────────────────────────

function rowToDeck(row: string[]): Deck {
  return { id: row[0], name: row[1], color: row[2] ?? '#6366f1', created_at: row[3] }
}
function deckToRow(d: Deck): (string | null)[] {
  return [d.id, d.name, d.color, d.created_at]
}

function rowToCard(row: string[]): Card {
  return {
    id: row[0],
    deck_id: row[1],
    type: (row[2] as 'flashcard' | 'note') ?? 'flashcard',
    front: row[3],
    back: row[4] || null,
    ease_factor: parseFloat(row[5]) || 2.5,
    interval: parseInt(row[6]) || 0,
    repetitions: parseInt(row[7]) || 0,
    next_review_date: row[8],
    created_at: row[9],
    last_reviewed_at: row[10] || null,
  }
}
function cardToRow(c: Card): (string | number | null)[] {
  return [c.id, c.deck_id, c.type, c.front, c.back ?? '', c.ease_factor, c.interval, c.repetitions, c.next_review_date, c.created_at, c.last_reviewed_at ?? '']
}

// ─── Deck functions ───────────────────────────────────────────────────────────

export async function getDecks(): Promise<Deck[]> {
  const rows = await readSheet('Decks')
  return rows.filter(r => r[0]).map(rowToDeck).sort((a, b) => a.name.localeCompare(b.name))
}

export async function createDeck(name: string, color: string): Promise<Deck> {
  const deck: Deck = { id: randomUUID(), name, color, created_at: new Date().toISOString() }
  await appendRow('Decks', deckToRow(deck))
  return deck
}

export async function deleteDeck(id: string): Promise<void> {
  // Delete cards in this deck first (cascade), then their reviews
  const cardRows = await readSheet('Cards')
  const cardSheetRows: number[] = []
  const cardIds: string[] = []
  cardRows.forEach((r, i) => {
    if (r[1] === id) { cardSheetRows.push(i + 2); cardIds.push(r[0]) }
  })

  // Delete reviews for these cards
  if (cardIds.length > 0) {
    const reviewRows = await readSheet('Reviews')
    const reviewSheetRows: number[] = []
    reviewRows.forEach((r, i) => {
      if (cardIds.includes(r[1])) reviewSheetRows.push(i + 2)
    })
    for (const row of reviewSheetRows.sort((a, b) => b - a)) {
      await deleteSheetRow('Reviews', row)
    }
  }

  // Delete cards (descending to avoid index drift)
  for (const row of cardSheetRows.sort((a, b) => b - a)) {
    await deleteSheetRow('Cards', row)
  }

  // Delete deck
  const deckRows = await readSheet('Decks')
  const deckIdx = deckRows.findIndex(r => r[0] === id)
  if (deckIdx !== -1) await deleteSheetRow('Decks', deckIdx + 2)
}

// ─── Card functions ────────────────────────────────────────────────────────────

async function getDeckMap(): Promise<Map<string, { name: string; color: string }>> {
  const rows = await readSheet('Decks')
  return new Map(rows.filter(r => r[0]).map(r => [r[0], { name: r[1], color: r[2] ?? '#6366f1' }]))
}

export async function getCardsDueToday(): Promise<Card[]> {
  const today = new Date().toISOString().split('T')[0]
  const [cardRows, deckMap] = await Promise.all([readSheet('Cards'), getDeckMap()])
  return cardRows
    .filter(r => r[0] && r[8] && r[8] <= today)
    .map(r => {
      const c = rowToCard(r)
      const d = deckMap.get(c.deck_id)
      return { ...c, deck_name: d?.name, deck_color: d?.color }
    })
    .sort((a, b) => a.next_review_date.localeCompare(b.next_review_date))
}

export async function getAllCards(deckId?: string): Promise<Card[]> {
  const [cardRows, deckMap] = await Promise.all([readSheet('Cards'), getDeckMap()])
  return cardRows
    .filter(r => r[0] && (!deckId || r[1] === deckId))
    .map(r => {
      const c = rowToCard(r)
      const d = deckMap.get(c.deck_id)
      return { ...c, deck_name: d?.name, deck_color: d?.color }
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function createCard(card: NewCard): Promise<Card> {
  const today = new Date().toISOString().split('T')[0]
  const now = new Date().toISOString()
  const c: Card = {
    id: randomUUID(), deck_id: card.deck_id, type: card.type,
    front: card.front, back: card.back ?? null,
    ease_factor: 2.5, interval: 0, repetitions: 0,
    next_review_date: today, created_at: now, last_reviewed_at: null,
  }
  await appendRow('Cards', cardToRow(c))
  return c
}

export async function updateCard(id: string, updates: Partial<Pick<Card, 'front' | 'back' | 'deck_id'>>): Promise<Card> {
  const rows = await readSheet('Cards')
  const idx = rows.findIndex(r => r[0] === id)
  if (idx === -1) throw new Error(`Card not found: ${id}`)
  const card = rowToCard(rows[idx])
  const updated: Card = { ...card, ...updates }
  await updateRow('Cards', idx + 2, cardToRow(updated))
  return updated
}

export async function deleteCard(id: string): Promise<void> {
  // Delete reviews first
  const reviewRows = await readSheet('Reviews')
  const reviewSheetRows = reviewRows
    .map((r, i) => ({ r, sheetRow: i + 2 }))
    .filter(({ r }) => r[1] === id)
    .map(({ sheetRow }) => sheetRow)
  for (const row of reviewSheetRows.sort((a, b) => b - a)) {
    await deleteSheetRow('Reviews', row)
  }
  // Delete card
  const cardRows = await readSheet('Cards')
  const idx = cardRows.findIndex(r => r[0] === id)
  if (idx !== -1) await deleteSheetRow('Cards', idx + 2)
}

export async function submitReview(cardId: string, quality: number): Promise<Card> {
  const rows = await readSheet('Cards')
  const idx = rows.findIndex(r => r[0] === cardId)
  if (idx === -1) throw new Error(`Card not found: ${cardId}`)
  const card = rowToCard(rows[idx])
  const { easeFactor, interval, repetitions, nextReviewDate } = sm2(card.ease_factor, card.interval, card.repetitions, quality)
  const now = new Date().toISOString()
  const updated: Card = { ...card, ease_factor: easeFactor, interval, repetitions, next_review_date: nextReviewDate, last_reviewed_at: now }
  await Promise.all([
    updateRow('Cards', idx + 2, cardToRow(updated)),
    appendRow('Reviews', [randomUUID(), cardId, quality, now]),
  ])
  return updated
}

// ─── Config ───────────────────────────────────────────────────────────────────

export async function getConfig(key: string): Promise<string | null> {
  const rows = await readSheet('Config')
  const row = rows.find(r => r[0] === key)
  return row?.[1] ?? null
}

export async function setConfig(key: string, value: string): Promise<void> {
  const rows = await readSheet('Config')
  const idx = rows.findIndex(r => r[0] === key)
  if (idx !== -1) {
    await updateRow('Config', idx + 2, [key, value])
  } else {
    await appendRow('Config', [key, value])
  }
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export async function getStreak(): Promise<number> {
  const rows = await readSheet('Reviews')
  const days = [...new Set(rows.filter(r => r[3]).map(r => r[3].split('T')[0]))].sort().reverse()
  if (!days.length) return 0
  let streak = 0
  const cur = new Date()
  for (const day of days) {
    const d = cur.toISOString().split('T')[0]
    if (day === d) { streak++; cur.setDate(cur.getDate() - 1) }
    else if (streak === 0) {
      cur.setDate(cur.getDate() - 1)
      if (day === cur.toISOString().split('T')[0]) { streak++; cur.setDate(cur.getDate() - 1) }
      else break
    } else break
  }
  return streak
}

export async function getReviewStats(days: number): Promise<DailyStats[]> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffStr = cutoff.toISOString().split('T')[0]
  const rows = await readSheet('Reviews')
  const counts: Record<string, number> = {}
  for (const r of rows) {
    if (!r[3]) continue
    const date = r[3].split('T')[0]
    if (date >= cutoffStr) counts[date] = (counts[date] ?? 0) + 1
  }
  return Object.entries(counts)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export async function getDeckStats(): Promise<DeckStats[]> {
  const today = new Date().toISOString().split('T')[0]
  const [deckRows, cardRows] = await Promise.all([readSheet('Decks'), readSheet('Cards')])
  const decks = deckRows.filter(r => r[0]).map(rowToDeck)
  return decks.map(deck => {
    const cards = cardRows.filter(r => r[0] && r[1] === deck.id)
    return {
      id: deck.id,
      name: deck.name,
      color: deck.color,
      total: cards.length,
      due: cards.filter(r => r[8] && r[8] <= today).length,
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}
