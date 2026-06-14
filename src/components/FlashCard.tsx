interface Props {
  front: string
  back: string | null
  flipped: boolean
  onClick: () => void
  type: 'flashcard' | 'note'
}

export default function FlashCard({ front, back, flipped, onClick, type }: Props) {
  return (
    <div className="perspective w-full" style={{ height: 280 }} onClick={onClick}>
      <div className={`card-inner ${flipped ? 'flipped' : ''}`}>
        {/* Front */}
        <div
          className="card-face flex flex-col items-center justify-center rounded-2xl p-8 cursor-pointer select-none"
          style={{
            background: 'linear-gradient(145deg, #eaecfd, #e0e5ec)',
            boxShadow: '8px 8px 16px var(--nm-dark), -8px -8px 16px var(--nm-light)',
          }}
        >
          <p className="text-xs mb-4 uppercase tracking-widest font-semibold" style={{ color: 'var(--nm-accent)' }}>
            {type === 'flashcard' ? '表面' : 'メモ'}
          </p>
          <p className="text-2xl text-center leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--nm-text)' }}>{front}</p>
          {type === 'flashcard' && (
            <p className="mt-6 text-xs" style={{ color: 'var(--nm-muted)' }}>クリックで裏返す</p>
          )}
        </div>
        {/* Back */}
        <div
          className="card-face card-back flex flex-col items-center justify-center rounded-2xl p-8 cursor-pointer select-none"
          style={{
            background: 'linear-gradient(145deg, #ede8fd, #e0e5ec)',
            boxShadow: '8px 8px 16px var(--nm-dark), -8px -8px 16px var(--nm-light)',
          }}
        >
          <p className="text-xs mb-4 uppercase tracking-widest font-semibold" style={{ color: '#8b5cf6' }}>裏面</p>
          <p className="text-2xl text-center leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--nm-text)' }}>{back ?? ''}</p>
        </div>
      </div>
    </div>
  )
}
