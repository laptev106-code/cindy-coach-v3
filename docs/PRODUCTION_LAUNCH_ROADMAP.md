# CINDY / COACH V3.2 — Карта подготовки к Reels-трафику и продакшн-запуску

Этот документ фиксирует проработанный промпт-план и вертикальные срезы доработок перед публичным запуском под Reels-трафик и Telegram Mini App (поверх V3.2, без поломки существующих контрактов и 26 тестов).

---

## 1. Исполнительный промпт-план (Task Specification)

> **Роль и ограничения:**
> - Не менять логику и хэш-контракты `coach_core_v3/coach_core_v3.js` и `src/domain/workout/session_contract_v3.js`.
> - Сохранять `docOverflow === 0` на `320px/390px`, `0` ошибок консоли и `26/26 PASS` в `node tests/run_regression_tests.cjs`.
> - При изменении `SpeechRecognition` не ломать существующий контракт `window.SpeechRecognition` (используемый браузерами с поддержкой API и `tests/run_confirmed_ux_dom_tests.cjs`).

---

## 2. Срезы реализации

### Срез 1: Deep-link воронка из Reels (`?startapp=` / `tgWebAppStartParam`) + Анонимный RPE/Limiter трекинг
- **Проблема:** зритель из Reels «тренировка без турника» или «тест 10 мин» попадает на общий экран и должен сам искать нужный режим; в аналитике нет данных о реальном ограничителе темпа (`pull` / `push` / `squat`) и тяжести (`RPE`).
- **Решение:**
  1. В `index.html` при холодном старте (когда `!hasStoredCfg && records().length === 0 && !active()`) читать `CINDYAnalyticsV3.getSource()` (`startapp` / `tgWebAppStartParam` / `src` / `utm_source`):
     - `novice` / `noturik` / `home` → сразу применять пресет новичка (`10 мин`, `pull_row_inverted + push_knee + squat_classic`, отсчёт `3 с`, `pullupBar: false, stableSupport: true`), показывать короткий тост и помечать `cindyOnboardingV31Seen`, чтобы пользователь мог сразу нажать `НАЧАТЬ` (или открыть гид по `?`).
     - `test10` → сразу подготавливать тест 10 минут (`requestBaseline(10)` через `CindyCoachIntegration`, если доступно) и помечать `cindyOnboardingV31Seen`.
     - `classic` → классика `20 мин (5/10/15)`.
  2. В `CINDYAnalyticsV3` (`#resultModal` при выборе RPE/лимитера или закрытии результата): отправлять анонимное событие `workout_rpe` (`{ rpe, limiter }`) без каких-либо персональных данных.

### Срез 2: Оффлайн-триггер микрофона по звуковому пику (`Clap / Peak Audio Trigger`)
- **Проблема:** во встроенном WebView Telegram (особенно на iOS) `SpeechRecognition` недоступен, и голосовая кнопка на тренировке не работает.
- **Решение:**
  1. Если `SpeechRecognition` доступен — поведение не меняется.
  2. Если `SpeechRecognition` отсутствует, но есть `navigator.mediaDevices && navigator.mediaDevices.getUserMedia`:
     - `#voiceAction` при нажатии включает лёгкий оффлайн-монитор громкости на WebAudio (`AudioContext` + `AnalyserNode`, опрос каждые ~70 мс, `fftSize = 512`).
     - При резком пике громкости выше калиброванного порога (относительно фонового шума за первые 500 мс) и при `session.status === 'running'` вызывается штатный `addLap()` (под защитой `ROUND_COOLDOWN_MS = 5000`).
     - При паузе, завершении тренировки или повторном нажатии `#voiceAction` все `MediaStreamTrack` и `AudioContext` корректно закрываются.
  3. Обновить `#voiceStatusBadge` и `#voiceUnsupportedHint` в Настройках («Голосовой триггер (хлопок / громкое слово) готов» при поддержке `getUserMedia`).

### Срез 3: Готовность GoatCounter-коннектора, кнопка сохранения итога в бота и гигиена корня
- **Проблема:** скрипт GoatCounter ещё не подгружается, даже если владелец укажет свой домен в конфиге, а в корне лежит неиспользуемый скриншот `user_feedback_screen.png` и `test_smart_coach.js`.
- **Решение:**
  1. Добавить в `index.html` единый конфигурационный объект `window.CINDY_ANALYTICS_CONFIG = { goatcounterDomain: '' }` (если в будущем указать домен без правок кода — `CINDYAnalyticsV3` сам динамически подключит `https://<domain>.goatcounter.com/count.js` с сохранением CSP `gc.zgo.at` / `*.goatcounter.com`).
  2. На окне результата (`#resultModal`) при запуске внутри Telegram WebApp (`window.Telegram?.WebApp?.sendData`) добавить аккуратную опциональную отправку/копирование сводки (без поломки единственной кнопки `ОК` в `.result-actions`, которую проверяет `run_confirmed_ux_dom_tests.cjs`).
  3. Убрать неиспользуемый отладочный файл `user_feedback_screen.png` из корня репозитория (не затрагивая `seed_*`, используемых тестами и `scripts/`).

### Срез 4: Синхронизация манифестов и полная проверка
- Запустить `py scripts/update_release_manifests.py --regression-status PASS --zip-status PENDING`.
- Прогнать `node tests/run_regression_tests.cjs` → **26/26 PASS**.
- Проверить в headless Chromium deep-link `?startapp=novice` и fallback аудио-триггер, затем закоммитить изменения в `main`.
