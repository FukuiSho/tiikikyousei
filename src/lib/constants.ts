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
