# Eurogrip Udaan — Localization (`en` / `hi` / `mr`)

- Implemented via `i18next` & `react-i18next` in `apps/web/src/i18n/index.ts`.
- Supports English (`en`), Hindi (`hi`), and Marathi (`mr`) with `localStorage` persistence (`udaan_lang`) and `<html lang>` synchronization.
- Learning modules (`LearningModule`, `LearningLesson`, `QuizQuestion`) and Knowledge Base articles (`KnowledgeArticle`) store localized English, Hindi, and Marathi content in PostgreSQL.
- **Review Note**: Hindi and Marathi technical/UI translations in this prototype are demonstration translations and require native-speaker & domain review prior to any production rollout.
