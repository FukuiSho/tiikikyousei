import { useCallback, useRef, useState } from "react";

import type { SuggestionInput } from "../lib/eventSuggestion";
import type { UserProfile } from "../lib/models";
import { topTags } from "../lib/tags";
import { suggestEvent, SuggestionResult } from "../services/ai";

export type SuggestionState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; result: SuggestionResult }
  | { status: "error" };

/** 近くの人がこれより少ないときは、自分のタグも材料に入れる */
const FEW_PEOPLE = 3;
const TAG_LIMIT = 8;

/** AI に渡す材料をつくる（近くの人と友達の趣味タグの集計など） */
export const buildSuggestionInput = (params: {
  areaName: string | null;
  profiles: readonly UserProfile[];
  myTags: readonly string[];
  nearbyCount: number;
}): SuggestionInput => {
  const lists: (readonly string[])[] = params.profiles.map((p) => p.tags);
  if (params.nearbyCount < FEW_PEOPLE) lists.push(params.myTags);
  return {
    areaName: params.areaName,
    now: new Date(),
    tagCounts: topTags(lists, TAG_LIMIT),
    nearbyCount: params.nearbyCount,
  };
};

/**
 * ルールによる提案は材料が同じなら同じ案になるので、「別の案」ではタグの並びをずらす。
 * 一周したらタグなし（汎用の案）にする。
 */
const shiftTags = (input: SuggestionInput, attempt: number): SuggestionInput => {
  const tags = input.tagCounts;
  if (attempt === 0 || tags.length === 0) return input;
  const k = attempt % (tags.length + 1);
  return { ...input, tagCounts: k === tags.length ? [] : [...tags.slice(k), ...tags.slice(0, k)] };
};

/** AI のイベント提案を呼ぶ。後から呼んだものだけを結果に反映する */
export const useEventSuggestion = () => {
  const [state, setState] = useState<SuggestionState>({ status: "idle" });
  const seq = useRef(0);
  const base = useRef<SuggestionInput | null>(null);
  const attempt = useRef(0);
  const lastSource = useRef<SuggestionResult["source"] | null>(null);

  const ask = useCallback(async (id: number, input: SuggestionInput) => {
    try {
      const shifted = lastSource.current === "rule" ? shiftTags(input, attempt.current) : input;
      const result = await suggestEvent(shifted);
      if (seq.current !== id) return null;
      lastSource.current = result.source;
      setState({ status: "done", result });
      return result;
    } catch (error) {
      console.warn("イベントの提案に失敗しました", error);
      if (seq.current === id) setState({ status: "error" });
      return null;
    }
  }, []);

  /** 材料を集めて提案してもらう。材料づくり（プロフィールの読み込みなど）の間も読み込み中にする */
  const request = useCallback(
    async (makeInput: () => SuggestionInput | Promise<SuggestionInput>) => {
      const id = ++seq.current;
      attempt.current = 0;
      lastSource.current = null;
      setState({ status: "loading" });
      let input: SuggestionInput;
      try {
        input = await makeInput();
      } catch (error) {
        console.warn("提案の材料を集められませんでした", error);
        if (seq.current === id) setState({ status: "error" });
        return null;
      }
      base.current = input;
      return ask(id, input);
    },
    [ask]
  );

  /** 同じ材料で別の案を出してもらう */
  const again = useCallback(async () => {
    if (!base.current) return null;
    const id = ++seq.current;
    attempt.current += 1;
    setState({ status: "loading" });
    return ask(id, { ...base.current, now: new Date() });
  }, [ask]);

  const reset = useCallback(() => {
    seq.current += 1;
    setState({ status: "idle" });
  }, []);

  return { state, request, again, reset };
};
