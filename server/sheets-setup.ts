/**
 * 初回セットアップスクリプト
 * Google スプレッドシートに4つのタブとヘッダー行を作成する。
 *
 * 実行方法:
 *   SHEETS_SPREADSHEET_ID=xxx SHEETS_CREDENTIALS_PATH=~/.spaced-rep/credentials.json \
 *     npx tsx server/sheets-setup.ts
 */
import 'dotenv/config'
import { google } from 'googleapis'

const SPREADSHEET_ID = process.env.SHEETS_SPREADSHEET_ID
const CREDENTIALS_PATH = process.env.SHEETS_CREDENTIALS_PATH

if (!SPREADSHEET_ID || !CREDENTIALS_PATH) {
  console.error('SHEETS_SPREADSHEET_ID と SHEETS_CREDENTIALS_PATH を設定してください')
  process.exit(1)
}

const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
})
const sheets = google.sheets({ version: 'v4', auth })

const TABS = [
  { title: 'Decks',   headers: ['id', 'name', 'color', 'created_at'] },
  { title: 'Cards',   headers: ['id', 'deck_id', 'type', 'front', 'back', 'ease_factor', 'interval', 'repetitions', 'next_review_date', 'created_at', 'last_reviewed_at'] },
  { title: 'Reviews', headers: ['id', 'card_id', 'quality', 'reviewed_at'] },
  { title: 'Config',  headers: ['key', 'value'] },
]

async function setup() {
  // Get existing sheets
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID! })
  const existing = new Map((meta.data.sheets ?? []).map(s => [s.properties?.title ?? '', s.properties?.sheetId ?? 0]))

  const addRequests: object[] = []
  for (const tab of TABS) {
    if (!existing.has(tab.title)) {
      addRequests.push({ addSheet: { properties: { title: tab.title } } })
    }
  }

  if (addRequests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID!,
      requestBody: { requests: addRequests },
    })
    console.log(`タブを作成しました: ${addRequests.map((r: any) => r.addSheet.properties.title).join(', ')}`)
  }

  // Write headers to row 1 of each tab
  const data = TABS.map(tab => ({
    range: `${tab.title}!A1`,
    values: [tab.headers],
  }))
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID!,
    requestBody: { valueInputOption: 'RAW', data },
  })
  console.log('ヘッダー行を書き込みました。セットアップ完了！')
}

setup().catch(err => { console.error(err); process.exit(1) })
