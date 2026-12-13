/** 比較用にタグをそろえる（前後の空白と先頭の # を除き、英字は小文字、全角英数は半角にする） */
export const normalizeTag = (tag: string): string =>
  tag
    .trim()
    .replace(/^[#＃]+/, "")
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toLowerCase();

/** 検索語を空白で区切ってそろえる（「カラオケ　趣味」→ ["カラオケ", "趣味"]） */
export const parseTagQuery = (query: string): string[] =>
  [...new Set(query.split(/[\s　,、]+/).map(normalizeTag).filter((t) => t.length > 0))];

/** タグの一覧が検索語のどれかに部分一致するか（検索語が空なら false） */
export const matchesTagQuery = (tags: readonly string[], terms: readonly string[]): boolean => {
  if (terms.length === 0) return false;
  const normalized = tags.map(normalizeTag);
  return terms.some((term) => normalized.some((tag) => tag.includes(term)));
};

/** 文章（投稿本文・イベントの説明など）に検索語のどれかが含まれるか */
export const matchesTextQuery = (text: string, terms: readonly string[]): boolean => {
  if (terms.length === 0) return false;
  const normalized = normalizeTag(text);
  return terms.some((term) => normalized.includes(term));
};

/** 多い順にタグを数える（同数なら先に出てきた順） */
export const topTags = (tagLists: readonly (readonly string[])[], limit = 5): { tag: string; count: number }[] => {
  const counts = new Map<string, { tag: string; count: number; first: number }>();
  let order = 0;
  for (const tags of tagLists) {
    for (const tag of new Set(tags.map((t) => t.trim()).filter(Boolean))) {
      const key = normalizeTag(tag);
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { tag, count: 1, first: order++ });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, limit)
    .map(({ tag, count }) => ({ tag, count }));
};
