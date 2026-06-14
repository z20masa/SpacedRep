import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'

export interface Deck { id: number; name: string; color: string; created_at: string }
export interface Card {
  id: number; deck_id: number; type: 'flashcard' | 'note'
  front: string; back: string | null
  ease_factor: number; interval: number; repetitions: number
  next_review_date: string; created_at: string; last_reviewed_at: string | null
  deck_name?: string; deck_color?: string
}
export interface NewCard { deck_id: number; type: 'flashcard' | 'note'; front: string; back?: string }
export interface DailyStats { date: string; count: number }
export interface DeckStats { id: number; name: string; color: string; total: number; due: number }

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

const dbDir = join(homedir(), '.spaced-rep')
mkdirSync(dbDir, { recursive: true })
const dbPath = join(dbDir, 'data.db')
writeFileSync(join(homedir(), '.spaced-rep-db-path'), dbPath, 'utf-8')

export const db = new DatabaseSync(dbPath)
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS decks (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, color TEXT DEFAULT '#6366f1', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cards (id INTEGER PRIMARY KEY AUTOINCREMENT, deck_id INTEGER REFERENCES decks(id) ON DELETE CASCADE, type TEXT CHECK(type IN ('flashcard','note')) NOT NULL, front TEXT NOT NULL, back TEXT, ease_factor REAL DEFAULT 2.5, interval INTEGER DEFAULT 0, repetitions INTEGER DEFAULT 0, next_review_date TEXT NOT NULL, created_at TEXT NOT NULL, last_reviewed_at TEXT);
  CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, card_id INTEGER REFERENCES cards(id) ON DELETE CASCADE, quality INTEGER NOT NULL, reviewed_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`)

export function getDecks(): Deck[] {
  return db.prepare('SELECT * FROM decks ORDER BY name').all() as unknown as Deck[]
}
export function createDeck(name: string, color: string): Deck {
  const r = db.prepare('INSERT INTO decks (name,color,created_at) VALUES (?,?,?)').run(name, color, new Date().toISOString())
  return db.prepare('SELECT * FROM decks WHERE id=?').get(r.lastInsertRowid) as unknown as Deck
}
export function deleteDeck(id: number): void { db.prepare('DELETE FROM decks WHERE id=?').run(id) }

export function getCardsDueToday(): Card[] {
  return db.prepare(`SELECT c.*,d.name as deck_name,d.color as deck_color FROM cards c LEFT JOIN decks d ON c.deck_id=d.id WHERE c.next_review_date<=date('now') ORDER BY c.next_review_date`).all() as unknown as Card[]
}
export function getAllCards(deckId?: number): Card[] {
  if (deckId !== undefined)
    return db.prepare(`SELECT c.*,d.name as deck_name,d.color as deck_color FROM cards c LEFT JOIN decks d ON c.deck_id=d.id WHERE c.deck_id=? ORDER BY c.created_at DESC`).all(deckId) as unknown as Card[]
  return db.prepare(`SELECT c.*,d.name as deck_name,d.color as deck_color FROM cards c LEFT JOIN decks d ON c.deck_id=d.id ORDER BY c.created_at DESC`).all() as unknown as Card[]
}
export function createCard(card: NewCard): Card {
  const today = new Date().toISOString().split('T')[0]
  const r = db.prepare(`INSERT INTO cards (deck_id,type,front,back,next_review_date,created_at) VALUES (?,?,?,?,?,?)`).run(card.deck_id, card.type, card.front, card.back ?? null, today, new Date().toISOString())
  return db.prepare('SELECT * FROM cards WHERE id=?').get(r.lastInsertRowid) as unknown as Card
}
export function updateCard(id: number, updates: Partial<Pick<Card, 'front' | 'back' | 'deck_id'>>): Card {
  const fields = Object.keys(updates).map(k => `${k}=?`).join(', ')
  db.prepare(`UPDATE cards SET ${fields} WHERE id=?`).run(...(Object.values(updates) as any[]), id)
  return db.prepare('SELECT * FROM cards WHERE id=?').get(id) as unknown as Card
}
export function deleteCard(id: number): void { db.prepare('DELETE FROM cards WHERE id=?').run(id) }
export function submitReview(cardId: number, quality: number): Card {
  const card = db.prepare('SELECT * FROM cards WHERE id=?').get(cardId) as unknown as Card
  const { easeFactor, interval, repetitions, nextReviewDate } = sm2(card.ease_factor, card.interval, card.repetitions, quality)
  db.prepare(`UPDATE cards SET ease_factor=?,interval=?,repetitions=?,next_review_date=?,last_reviewed_at=? WHERE id=?`).run(easeFactor, interval, repetitions, nextReviewDate, new Date().toISOString(), cardId)
  db.prepare('INSERT INTO reviews (card_id,quality,reviewed_at) VALUES (?,?,?)').run(cardId, quality, new Date().toISOString())
  return db.prepare('SELECT * FROM cards WHERE id=?').get(cardId) as unknown as Card
}
export function getConfig(key: string): string | null {
  const row = db.prepare('SELECT value FROM config WHERE key=?').get(key) as unknown as { value: string } | undefined
  return row?.value ?? null
}
export function setConfig(key: string, value: string): void {
  db.prepare('INSERT OR REPLACE INTO config (key,value) VALUES (?,?)').run(key, value)
}
export function getStreak(): number {
  const rows = db.prepare(`SELECT DISTINCT date(reviewed_at) as day FROM reviews ORDER BY day DESC`).all() as unknown as { day: string }[]
  if (!rows.length) return 0
  let streak = 0
  const cur = new Date()
  for (const row of rows) {
    const d = cur.toISOString().split('T')[0]
    if (row.day === d) { streak++; cur.setDate(cur.getDate() - 1) }
    else if (streak === 0) {
      cur.setDate(cur.getDate() - 1)
      if (row.day === cur.toISOString().split('T')[0]) { streak++; cur.setDate(cur.getDate() - 1) }
      else break
    } else break
  }
  return streak
}
export function getReviewStats(days: number): DailyStats[] {
  return db.prepare(`SELECT date(reviewed_at) as date, COUNT(*) as count FROM reviews WHERE reviewed_at>=date('now',?) GROUP BY date(reviewed_at) ORDER BY date`).all(`-${days} days`) as unknown as DailyStats[]
}
export function getDeckStats(): DeckStats[] {
  return db.prepare(`SELECT d.id,d.name,d.color,COUNT(c.id) as total,SUM(CASE WHEN c.next_review_date<=date('now') THEN 1 ELSE 0 END) as due FROM decks d LEFT JOIN cards c ON c.deck_id=d.id GROUP BY d.id ORDER BY d.name`).all() as unknown as DeckStats[]
}
