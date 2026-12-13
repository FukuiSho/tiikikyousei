/** アプリ全体で使う定数。仕様を変えるときはここだけを直す。 */

/** 地図に表示する投稿の半径（メートル） */
export const NEARBY_RADIUS_M = 1000;
/** 地図に一度に表示する投稿の最大数 */
export const NEARBY_POSTS_LIMIT = 100;
/** 表示中心がこれ以上動いたら周辺投稿の購読を張り直す（メートル） */
export const NEARBY_RESUBSCRIBE_DISTANCE_M = 300;

export const POST_TEXT_MAX = 300;
export const REPLY_TEXT_MAX = 200;
export const DISPLAY_NAME_MAX = 20;
export const ONE_MESSAGE_MAX = 50;
export const WORRIES_MAX = 200;
export const SELF_INTRODUCTION_MAX = 500;
export const TAG_MAX_COUNT = 10;
export const TAG_MAX_LENGTH = 15;
export const REPORT_REASON_MAX = 500;

/** すれ違いとみなす距離（メートル）。GPS の誤差を考えて数十メートルにしている */
export const ENCOUNTER_RADIUS_M = 30;
/** この時間内に位置を更新した人だけを「今そこにいる人」とみなす */
export const ENCOUNTER_ACTIVE_WINDOW_MS = 5 * 60 * 1000;
/** 同じ人とのすれ違いを数え直すまでの間隔 */
export const ENCOUNTER_COOLDOWN_MS = 3 * 60 * 60 * 1000;
/** 自分の位置をサーバーに送る最短間隔 */
export const PRESENCE_UPLOAD_INTERVAL_MS = 60 * 1000;

/** 投稿画像の長辺（px）。アップロード前にこのサイズへ縮小する */
export const POST_IMAGE_MAX_EDGE = 1280;
/** アイコン画像の一辺（px） */
export const ICON_IMAGE_SIZE = 400;
/** Storage ルールと合わせた画像の上限サイズ */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** マイID の文字数（uid の先頭をそのまま使う） */
export const MY_ID_LENGTH = 8;

/** すれ違い回数でプロフィールの公開範囲が増える（ひとこと → タグ → 限定プロフィール） */
export const PROFILE_TIER_ONE_MESSAGE = 1;
export const PROFILE_TIER_TAGS = 3;
export const PROFILE_TIER_CLOSED = 5;
export const CLOSED_PROFILE_MAX = 500;

/** 近くの人の位置をこの大きさのマス目の中心にぼかして表示する（メートル） */
export const FUZZ_CELL_M = 150;
/** 地図に「近くの人」を出す半径（メートル） */
export const NEARBY_PEOPLE_RADIUS_M = 1000;
/** 近くの人の位置を取り直す間隔 */
export const NEARBY_PEOPLE_REFRESH_MS = 60 * 1000;

/** ふるふる: この時間内に、この距離以内で振った人同士をつなぐ */
export const SHAKE_WINDOW_MS = 60 * 1000;
export const SHAKE_RADIUS_M = 100;
/** ふるふる: 加速度（重力込み・単位 G）がこの値を超えたら「振った」とみなす */
export const SHAKE_THRESHOLD_G = 2.2;
/** 思い出に一緒に記録できる人数（自分を含む）。自分以外は友達だけ（ルールで 1 人ずつ確かめるため少なめ） */
export const MEMORY_MAX_MEMBERS = 5;
/** 思い出写真の長辺（px） */
export const MEMORY_IMAGE_MAX_EDGE = 1600;

/** イベント */
export const EVENT_TITLE_MAX = 40;
export const EVENT_DESCRIPTION_MAX = 400;
export const EVENT_PLACE_MAX = 40;
export const EVENT_MIN_PEOPLE = 2;
export const EVENT_MAX_PEOPLE = 50;
/** 地図にイベントを出す半径（メートル） */
export const EVENT_RADIUS_M = 3000;
/** 開催中の参加者の位置を送る最短間隔 */
export const LIVE_LOCATION_INTERVAL_MS = 30 * 1000;
