# SpacedRep

SM-2アルゴリズム（間隔反復・スペースドリピティション）による間隔反復学習アプリ。
自分用のアプリとしてローカルで使用する目的。
Googleスプレッドシートをデータベースとして使用し、LINE通知で毎日の復習をリマインドします。
なお、現時点でデプロイは未対応。
CRUD、LINEの通知の受信については、テスト済み。

## 技術スタック

- **フロントエンド**: React 18 + TypeScript + Tailwind CSS (Vite)
- **バックエンド**: Express + Node.js
- **データベース**: Google Sheets API (googleapis)
- **アルゴリズム**: SM-2 (SuperMemo 2)
- **通知**: LINE Messaging API + macOS LaunchAgent

