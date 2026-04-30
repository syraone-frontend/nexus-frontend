import { useTranslation } from "react-i18next";
import "./ManualOverrideBanner.css";

const ENGINE_KEY_MAP = {
  context: "manualOverride.engines.context",
  domain6: "manualOverride.engines.domain6",
  rolefit: "manualOverride.engines.rolefit",
};

export function ManualOverrideBanner({ engine }) {
  const { t } = useTranslation("common");
  const labelKey = ENGINE_KEY_MAP[engine];
  const label = labelKey ? t(labelKey) : t("manualOverride.thisPage");
  return (
    <div className="mo-banner" role="status">
      <strong>{t("manualOverride.engineLabel", { label })}</strong>{" "}
      {t("manualOverride.body")}
    </div>
  );
}
