import type { Deck, Card, NewCard, DailyStats, DeckStats } from '../types'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`)
  return res.json() as Promise<T>
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`)
  return res.json() as Promise<T>
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`)
  return res.json() as Promise<T>
}

async function del(path: string): Promise<void> {
  const res = await fetch(path, { method: 'DELETE' })
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`)
}

export const api = {
  getDecks: () => get<Deck[]>('/api/decks'),
  createDeck: (name: string, color: string) => post<Deck>('/api/decks', { name, color }),
  deleteDeck: (id: string) => del(`/api/decks/${id}`),

  getCardsDueToday: () => get<Card[]>('/api/cards/due'),
  getAllCards: (deckId?: string) => get<Card[]>(deckId ? `/api/cards?deckId=${deckId}` : '/api/cards'),
  createCard: (card: NewCard) => post<Card>('/api/cards', card),
  updateCard: (id: string, updates: Partial<Pick<Card, 'front' | 'back' | 'deck_id'>>) =>
    put<Card>(`/api/cards/${id}`, updates),
  deleteCard: (id: string) => del(`/api/cards/${id}`),
  submitReview: (cardId: string, quality: number) =>
    post<Card>(`/api/cards/${cardId}/review`, { quality }),

  testSheetsConnection: () => get<{ ok: boolean; message?: string }>('/api/sheets/test'),

  getConfig: (key: string) => get<string | null>(`/api/config/${key}`),
  setConfig: (key: string, value: string) => post<void>('/api/config', { key, value }),

  getStreak: () => get<number>('/api/stats/streak'),
  getReviewStats: (days: number) => get<DailyStats[]>(`/api/stats/reviews?days=${days}`),
  getDeckStats: () => get<DeckStats[]>('/api/stats/decks'),

  sendTestNotification: () => post<{ success: boolean; message: string }>('/api/notify/test'),
  setupLaunchAgent: (hour: number, minute: number) =>
    post<{ success: boolean; message?: string }>('/api/launcher/setup', { hour, minute })
}
