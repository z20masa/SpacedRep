import type { DeckStats } from '../types'
import { useNavigate } from 'react-router-dom'

interface Props {
  deck: DeckStats
}

export default function DeckCard({ deck }: Props) {
  const navigate = useNavigate()

  return (
    <div
      onClick={() => navigate('/review')}
      className="nm-btn rounded-xl p-4 flex items-center gap-4"
    >
      <div className="w-3 h-12 rounded-full shrink-0 nm-card-sm" style={{ backgroundColor: deck.color }} />
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate" style={{ color: 'var(--nm-text)' }}>{deck.name}</p>
        <p className="text-sm" style={{ color: 'var(--nm-muted)' }}>{deck.total}枚</p>
      </div>
      {deck.due > 0 && (
        <span
          className="text-xs font-bold px-2.5 py-1 rounded-full shrink-0 nm-btn-accent"
        >
          {deck.due}
        </span>
      )}
    </div>
  )
}
