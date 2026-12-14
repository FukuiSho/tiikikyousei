/**
 * ふるふるのデモに出てくる相手。実在のユーザーではなく、Firestore にも存在しない。
 * Avatar は iconURL が null なら名前の 1 文字目（「さ」）を出すので、写真なしで表示できる。
 */
export type DemoPartner = {
  uid: string;
  name: string;
  iconURL: string | null;
  oneMessage: string;
  tags: string[];
  /** 友達だけが読める限定プロフィールの本文 */
  closedProfile: string;
};

/** 本物の uid と重ならないよう、Firebase の uid に使われない記号を含める */
export const DEMO_PARTNER_UID = "demo:sakura";

export const DEMO_PARTNER: DemoPartner = {
  uid: DEMO_PARTNER_UID,
  name: "さくら（デモ）",
  iconURL: null,
  oneMessage: "朝の散歩とパン屋めぐりが好きです。近所の話、気軽にしましょう",
  tags: ["散歩", "パン屋めぐり", "写真"],
  closedProfile:
    "平日の朝は、だいたい川沿いの遊歩道を歩いています。週末は商店街のマルシェによくいるので、見かけたら声をかけてください。おすすめのパン屋さんも教えてほしいです。",
};
