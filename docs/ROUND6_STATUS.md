# Round 6 Status (Product Entry Flow: Intro + Who Are You + Role Tracking)

Base commit: `e8b3c33`

| Item | Status | Commit | Evidence |
| :--- | :--- | :--- | :--- |
| R6-1 Intro Page | DONE | `d83f2fb` | `src/components/intro/IntroPage.jsx`, `public/intro/hero.jpg` (109 KB), `e2e/intro-flow.spec.js` (0 `FarmScene` chunk requests before Enter; verified NPMCR stat from `scenarios.json`; returning user & `?demo=1`/`?noFpsFallback=1` bypass). |
| R6-2 Who Are You (ProfileGate) | DONE | `d922d28` | `src/components/intro/ProfileGate.jsx`, `src/utils/profileStorage.js`, `src/App.jsx`, role-aware framing in `InWorldChoicePanel.jsx`, `SeasonReportModal.jsx`, `PledgeCardModal.jsx`. |
| R6-3 Tracking & Privacy | DONE | `1b5c962` | `backend/app/models/database.py` (`migrate_sessions_profile_columns`), `sessions.py` (`/sessions/profile`, `/sessions/events`, `DELETE /sessions/{id}`, `/overview`), `TeacherDashboard.jsx` (by-role summary + CSV), `PrivacyModal.jsx` (`Delete my data`). |
| R6-4 Translations | DONE | `a4c5805` | `src/data/translations.json` (265/265 keys across `en`/`te`/`hi`), `docs/TRANSLATION_REVIEW_NOTES.md`, `npm run audit:translations` passed. |
| R6-5 Tests | DONE | `9701e0f` | `tests/unit/profileAndFraming.test.js`, `backend/tests/test_round6_tracking.py` (32/32 pytest passed), `e2e/intro-flow.spec.js` (6/6 on dev viewports), `e2e/rewind-state.spec.js`, `e2e/burn-phone-layout.spec.js`, plus full 6-viewport suite below. |
| R6-6 Report | DONE | `HEAD` | Final report and `NOT VERIFIED` list below. |
