import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import enCommon from "./locales/en/common.json";
import enAuth from "./locales/en/auth.json";
import enDashboard from "./locales/en/dashboard.json";
import enAssessment from "./locales/en/assessment.json";
import enReports from "./locales/en/reports.json";
import enAdmin from "./locales/en/admin.json";
import enGlossary from "./locales/en/glossary.json";
import enErrors from "./locales/en/errors.json";
import enCandidates from "./locales/en/candidates.json";

import arCommon from "./locales/ar/common.json";
import arAuth from "./locales/ar/auth.json";
import arDashboard from "./locales/ar/dashboard.json";
import arAssessment from "./locales/ar/assessment.json";
import arReports from "./locales/ar/reports.json";
import arAdmin from "./locales/ar/admin.json";
import arGlossary from "./locales/ar/glossary.json";
import arErrors from "./locales/ar/errors.json";
import arCandidates from "./locales/ar/candidates.json";

const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    dashboard: enDashboard,
    assessment: enAssessment,
    reports: enReports,
    admin: enAdmin,
    glossary: enGlossary,
    errors: enErrors,
    candidates: enCandidates,
  },
  ar: {
    common: arCommon,
    auth: arAuth,
    dashboard: arDashboard,
    assessment: arAssessment,
    reports: arReports,
    admin: arAdmin,
    glossary: arGlossary,
    errors: arErrors,
    candidates: arCandidates,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "en",
    supportedLngs: ["en", "ar"],
    nonExplicitSupportedLngs: true,
    // Strip region from detected locales (en-US -> en) so i18n.language and the
    // cached localStorage.lang stay bare codes the backend accepts.
    load: "languageOnly",
    ns: ["common", "auth", "dashboard", "assessment", "reports", "admin", "glossary", "errors", "candidates"],
    defaultNS: "common",
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "lang",
      caches: ["localStorage"],
    },
    react: { useSuspense: false },
    debug: import.meta.env.DEV,
  });

export default i18n;
