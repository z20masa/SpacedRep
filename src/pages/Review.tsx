import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import FlashCard from '../components/FlashCard'
import RatingButtons from '../components/RatingButtons'
import type { Card } from '../types'

export default function Review() {
  const navigate = useNavigate()
  const [cards, setCards] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reviewed, setReviewed] = useState(0)

  useEffect(() => {
    api.getCardsDueToday().then(c => {
      setCards(c)
      setLoading(false)
      if (c.length === 0) setDone(true)
    })
  }, [])

  const card = cards[index]

  async function handleRate(quality: number) {
    if (!card) return
    await api.submitReview(card.id, quality)
    setReviewed(r => r + 1)
    const next = index + 1
    if (next >= cards.length) {
      setDone(true)
    } else {
      setIndex(next)
      setFlipped(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div style={{ color: 'var(--nm-muted)' }}>読み込み中...</div>
      </div>
    )
  }

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6 p-8">
        <div className="text-6xl">🎉</div>
        <h2 className="text-3xl font-bold" style={{ color: 'var(--nm-text)' }}>セッション完了！</h2>
        <p style={{ color: 'var(--nm-muted)' }}>{reviewed}枚を復習しました</p>
        <div className="flex gap-4 mt-4">
          <button
            onClick={() => navigate('/')}
            className="nm-btn-accent font-medium px-6 py-3 rounded-xl"
          >
            ホームへ
          </button>
          {reviewed > 0 && (
            <button
              onClick={() => {
                setDone(false)
                setIndex(0)
                setReviewed(0)
                setFlipped(false)
                api.getCardsDueToday().then(setCards)
              }}
              className="nm-btn font-medium px-6 py-3 rounded-xl"
            >
              続ける
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!card) return null

  return (
    <div className="flex flex-col items-center justify-center h-full p-8 gap-6 max-w-2xl mx-auto w-full">
      {/* Progress */}
      <div className="w-full flex items-center gap-3">
        <div className="flex-1 rounded-full h-2.5 nm-inset-sm">
          <div
            className="h-2.5 rounded-full transition-all"
            style={{
              width: `${(index / cards.length) * 100}%`,
              background: 'linear-gradient(90deg, #7c7ff3, #6366f1)'
            }}
          />
        </div>
        <span className="text-sm shrink-0" style={{ color: 'var(--nm-muted)' }}>
          {index + 1} / {cards.length}
        </span>
      </div>

      {/* Deck label */}
      {card.deck_name && (
        <div className="flex items-center gap-2 self-start">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: card.deck_color ?? '#6366f1' }} />
          <span className="text-sm" style={{ color: 'var(--nm-muted)' }}>{card.deck_name}</span>
        </div>
      )}

      {/* Card */}
      <div className="w-full">
        <FlashCard
          front={card.front}
          back={card.back}
          flipped={flipped}
          onClick={() => card.type === 'flashcard' && setFlipped(f => !f)}
          type={card.type}
        />
      </div>

      {/* Show answer or rating */}
      {card.type === 'note' ? (
        <RatingButtons card={card} onRate={handleRate} />
      ) : flipped ? (
        <RatingButtons card={card} onRate={handleRate} />
      ) : (
        <button
          onClick={() => setFlipped(true)}
          className="w-full nm-btn font-medium py-4 rounded-xl"
        >
          答えを見る
        </button>
      )}
    </div>
  )
}
