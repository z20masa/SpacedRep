#!/usr/bin/env node
/**
 * LINE通知スクリプト
 * macOS LaunchAgent から毎日定時に実行される
 *
 * 必要な環境変数 (LaunchAgent の plist EnvironmentVariables セクションで設定):
 *   SHEETS_SPREADSHEET_ID      : Google スプレッドシートのID
 *   SHEETS_CREDENTIALS_PATH    : サービスアカウントのJSONファイルパス
 *
 * スプレッドシートの Config タブに以下のキーが必要:
 *   LINE_CHANNEL_TOKEN, LINE_USER_ID
 */

const { google } = await import('googleapis')

const SPREADSHEET_ID = process.env.SHEETS_SPREADSHEET_ID
const CREDENTIALS_PATH = process.env.SHEETS_CREDENTIALS_PATH

if (!SPREADSHEET_ID || !CREDENTIALS_PATH) {
  console.error('環境変数 SHEETS_SPREADSHEET_ID と SHEETS_CREDENTIALS_PATH が必要です')
  process.exit(1)
}

const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
})
const sheets = google.sheets({ version: 'v4', auth })

async function readSheet(tab) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tab}!A2:ZZ`,
  })
  return res.data.values ?? []
}

async function getConfig(key) {
  const rows = await readSheet('Config')
  return rows.find(r => r[0] === key)?.[1] ?? null
}

const token = await getConfig('LINE_CHANNEL_TOKEN')
const userId = await getConfig('LINE_USER_ID')

if (!token || !userId) {
  console.log('LINE設定が未完了のため通知をスキップします')
  process.exit(0)
}

const today = new Date().toISOString().split('T')[0]
const cardRows = await readSheet('Cards')
const dueCards = cardRows.filter(r => r[0] && r[8] && r[8] <= today)

if (dueCards.length === 0) {
  console.log('今日の復習はありません。通知をスキップします。')
  process.exit(0)
}

const deckRows = await readSheet('Decks')
const deckMap = new Map(deckRows.filter(r => r[0]).map(r => [r[0], r[1]]))

const deckCounts = {}
for (const card of dueCards) {
  const name = deckMap.get(card[1]) ?? '不明'
  deckCounts[name] = (deckCounts[name] ?? 0) + 1
}
const deckLines = Object.entries(deckCounts)
  .sort((a, b) => b[1] - a[1])
  .map(([name, cnt]) => `  ${name}: ${cnt}枚`)
  .join('\n')

const text = `📚 今日の復習: ${dueCards.length}枚\n\nデッキ別:\n${deckLines}\n\nアプリを開いて復習しよう！\nhttp://localhost:5173/#/settings`

const res = await fetch('https://api.line.me/v2/bot/message/push', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ to: userId, messages: [{ type: 'text', text }] }),
})

if (res.ok) {
  console.log(`✅ LINE通知を送信しました (${dueCards.length}枚)`)
} else {
  const err = await res.json()
  console.error('❌ LINE APIエラー:', JSON.stringify(err))
  process.exit(1)
}
