import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { Deck, Card, NewCard } from '../types'

const COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6']

export default function Browse() {
  const [decks, setDecks] = useState<Deck[]>([])
  const [cards, setCards] = useState<Card[]>([])
  const [selectedDeck, setSelectedDeck] = useState<string | null>(null)

  const [showDeckModal, setShowDeckModal] = useState(false)
  const [showCardModal, setShowCardModal] = useState(false)
  const [editCard, setEditCard] = useState<Card | null>(null)

  const [deckName, setDeckName] = useState('')
  const [deckColor, setDeckColor] = useState(COLORS[0])

  const [cardType, setCardType] = useState<'flashcard' | 'note'>('flashcard')
  const [cardFront, setCardFront] = useState('')
  const [cardBack, setCardBack] = useState('')
  const [cardDeck, setCardDeck] = useState<string | null>(null)

  useEffect(() => {
    api.getDecks().then(setDecks)
    api.getAllCards().then(setCards)
  }, [])

  const filteredCards = selectedDeck
    ? cards.filter(c => c.deck_id === selectedDeck)
    : cards

  async function handleCreateDeck() {
    if (!deckName.trim()) return
    const deck = await api.createDeck(deckName.trim(), deckColor)
    setDecks(d => [...d, deck])
    setDeckName('')
    setDeckColor(COLORS[0])
    setShowDeckModal(false)
  }

  async function handleDeleteDeck(id: string) {
    if (!confirm('このデッキとすべてのカードを削除しますか？')) return
    await api.deleteDeck(id)
    setDecks(d => d.filter(x => x.id !== id))
    setCards(c => c.filter(x => x.deck_id !== id))
    if (selectedDeck === id) setSelectedDeck(null)
  }

  function openAddCard() {
    setEditCard(null)
    setCardType('flashcard')
    setCardFront('')
    setCardBack('')
    setCardDeck(selectedDeck ?? decks[0]?.id ?? null)
    setShowCardModal(true)
  }

  function openEditCard(card: Card) {
    setEditCard(card)
    setCardType(card.type)
    setCardFront(card.front)
    setCardBack(card.back ?? '')
    setCardDeck(card.deck_id)
    setShowCardModal(true)
  }

  async function handleSaveCard() {
    if (!cardFront.trim() || cardDeck === null) return
    if (editCard) {
      const updated = await api.updateCard(editCard.id, {
        front: cardFront.trim(),
        back: cardBack.trim() || undefined,
        deck_id: cardDeck
      })
      setCards(c => c.map(x => x.id === updated.id ? updated : x))
    } else {
      const nc: NewCard = { deck_id: cardDeck, type: cardType, front: cardFront.trim(), back: cardBack.trim() || undefined }
      const created = await api.createCard(nc)
      setCards(c => [created, ...c])
    }
    setShowCardModal(false)
  }

  async function handleDeleteCard(id: string) {
    if (!confirm('このカードを削除しますか？')) return
    await api.deleteCard(id)
    setCards(c => c.filter(x => x.id !== id))
  }

  return (
    <div className="flex h-full">
      {/* Deck sidebar */}
      <div className="w-52 flex flex-col gap-2 shrink-0 p-4 nm-card-sm" style={{ borderRadius: 0 }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium" style={{ color: 'var(--nm-muted)' }}>デッキ</span>
          <button
            onClick={() => setShowDeckModal(true)}
            className="nm-btn w-7 h-7 rounded-lg flex items-center justify-center text-lg leading-none"
            style={{ color: 'var(--nm-accent)' }}
            title="デッキを追加"
          >+</button>
        </div>
        <button
          onClick={() => setSelectedDeck(null)}
          className={`text-left px-3 py-2 rounded-lg text-sm transition-all ${selectedDeck === null ? 'nm-inset-sm' : 'nm-btn'}`}
          style={{ color: selectedDeck === null ? 'var(--nm-accent)' : 'var(--nm-muted)' }}
        >
          すべて ({cards.length})
        </button>
        {decks.map(deck => (
          <div key={deck.id} className="flex items-center gap-1 group">
            <button
              onClick={() => setSelectedDeck(deck.id)}
              className={`flex-1 text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-2 ${selectedDeck === deck.id ? 'nm-inset-sm' : 'nm-btn'}`}
              style={{ color: selectedDeck === deck.id ? 'var(--nm-accent)' : 'var(--nm-muted)' }}
            >
              <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: deck.color }} />
              <span className="truncate">{deck.name}</span>
            </button>
            <button
              onClick={() => handleDeleteDeck(deck.id)}
              className="opacity-0 group-hover:opacity-100 transition-opacity px-1 text-sm"
              style={{ color: 'var(--nm-dark)' }}
              title="削除"
            >✕</button>
          </div>
        ))}
      </div>

      {/* Cards area */}
      <div className="flex-1 p-6 overflow-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--nm-text)' }}>
            {selectedDeck ? decks.find(d => d.id === selectedDeck)?.name : 'すべてのカード'}
            <span className="text-sm font-normal ml-2" style={{ color: 'var(--nm-muted)' }}>({filteredCards.length})</span>
          </h2>
          <button
            onClick={openAddCard}
            className="nm-btn-accent text-sm font-medium px-4 py-2 rounded-lg"
          >
            + カードを追加
          </button>
        </div>

        {filteredCards.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24" style={{ color: 'var(--nm-dark)' }}>
            <p className="text-4xl mb-4">📭</p>
            <p>カードがありません</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredCards.map(card => (
              <div key={card.id} className="nm-card-sm rounded-xl p-4 flex items-start gap-4 group">
                <div className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: card.deck_color ?? '#6366f1' }} />
                <div className="flex-1 min-w-0">
                  <p className="truncate" style={{ color: 'var(--nm-text)' }}>{card.front}</p>
                  {card.back && <p className="text-sm truncate mt-0.5" style={{ color: 'var(--nm-muted)' }}>{card.back}</p>}
                  <p className="text-xs mt-1" style={{ color: 'var(--nm-dark)' }}>
                    次回: {card.next_review_date} · EF: {card.ease_factor.toFixed(2)}
                  </p>
                </div>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => openEditCard(card)}
                    className="nm-btn text-xs px-2 py-1 rounded-lg"
                    style={{ color: 'var(--nm-muted)' }}
                  >編集</button>
                  <button
                    onClick={() => handleDeleteCard(card.id)}
                    className="nm-btn text-xs px-2 py-1 rounded-lg"
                    style={{ color: '#ef4444' }}
                  >削除</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deck modal */}
      {showDeckModal && (
        <Modal onClose={() => setShowDeckModal(false)} title="デッキを作成">
          <input
            className="nm-input w-full rounded-lg px-3 py-2 mb-4"
            placeholder="デッキ名"
            value={deckName}
            onChange={e => setDeckName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCreateDeck()}
            autoFocus
          />
          <div className="flex gap-2 mb-6 flex-wrap">
            {COLORS.map(c => (
              <button
                key={c}
                onClick={() => setDeckColor(c)}
                className="w-8 h-8 rounded-full transition-transform hover:scale-110 nm-card-sm"
                style={{
                  backgroundColor: c,
                  outline: deckColor === c ? `3px solid ${c}` : 'none',
                  outlineOffset: 2
                }}
              />
            ))}
          </div>
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => setShowDeckModal(false)}
              className="nm-btn px-4 py-2 rounded-lg text-sm"
              style={{ color: 'var(--nm-muted)' }}
            >キャンセル</button>
            <button
              onClick={handleCreateDeck}
              className="nm-btn-accent px-6 py-2 rounded-lg text-sm font-medium"
            >作成</button>
          </div>
        </Modal>
      )}

      {/* Card modal */}
      {showCardModal && (
        <Modal onClose={() => setShowCardModal(false)} title={editCard ? 'カードを編集' : 'カードを追加'}>
          <div className="mb-4">
            <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>デッキ</label>
            <select
              className="nm-input w-full rounded-lg px-3 py-2 appearance-none"
              value={cardDeck ?? ''}
              onChange={e => setCardDeck(e.target.value)}
            >
              {decks.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          {!editCard && (
            <div className="mb-4">
              <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>種類</label>
              <div className="flex gap-2">
                {(['flashcard', 'note'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setCardType(t)}
                    className={`flex-1 py-2 rounded-lg text-sm transition-all ${cardType === t ? 'nm-btn-accent' : 'nm-btn'}`}
                    style={cardType !== t ? { color: 'var(--nm-muted)' } : {}}
                  >
                    {t === 'flashcard' ? 'フラッシュカード' : 'メモ'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mb-4">
            <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>{cardType === 'flashcard' ? '表面' : '内容'}</label>
            <textarea
              className="nm-input w-full rounded-lg px-3 py-2 resize-none"
              rows={3}
              value={cardFront}
              onChange={e => setCardFront(e.target.value)}
              autoFocus
            />
          </div>
          {cardType === 'flashcard' && (
            <div className="mb-6">
              <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>裏面</label>
              <textarea
                className="nm-input w-full rounded-lg px-3 py-2 resize-none"
                rows={3}
                value={cardBack}
                onChange={e => setCardBack(e.target.value)}
              />
            </div>
          )}
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => setShowCardModal(false)}
              className="nm-btn px-4 py-2 rounded-lg text-sm"
              style={{ color: 'var(--nm-muted)' }}
            >キャンセル</button>
            <button
              onClick={handleSaveCard}
              className="nm-btn-accent px-6 py-2 rounded-lg text-sm font-medium"
            >
              {editCard ? '保存' : '追加'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: 'rgba(224, 229, 236, 0.7)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="nm-card-lg rounded-2xl p-6 w-full max-w-md mx-4"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold mb-5" style={{ color: 'var(--nm-text)' }}>{title}</h3>
        {children}
      </div>
    </div>
  )
}
