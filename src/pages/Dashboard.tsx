import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import DeckCard from '../components/DeckCard'
import type { DeckStats, DailyStats } from '../types'

export default function Dashboard() {
  const navigate = useNavigate()
  const [dueCount, setDueCount] = useState(0)
  const [streak, setStreak] = useState(0)
  const [decks, setDecks] = useState<DeckStats[]>([])
  const [heatmap, setHeatmap] = useState<DailyStats[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.getCardsDueToday().then(c => setDueCount(c.length)),
      api.getStreak().then(setStreak),
      api.getDeckStats().then(setDecks),
      api.getReviewStats(30).then(setHeatmap)
    ]).finally(() => setLoading(false))
  }, [])

  const heatmapMap = new Map(heatmap.map(d => [d.date, d.count]))
  const today = new Date()
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (29 - i))
    return d.toISOString().split('T')[0]
  })
  const maxCount = Math.max(...heatmap.map(d => d.count), 1)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div style={{ color: 'var(--nm-muted)' }}>読み込み中...</div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--nm-text)' }}>ダッシュボード</h2>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div className="nm-card rounded-2xl p-6">
          <p className="text-sm mb-1" style={{ color: 'var(--nm-muted)' }}>今日の復習</p>
          <p className="text-5xl font-bold" style={{ color: 'var(--nm-accent)' }}>{dueCount}</p>
          <p className="text-sm mt-1" style={{ color: 'var(--nm-muted)' }}>枚</p>
        </div>
        <div className="nm-card rounded-2xl p-6">
          <p className="text-sm mb-1" style={{ color: 'var(--nm-muted)' }}>連続学習</p>
          <p className="text-5xl font-bold" style={{ color: '#f59e0b' }}>{streak}</p>
          <p className="text-sm mt-1" style={{ color: 'var(--nm-muted)' }}>日連続 🔥</p>
        </div>
      </div>

      {/* Start review button */}
      {dueCount > 0 ? (
        <button
          onClick={() => navigate('/review')}
          className="w-full nm-btn-accent font-bold py-4 rounded-2xl text-lg mb-8"
        >
          復習を始める ({dueCount}枚)
        </button>
      ) : (
        <div className="w-full nm-inset rounded-2xl py-4 text-center text-lg font-medium mb-8" style={{ color: 'var(--nm-muted)' }}>
          今日の復習は完了です 🎉
        </div>
      )}

      {/* Activity heatmap */}
      <div className="nm-card rounded-2xl p-6 mb-6">
        <h3 className="text-sm font-medium mb-4" style={{ color: 'var(--nm-muted)' }}>過去30日の活動</h3>
        <div className="flex gap-1.5">
          {days.map(date => {
            const count = heatmapMap.get(date) ?? 0
            const opacity = count === 0 ? 0 : 0.3 + (count / maxCount) * 0.7
            return (
              <div
                key={date}
                title={`${date}: ${count}枚`}
                className="flex-1 rounded-sm"
                style={{
                  height: 24,
                  background: count === 0
                    ? 'var(--nm-bg)'
                    : `rgba(99, 102, 241, ${opacity})`,
                  boxShadow: count === 0
                    ? 'inset 2px 2px 4px var(--nm-dark), inset -2px -2px 4px var(--nm-light)'
                    : `inset 2px 2px 4px rgba(0,0,0,0.15), inset -2px -2px 4px rgba(255,255,255,0.2), 0 0 ${Math.round(opacity * 8)}px rgba(99,102,241,${opacity * 0.5})`
                }}
              />
            )
          })}
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-xs" style={{ color: 'var(--nm-dark)' }}>30日前</span>
          <span className="text-xs" style={{ color: 'var(--nm-dark)' }}>今日</span>
        </div>
      </div>

      {/* Deck list */}
      <h3 className="text-sm font-medium mb-3" style={{ color: 'var(--nm-muted)' }}>デッキ</h3>
      {decks.length === 0 ? (
        <p className="text-sm text-center py-8" style={{ color: 'var(--nm-dark)' }}>
          デッキがありません。「カード管理」からデッキを作成してください。
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {decks.map(deck => (
            <DeckCard key={deck.id} deck={deck} />
          ))}
        </div>
      )}
    </div>
  )
}
