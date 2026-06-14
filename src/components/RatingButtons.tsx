import type { Card } from '../types'
import { intervalToLabel } from '../lib/sm2'

interface Props {
  card: Card
  onRate: (quality: number) => void
}

const buttons = [
  { quality: 1, label: 'Again', cls: 'nm-rating-again', text: '全く覚えてない' },
  { quality: 2, label: 'Hard',  cls: 'nm-rating-hard',  text: '難しかった' },
  { quality: 4, label: 'Good',  cls: 'nm-rating-good',  text: '正解！' },
  { quality: 5, label: 'Easy',  cls: 'nm-rating-easy',  text: '簡単だった' }
]

export default function RatingButtons({ card, onRate }: Props) {
  return (
    <div className="flex gap-3 w-full">
      {buttons.map(({ quality, label, cls, text }) => (
        <button
          key={quality}
          onClick={() => onRate(quality)}
          className={`flex-1 nm-rating ${cls} rounded-xl py-3 px-2 flex flex-col items-center gap-1`}
        >
          <span className="font-bold text-base">{label}</span>
          <span className="text-xs opacity-90">{text}</span>
          <span className="text-xs font-mono opacity-75">
            {intervalToLabel(card, quality)}
          </span>
        </button>
      ))}
    </div>
  )
}
