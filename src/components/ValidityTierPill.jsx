import { useTranslation } from "react-i18next";
import "./ValidityTierPill.css";

const LABEL_KEYS = {
  selection_ready: "validityTier.selectionReady",
  advisory_only: "validityTier.advisoryOnly",
  blocked: "validityTier.blocked",
};

export function ValidityTierPill({ tier }) {
  const { t } = useTranslation("common");
  const key = LABEL_KEYS[tier];
  if (!key) return null;
  return <span className={`vt-pill vt-pill--${tier}`}>{t(key)}</span>;
}
