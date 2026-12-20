import { FaBolt, FaHeart, FaLightbulb } from "react-icons/fa";
import { FaHandsClapping } from "react-icons/fa6";

import type { ReactionType } from "../../types";

const ICONS: Record<ReactionType, { Icon: typeof FaBolt; color: string }> = {
  // Impulsionar é raio amarelo; cada reação tem cor própria de
  // leitura rápida, sem emoji.
  LIGHTNING: { Icon: FaBolt, color: "#EAB308" },
  LIKE: { Icon: FaHeart, color: "#DC143C" },
  CLAP: { Icon: FaHandsClapping, color: "#0E7A4F" },
  IDEA: { Icon: FaLightbulb, color: "#2563EB" },
};

export const ReactionIcon = ({
  type,
  size = 16,
}: {
  type: ReactionType;
  size?: number;
}) => {
  const { Icon, color } = ICONS[type];
  return <Icon aria-hidden="true" size={size} color={color} />;
};
