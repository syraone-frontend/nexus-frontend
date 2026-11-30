// Self-hosted Latin UI fonts (bundled at build time, served from our own origin)
// so there is no runtime dependency on fonts.googleapis.com.
//
// Urbanist Variable (--font-sans) is imported in index.css. Arabic faces live in
// arabic.js and load lazily. The only Latin face imported here is JetBrains Mono
// (--font-mono: codes, ids, tabular figures); index.css already imports 400 and 700.
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
