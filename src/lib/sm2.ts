export interface CardState {
  ease_factor: number
  interval: number
  repetitions: number
}

export interface ReviewResult {
  ease_factor: number
  interval: number
  repetitions: number
  next_review_date: string
}

export function calculateNextReview(card: CardState, quality: number): ReviewResult {
  let ef = card.ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  ef = Math.max(1.3, parseFloat(ef.toFixed(4)))

  let interval = card.interval
  let repetitions = card.repetitions

  if (quality < 3) {
    repetitions = 0
    interval = 0
  } else {
    interval = repetitions === 0 ? 1 : repetitions === 1 ? 6 : Math.round(interval * ef)
    repetitions += 1
  }

  const d = new Date()
  d.setDate(d.getDate() + (interval === 0 ? 1 : interval))

  return {
    ease_factor: ef,
    interval,
    repetitions,
    next_review_date: d.toISOString().split('T')[0]
  }
}

export function intervalToLabel(card: CardState, quality: number): string {
  const result = calculateNextReview(card, quality)
  const days = result.interval === 0 ? 1 : result.interval
  if (days < 1) return '< 1日'
  if (days === 1) return '1日'
  if (days < 30) return `${days}日`
  if (days < 365) return `${Math.round(days / 30)}ヶ月`
  return `${Math.round(days / 365)}年`
}
