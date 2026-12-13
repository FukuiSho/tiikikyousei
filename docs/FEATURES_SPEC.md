# 動画プロトタイプの機能 実装仕様

元: デスクトップの「白とオレンジ シンプル アプリの画面 モバイルプロトタイプ.mp4」（Ringee! のコンセプト動画）。
見た目は今のデザイン（緑基調）のまま。動きは「軽いインタラクティブ」: 弾む演出は使わず、フェード・軽い縮み・控えめなスライドにする（src/motion.ts のプリセットを使う）。

## 画面とタブ

| タブ | ルート | 内容 |
|---|---|---|
| 地図 | app/(tabs)/map.tsx | 地名ヘッダー、投稿・近くの人（おおよその位置）・友達・イベント・思い出写真のピン、表示レイヤーの切り替え |
| 検索 | app/(tabs)/search.tsx | 地図＋タグ検索。該当するユーザー・イベント・投稿を強調表示 |
| （中央ボタン） | app/furufuru.tsx | ふるふる: 端末を振って近くの友達とつながる → 写真を撮る → 思い出として時間と場所を記録 |
| ホーム | app/(tabs)/encounters.tsx | すれ違い訪問者の部屋。すれ違った人のアバターが部屋を歩き、押すとプロフィール文の吹き出し。新しいすれ違いの数をタブのバッジに出す |
| マイページ | app/(tabs)/mypage.tsx | アイコン・名前・地域・マイID・マイQRコード・友達を追加する。タブ: プロフィール / すれ違った人 / ふるふる記録（カレンダー）/ 友達 |

認証: app/welcome.tsx（新規登録・ログイン・登録せずにはじめる）、app/auth/signup.tsx、app/auth/login.tsx、app/auth/reset.tsx。
友達追加: app/friends/add.tsx（マイQR表示・QR読み取り・マイID入力）。
イベント: app/event/[id].tsx（詳細・応募・主催者は参加者の位置を見る）、app/event/new.tsx（AI 提案から作成・編集して募集）。

## すれ違い回数で公開範囲が増えるプロフィール

| 回数 | 吹き出しに出るもの |
|---|---|
| 1回〜 | ひとこと（oneMessage） |
| 3回〜 | 興味・趣味タグ |
| 5回〜 | 限定プロフィール文（users/{uid}/closed/profile。ルールで 5 回以上すれ違った人と友達だけが読める） |

ひとこと・タグは公開プロフィール（users/{uid}）の一部で、投稿者のプロフィール画面などからは誰でも見られる。1回・3回の段階はすれ違い訪問者の部屋の吹き出しでの見せ方で、アクセス制御はしない。ルールで守るのは限定プロフィールだけ。

## データ（Firestore）

- users/{uid}: 既存項目に `myId`（uid の先頭 8 文字。友達検索用）を追加
- users/{uid}/closed/profile: { text, updatedAt } 限定プロフィール
- friendRequests/{from}_{to}: { from, to, fromName, createdAt }
- friendships/{a}_{b}（a < b）: { users: [a, b], via: "request" | "shake", createdAt }
- shakes/{uid}: { lat, lng, geohash, name, at, accepted } ふるふるした瞬間の合図（60 秒で無効扱い）。見つかった相手に「つながる」を押すと accepted に入り、お互いが入れたときだけ友達になれる
- events/{eventId}: { organizerId, organizerName, title, description, placeName, lat, lng, geohash, startAt, endAt, minPeople, tags, aiSuggested, createdAt }
  - participants/{uid}: { name, joinedAt }（誰でも読める）
  - liveLocations/{uid}: { lat, lng, updatedAt }（開催中だけ。本人と主催者だけが読める）
- memories/{memoryId}: { ownerId, memberIds, memberNames, photoURL, photoPath, lat, lng, placeName, takenAt, createdAt }（メンバーだけが読める。撮った人以外のメンバーは友達だけで最大 4 人。メンバーは自分を外せる）
- Storage: memories/{uid}/{file}

## AI イベント提案

Firebase AI Logic（firebase/ai, Gemini）。入力は地名・季節と時間帯・近くの人の趣味タグの集計。出力は JSON（タイトル・説明・場所の種類・日時の目安・最低人数・タグ）。
AI Logic の設定はログイン中のユーザーからの呼び出しだけを受け付ける（trafficFilter.firebaseAuthRequired）。使えないとき（未設定・残高不足・通信失敗）は src/lib/eventSuggestion.ts のルールで提案する。提案はあくまで下書きで、主催者が編集して「募集する」。

## プライバシー

- 近くの人の位置は、すれ違いをオンにしている人だけ。約 150m 単位にぼかして表示する。
- 友達の位置は友達同士だけで、正確な位置（すれ違いオン時）を表示する。
- イベント参加者の位置は、開催中に限って主催者だけに共有する。
