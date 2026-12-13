import { ActionSheetIOS, Alert, Platform } from "react-native";

export type SheetOption = { label: string; destructive?: boolean; onPress: () => void };

/** iOS はアクションシート、Android はダイアログで選択肢を出す */
export const showActionSheet = (title: string | undefined, options: SheetOption[]) => {
  if (Platform.OS === "ios") {
    const destructiveIndexes = options.flatMap((o, i) => (o.destructive ? [i] : []));
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((o) => o.label), "キャンセル"],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: destructiveIndexes,
      },
      (index) => {
        if (index < options.length) options[index].onPress();
      }
    );
    return;
  }
  Alert.alert(
    title ?? "",
    undefined,
    [
      ...options.map((o) => ({ text: o.label, style: o.destructive ? ("destructive" as const) : ("default" as const), onPress: o.onPress })),
      { text: "キャンセル", style: "cancel" as const },
    ],
    { cancelable: true }
  );
};

/** 確認ダイアログ。OK なら true */
export const confirm = (title: string, message: string, okLabel: string, destructive = true) =>
  new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: "キャンセル", style: "cancel", onPress: () => resolve(false) },
        { text: okLabel, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });

export const REPORT_REASONS = [
  "スパム・宣伝",
  "嫌がらせ・誹謗中傷",
  "不快・不適切な内容",
  "個人情報の掲載",
  "その他",
] as const;

/** 通報の理由を選ばせる。キャンセルなら null */
export const chooseReportReason = () =>
  new Promise<string | null>((resolve) => {
    let resolved = false;
    const done = (value: string | null) => {
      if (resolved) return;
      resolved = true;
      resolve(value);
    };
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: "通報の理由", options: [...REPORT_REASONS, "キャンセル"], cancelButtonIndex: REPORT_REASONS.length },
        (index) => done(index < REPORT_REASONS.length ? REPORT_REASONS[index] : null)
      );
      return;
    }
    // Android のダイアログはボタンが 3 つまでなので、よく使う理由と「その他」に絞る
    Alert.alert(
      "通報の理由",
      undefined,
      [
        { text: "スパム・宣伝", onPress: () => done("スパム・宣伝") },
        { text: "嫌がらせ・不適切", onPress: () => done("嫌がらせ・不適切な内容") },
        { text: "その他", onPress: () => done("その他") },
      ],
      { cancelable: true, onDismiss: () => done(null) }
    );
  });
