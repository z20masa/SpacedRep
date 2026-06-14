export interface Deck {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Card {
  id: string
  deck_id: string
  type: 'flashcard' | 'note'
  front: string
  back: string | null
  ease_factor: number
  interval: number
  repetitions: number
  next_review_date: string
  created_at: string
  last_reviewed_at: string | null
  deck_name?: string
  deck_color?: string
}

export interface NewCard {
  deck_id: string
  type: 'flashcard' | 'note'
  front: string
  back?: string
}

export interface DailyStats {
  date: string
  count: number
}

export interface DeckStats {
  id: string
  name: string
  color: string
  total: number
  due: number
}
