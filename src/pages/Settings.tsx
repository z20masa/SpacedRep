import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function Settings() {
  const [token, setToken] = useState('')
  const [userId, setUserId] = useState('')
  const [hour, setHour] = useState(8)
  const [minute, setMinute] = useState(0)
  const [saved, setSaved] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [scheduleResult, setScheduleResult] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [scheduling, setScheduling] = useState(false)

  // Google Sheets
  const [sheetId, setSheetId] = useState('')
  const [sheetSaved, setSheetSaved] = useState(false)
  const [sheetTest, setSheetTest] = useState<{ ok: boolean; message?: string } | null>(null)
  const [sheetTesting, setSheetTesting] = useState(false)

  useEffect(() => {
    api.getConfig('LINE_CHANNEL_TOKEN').then(v => v && setToken(v))
    api.getConfig('LINE_USER_ID').then(v => v && setUserId(v))
    api.getConfig('NOTIFY_HOUR').then(v => v && setHour(Number(v)))
    api.getConfig('NOTIFY_MINUTE').then(v => v && setMinute(Number(v)))
    api.getConfig('SHEETS_SPREADSHEET_ID').then(v => v && setSheetId(v))
  }, [])

  async function handleSheetSave() {
    await api.setConfig('SHEETS_SPREADSHEET_ID', sheetId.trim())
    setSheetSaved(true)
    setTimeout(() => setSheetSaved(false), 2000)
  }

  async function handleSheetTest() {
    setSheetTesting(true)
    setSheetTest(null)
    const result = await api.testSheetsConnection()
    setSheetTest(result)
    setSheetTesting(false)
  }

  async function handleSave() {
    await api.setConfig('LINE_CHANNEL_TOKEN', token.trim())
    await api.setConfig('LINE_USER_ID', userId.trim())
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function handleTest() {
    setTesting(true)
    setTestResult(null)
    const result = await api.sendTestNotification()
    setTestResult(result)
    setTesting(false)
  }

  async function handleSchedule() {
    setScheduling(true)
    setScheduleResult(null)
    const result = await api.setupLaunchAgent(hour, minute)
    setScheduleResult(result.success
      ? `✅ 毎日 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} に通知を設定しました`
      : `❌ ${result.message ?? 'エラーが発生しました'}`
    )
    setScheduling(false)
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--nm-text)' }}>設定</h2>

      {/* Google Sheets Settings */}
      <section className="nm-card rounded-2xl p-6 mb-6">
        <h3 className="text-lg font-semibold mb-1" style={{ color: 'var(--nm-text)' }}>Google Sheets 設定</h3>
        <p className="text-sm mb-5" style={{ color: 'var(--nm-muted)' }}>
          スプレッドシートをデータベースとして使います。URLの <code>/d/</code> と <code>/edit</code> の間の文字列がIDです。
        </p>

        <div className="mb-4">
          <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>スプレッドシートID</label>
          <input
            className="nm-input w-full rounded-lg px-3 py-2.5 font-mono text-sm"
            placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
            value={sheetId}
            onChange={e => setSheetId(e.target.value)}
          />
          <p className="text-xs mt-1" style={{ color: 'var(--nm-dark)' }}>
            ※ 認証情報 (credentials.json) のパスは .env ファイルの SHEETS_CREDENTIALS_PATH で設定してください
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSheetSave}
            className="nm-btn-accent font-medium px-5 py-2 rounded-lg text-sm"
          >
            {sheetSaved ? '✓ 保存しました' : '保存'}
          </button>
          <button
            onClick={handleSheetTest}
            disabled={sheetTesting}
            className="nm-btn-green font-medium px-5 py-2 rounded-lg text-sm"
          >
            {sheetTesting ? '確認中...' : '接続テスト'}
          </button>
        </div>

        {sheetTest && (
          <div
            className="mt-3 text-sm px-4 py-3 rounded-xl nm-inset-sm"
            style={{ color: sheetTest.ok ? '#059669' : '#dc2626' }}
          >
            {sheetTest.ok ? '✅ Google Sheets に正常に接続できました' : `❌ ${sheetTest.message}`}
          </div>
        )}
      </section>

      {/* LINE API Settings */}
      <section className="nm-card rounded-2xl p-6 mb-6">
        <h3 className="text-lg font-semibold mb-1" style={{ color: 'var(--nm-text)' }}>LINE 通知設定</h3>
        <p className="text-sm mb-5" style={{ color: 'var(--nm-muted)' }}>LINE Messaging API を使って毎日復習リマインダーを受け取ります</p>

        <div className="mb-4">
          <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>Channel Access Token</label>
          <input
            type="password"
            className="nm-input w-full rounded-lg px-3 py-2.5 font-mono text-sm"
            placeholder="Channel Access Token を入力"
            value={token}
            onChange={e => setToken(e.target.value)}
          />
        </div>

        <div className="mb-6">
          <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>User ID</label>
          <input
            className="nm-input w-full rounded-lg px-3 py-2.5 font-mono text-sm"
            placeholder="Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            value={userId}
            onChange={e => setUserId(e.target.value)}
          />
          <p className="text-xs mt-1" style={{ color: 'var(--nm-dark)' }}>LINE Developers コンソール → Basic settings → Your user ID</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            className="nm-btn-accent font-medium px-5 py-2 rounded-lg text-sm"
          >
            {saved ? '✓ 保存しました' : '保存'}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || !token.trim() || !userId.trim()}
            className="nm-btn-green font-medium px-5 py-2 rounded-lg text-sm"
          >
            {testing ? '送信中...' : 'テスト通知を送る'}
          </button>
        </div>

        {testResult && (
          <div
            className="mt-3 text-sm px-4 py-3 rounded-xl nm-inset-sm"
            style={{ color: testResult.success ? '#059669' : '#dc2626' }}
          >
            {testResult.message}
          </div>
        )}
      </section>

      {/* Notification Schedule */}
      <section className="nm-card rounded-2xl p-6 mb-6">
        <h3 className="text-lg font-semibold mb-1" style={{ color: 'var(--nm-text)' }}>通知スケジュール (macOS)</h3>
        <p className="text-sm mb-5" style={{ color: 'var(--nm-muted)' }}>毎日この時刻にLINE通知を送ります。LaunchAgent として登録されます。</p>

        <div className="flex items-center gap-3 mb-5">
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>時</label>
            <input
              type="number"
              min={0}
              max={23}
              className="nm-input w-20 rounded-lg px-3 py-2 text-center"
              value={hour}
              onChange={e => setHour(Math.min(23, Math.max(0, Number(e.target.value))))}
            />
          </div>
          <span className="text-xl mt-4" style={{ color: 'var(--nm-muted)' }}>:</span>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--nm-muted)' }}>分</label>
            <input
              type="number"
              min={0}
              max={59}
              className="nm-input w-20 rounded-lg px-3 py-2 text-center"
              value={minute}
              onChange={e => setMinute(Math.min(59, Math.max(0, Number(e.target.value))))}
            />
          </div>
        </div>

        <button
          onClick={handleSchedule}
          disabled={scheduling}
          className="nm-btn-purple font-medium px-5 py-2 rounded-lg text-sm"
        >
          {scheduling ? '設定中...' : 'スケジュールを設定'}
        </button>

        {scheduleResult && (
          <div
            className="mt-3 text-sm px-4 py-3 rounded-xl nm-inset-sm"
            style={{ color: scheduleResult.startsWith('✅') ? '#059669' : '#dc2626' }}
          >
            {scheduleResult}
          </div>
        )}
      </section>

      {/* LINE Setup Guide */}
      <section className="nm-card rounded-2xl p-6">
        <h3 className="text-lg font-semibold mb-3" style={{ color: 'var(--nm-text)' }}>LINE API 設定方法</h3>
        <ol className="text-sm space-y-2 list-decimal list-inside" style={{ color: 'var(--nm-muted)' }}>
          <li>LINE Developers (developers.line.biz) にアクセス</li>
          <li>「Create a new provider」→「Create a Messaging API channel」</li>
          <li>Messaging API タブから「Issue」で Channel Access Token を発行</li>
          <li>公式アカウントを LINE アプリで友達追加</li>
          <li>Basic settings タブの「Your user ID」をコピー</li>
          <li>上のフォームに入力して「保存」、「テスト通知を送る」で確認</li>
        </ol>
      </section>
    </div>
  )
}
