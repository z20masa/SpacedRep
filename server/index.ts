import 'dotenv/config'
import express from 'express'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import {
  getDecks, createDeck, deleteDeck,
  getCardsDueToday, getAllCards, createCard, updateCard, deleteCard, submitReview,
  getConfig, setConfig,
  getStreak, getReviewStats, getDeckStats
} from './sheets.js'

const app = express()
const PORT = 3001
const __dirname = dirname(fileURLToPath(import.meta.url))

app.use(express.json())

// Serve built React app in production
const distPath = join(__dirname, '../dist')
if (existsSync(distPath)) {
  app.use(express.static(distPath))
}

// ─── Decks ───────────────────────────────────────────────
app.get('/api/decks', async (_req, res) => {
  try { res.json(await getDecks()) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.post('/api/decks', async (req, res) => {
  try {
    const { name, color } = req.body
    res.json(await createDeck(name, color))
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.delete('/api/decks/:id', async (req, res) => {
  try {
    await deleteDeck(req.params.id)
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})

// ─── Cards ───────────────────────────────────────────────
app.get('/api/cards/due', async (_req, res) => {
  try { res.json(await getCardsDueToday()) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.get('/api/cards', async (req, res) => {
  try {
    const deckId = req.query.deckId as string | undefined
    res.json(await getAllCards(deckId))
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.post('/api/cards', async (req, res) => {
  try { res.json(await createCard(req.body)) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.put('/api/cards/:id', async (req, res) => {
  try { res.json(await updateCard(req.params.id, req.body)) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.delete('/api/cards/:id', async (req, res) => {
  try {
    await deleteCard(req.params.id)
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.post('/api/cards/:id/review', async (req, res) => {
  try { res.json(await submitReview(req.params.id, req.body.quality)) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})

// ─── Config ──────────────────────────────────────────────
app.get('/api/config/:key', async (req, res) => {
  try { res.json(await getConfig(req.params.key)) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.post('/api/config', async (req, res) => {
  try {
    await setConfig(req.body.key, req.body.value)
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})

// ─── Stats ───────────────────────────────────────────────
app.get('/api/stats/streak', async (_req, res) => {
  try { res.json(await getStreak()) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.get('/api/stats/reviews', async (req, res) => {
  try {
    const days = Number(req.query.days) || 30
    res.json(await getReviewStats(days))
  } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})
app.get('/api/stats/decks', async (_req, res) => {
  try { res.json(await getDeckStats()) } catch (e) { res.status(500).json({ error: (e as Error).message }) }
})

// ─── Google Sheets 接続テスト ─────────────────────────────
app.get('/api/sheets/test', async (_req, res) => {
  try {
    await getDecks()
    res.json({ ok: true })
  } catch (e) {
    res.json({ ok: false, message: (e as Error).message })
  }
})

// ─── LINE Notification ───────────────────────────────────
app.post('/api/notify/test', async (_req, res) => {
  try {
    const token = await getConfig('LINE_CHANNEL_TOKEN')
    const userId = await getConfig('LINE_USER_ID')
    if (!token || !userId) {
      return res.json({ success: false, message: 'LINE設定が未完了です' })
    }
    const due = await getCardsDueToday()
    const text = due.length > 0
      ? `📚 テスト通知\n今日の復習: ${due.length}枚\n\nアプリを開いて復習しよう！\nhttp://localhost:5173/#/settings`
      : '📚 テスト通知\n今日の復習はありません。お疲れ様でした！\nhttp://localhost:5173/#/settings'
    const r = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to: userId, messages: [{ type: 'text', text }] })
    })
    if (r.ok) return res.json({ success: true, message: 'LINE通知を送信しました！' })
    const err = await r.json()
    res.json({ success: false, message: `APIエラー: ${JSON.stringify(err)}` })
  } catch (e) {
    res.json({ success: false, message: `エラー: ${(e as Error).message}` })
  }
})

// ─── LaunchAgent Setup ───────────────────────────────────
app.post('/api/launcher/setup', async (req, res) => {
  const { hour, minute } = req.body
  try {
    const notifyPath = join(__dirname, '..', 'notify.mjs')
    const plistLabel = 'com.spacedrep.notify'
    const plistPath = join(homedir(), 'Library', 'LaunchAgents', `${plistLabel}.plist`)
    const nodePath = process.execPath
    const spreadsheetId = process.env.SHEETS_SPREADSHEET_ID ?? ''
    const credentialsPath = process.env.SHEETS_CREDENTIALS_PATH ?? ''

    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${plistLabel}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${nodePath}</string>
    <string>${notifyPath}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>SHEETS_SPREADSHEET_ID</key><string>${spreadsheetId}</string>
    <key>SHEETS_CREDENTIALS_PATH</key><string>${credentialsPath}</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>${hour}</integer>
    <key>Minute</key><integer>${minute}</integer>
  </dict>
  <key>StandardOutPath</key><string>${homedir()}/.spaced-rep-notify.log</string>
  <key>StandardErrorPath</key><string>${homedir()}/.spaced-rep-notify.log</string>
</dict>
</plist>`

    writeFileSync(plistPath, plist, 'utf-8')
    await setConfig('NOTIFY_HOUR', String(hour))
    await setConfig('NOTIFY_MINUTE', String(minute))
    await setConfig('NOTIFY_ENABLED', 'true')
    res.json({ success: true })
  } catch (e) {
    res.json({ success: false, message: (e as Error).message })
  }
})

// SPA fallback (for production)
app.get('*', (_req, res) => {
  if (existsSync(join(distPath, 'index.html'))) {
    res.sendFile(join(distPath, 'index.html'))
  } else {
    res.send('SpacedRep server is running. Open http://localhost:5173 for the dev UI.')
  }
})

app.listen(PORT, () => {
  console.log(`\n🚀 SpacedRep server: http://localhost:${PORT}`)
  console.log('   Press Ctrl+C to stop\n')
})
