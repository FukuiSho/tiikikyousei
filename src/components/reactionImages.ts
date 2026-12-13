import type { ImageSourcePropType } from "react-native";

import type { ReactionType } from "../lib/reactions";

export const reactionImages: Record<ReactionType, ImageSourcePropType> = {
  "1": require("../../assets/images/face1.png"),
  "2": require("../../assets/images/face2.png"),
  "3": require("../../assets/images/face3.png"),
  "4": require("../../assets/images/face4.png"),
  "5": require("../../assets/images/face5.png"),
  "6": require("../../assets/images/face6.png"),
};
