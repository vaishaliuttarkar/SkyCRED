# SKY CRED

**Check the sky's credit score before you step out.**

SKY CRED is a small, dependency-free weather app that turns live WeatherAPI conditions into a
readable "sky score" and a weather personality. Search any city, tap a popular city, and inspect
the exact API response in the built-in JSON viewer.

> SKY CRED is a weather interpretation app. The score is generated from temperature, wind,
> humidity, UV, cloud cover, visibility, and condition text. It is **not** a financial credit score.

---

## Live demo

- **Vercel:** https://skycred-zeta.vercel.app
- **Repository:** https://github.com/vaishaliuttarkar/SkyCRED

---

## Features

- Live current conditions from [WeatherAPI.com](https://www.weatherapi.com/) — no mock data.
- Mumbai loads by default, with a search box that works with the **Search** button or **Enter**.
- Ten popular city chips: Mumbai, Delhi, Bengaluru, Hyderabad, Chennai, Kolkata, Pune,
  Ahmedabad, New York, London. The active city is highlighted.
- Weather personality engine with documented thresholds and a fixed priority order.
- Sky Score gauge (0–100) with letter grade.
- Primary metrics: humidity, wind speed, UV index.
- Secondary details: cloud cover, visibility, pressure, wind direction, temperature in °F,
  and last-updated time.
- Formatted and raw JSON tabs, syntax highlighting, copy-to-clipboard, and scrollable output.
- Explicit handling for empty input, unknown cities, invalid keys, rate limits, network errors,
  server errors, timeouts, malformed JSON, and incomplete payloads.
- Stale-response protection: a slow earlier request can never overwrite a newer result.
- Responsive layout with no horizontal overflow from 390 px upward.
- Accessible labels, keyboard-operable tabs, visible focus states, and `aria-live` status text.
- No frameworks, no runtime dependencies, and a strict Content Security Policy in production.
- Cute pastel "sticker book" visual theme with a smiling-cloud mark, rounded cards, playful
  chips, and pastel sky scenes for every weather condition.

---

## Design

SKY CRED uses a soft pastel palette — bubblegum pink, lavender, mint, butter yellow, and peach —
with Baloo 2 for display type and Nunito for body copy. Cards are chunky and rounded, the weather
icon sits in a little sticker bubble, and the hero background changes to a matching pastel scene
for clear day, night, rain, storm, snow, haze, hot, and cold conditions. Dark plum text keeps the
cute look readable, and the theme still scores 100 for Lighthouse accessibility.

---

## Tech stack

| Layer      | Choice                                            |
| ---------- | ------------------------------------------------- |
| Markup     | Semantic HTML5                                    |
| Styling    | Hand-written CSS (custom properties, grid, flex)  |
| Behaviour  | Vanilla ES modules                                |
| Data       | WeatherAPI `current.json`                         |
| Build      | A small Node script that generates runtime config |
| Tests      | Node's built-in `node:test` runner                |
| Deployment | Vercel static output                              |

---

## Project structure

```text
.
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js            # state, search orchestration, stale-request guard
│       ├── api.js            # WeatherAPI client, validation, error mapping
│       ├── cities.js         # popular cities and aliases
│       ├── format.js         # formatting helpers and icon URL normalisation
│       ├── interpret.js      # sky score, grade and personality engine
│       ├── json-viewer.js    # tabs, highlighting and copy
│       └── render.js         # DOM rendering, loading and error states
├── scripts/
│   ├── build.js              # writes public/js/config.js from env
│   └── dev-server.js         # local static server on port 4173
├── tests/                    # node:test unit tests
├── .env.example
├── package.json
└── vercel.json
```

`public/js/config.js` is generated and git-ignored. It is the only file that contains the API key.

---

## Getting started

### 1. Requirements

- Node.js 18 or newer
- A free WeatherAPI.com API key

### 2. Configure

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
WEATHER_API_KEY=your_weatherapi_key_here
WEATHER_API_BASE_URL=https://api.weatherapi.com/v1/current.json
```

### 3. Run locally

```bash
npm run dev
```

Open <http://localhost:4173>. The dev command generates `public/js/config.js`, then serves
`public/` with no-store headers so changes are picked up on reload.

### 4. Test

```bash
npm test
```

### 5. Build only

```bash
npm run build
```

The build fails loudly if `WEATHER_API_KEY` is missing, instead of shipping a broken app.

---

## Deploying to Vercel

1. Import the GitHub repository into Vercel.
2. Add an environment variable named `WEATHER_API_KEY` for Production, Preview, and Development.
3. Keep the detected build command `node scripts/build.js` and output directory `public`
   (already declared in `vercel.json`).
4. Deploy.

`vercel.json` also sets:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` denying camera, microphone, and geolocation
- A Content Security Policy restricted to self, WeatherAPI, and Google Fonts
- `Cache-Control: no-store` for the generated config file

### About the API key

The PRD explicitly says the frontend key should not be treated as a secure secret. WeatherAPI's
free plan uses a public, rate-limited key, so this app generates a runtime config file at build
time rather than committing the key. For a production product with a paid key, proxy requests
through a serverless function and keep the key server-side.

---

## How the interpretation works

The first matching rule wins:

| Priority | Personality   | Rule                                                        |
| -------- | ------------- | ----------------------------------------------------------- |
| 1        | Freeze Frame  | `temp_c <= 5` or `feelslike_c <= 3`                         |
| 2        | Sun Alert     | `temp_c >= 38` or `feelslike_c >= 40`                       |
| 3        | Snow Day      | Condition category is snow                                  |
| 4        | Rain Check    | Condition category is rain or thunder                       |
| 5        | Breezy Mode   | `wind_kph >= 30`                                            |
| 6        | Hazy Haze     | Condition category is haze/fog/mist/smoke                   |
| 7        | Muggy Mode    | `temp_c >= 24` and `humidity >= 80`                         |
| 8        | Perfect Day   | `18 <= temp_c <= 30`, `humidity <= 80`, `cloud <= 60`       |
| 9        | Warm Front    | `temp_c >= 30`                                              |
| 10       | Cloudy Calm   | Condition category is cloudy/overcast                       |
| 11       | Layer Up      | `temp_c < 18`                                               |
| 12       | Steady Skies  | Everything else                                             |

The Sky Score starts at 100 and subtracts penalties for temperature distance from 24 °C,
feels-like divergence, precipitation, cloud cover, wind, humidity, UV, and low visibility.
The result is clamped to 5–100 and mapped to a grade:

| Score  | Grade | Label     |
| ------ | ----- | --------- |
| 90–100 | A+    | Excellent |
| 80–89  | A     | Great     |
| 70–79  | B     | Good      |
| 60–69  | C     | Fair      |
| 50–59  | D     | Poor      |
| 5–49   | E     | Rough     |

The hero background changes with the condition: clear day, clear night, rain, storm, snow,
haze, cloudy, hot, or cold.

---

## Error handling

| Situation                        | User-facing behaviour                                              |
| -------------------------------- | ------------------------------------------------------------------ |
| Empty or whitespace-only input   | Inline field error; no request is made.                            |
| Unknown city (API code 1006)     | "City not found" banner, spelling hint, previous result retained.  |
| Invalid / inactive key           | Configuration banner with rebuild instructions; retry hidden.      |
| Rate limit (HTTP 429 or 2007)    | "Temporary service limit" banner with a retry action.              |
| Network failure                  | Offline-style banner with a retry action.                          |
| HTTP 5xx                         | "Weather service unavailable" banner with a retry action.          |
| Request timeout (10 s)           | Timeout banner with a retry action.                                |
| Malformed or incomplete response | "Unexpected response" banner with a retry action.                  |
| Slow earlier request             | Aborted/ignored; newer result always wins.                         |

Every failed search keeps the last successful dashboard and JSON payload visible.

---

## Requirement checklist

Status legend: **Done** = implemented and exercised, **Partial** = implemented but only partly
verified, **Not tested** = implemented but not verified in this environment.

| # | Requirement                                                        | Status | Evidence / notes                                                                 |
| - | ------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------- |
| 1 | Default city is Mumbai on load                                     | Done   | Browser load showed Mumbai, Maharashtra, India.                                  |
| 2 | Live WeatherAPI current conditions, no mock data                   | Done   | Real requests to `api.weatherapi.com/v1/current.json`.                           |
| 3 | Search via button and Enter                                        | Done   | Both paths exercised in the browser.                                             |
| 4 | Empty input does not call the API                                  | Done   | Inline error shown; request count unchanged. Unit test also asserts no fetch.     |
| 5 | Searched city is retained in the input                             | Done   | London and Bengaluru remained in the field after loading.                        |
| 6 | Repeated searches work                                             | Done   | Mumbai → London → Bengaluru → Delhi → Mumbai all rendered.                       |
| 7 | All ten popular city chips, active chip highlighted                | Done   | Chips built from `cities.js`; `aria-pressed` and active styling verified.        |
| 8 | Interpretation uses temperature, condition, and wind                | Done   | See priority table. Unit tests cover every branch and overlap order.             |
| 9 | Humidity, wind (km/h), and UV index shown                          | Done   | Rendered from live values (e.g. Mumbai 52%, 6.1 km/h, UV 0).                     |
| 10 | Secondary metrics: cloud, visibility, pressure, wind, °F, updated | Done   | All rendered from the same response.                                             |
| 11 | JSON formatted/raw tabs                                            | Done   | Both panels parse; formatted output is indented, raw output is compact.          |
| 12 | Copy JSON                                                          | Done   | Keyboard activation changed the label to "Copied!" and announced status.         |
| 13 | JSON scrolls independently                                         | Done   | Panel has a fixed max height with `overflow: auto`.                              |
| 14 | JSON stays in sync after every success                             | Done   | Verified after Mumbai, London, Bengaluru, and mocked Delhi.                      |
| 15 | Empty/invalid city handling                                        | Done   | Empty field error and API 1006 "City not found" both verified.                   |
| 16 | Invalid key handling                                               | Done   | Mocked HTTP 401 and a real missing-key build were both verified.                 |
| 17 | Rate-limit handling                                                | Done   | Mocked HTTP 429 and API code 2007.                                               |
| 18 | Network error handling                                             | Done   | Mocked rejected fetch; retry restored live data.                                 |
| 19 | Server error handling                                              | Done   | Mocked HTTP 500.                                                                 |
| 20 | Timeout handling                                                   | Done   | Unit test with a 20 ms client timeout; UI path shares the same mapping.           |
| 21 | Unexpected/incomplete response handling                            | Done   | Mocked non-JSON body and payload missing `current` fields.                       |
| 22 | Retry where appropriate                                            | Done   | Retry button restored Mumbai after server and network failures.                  |
| 23 | Stale responses cannot overwrite newer ones                        | Done   | 900 ms London response ignored after a 60 ms Delhi response completed.           |
| 24 | Responsive, no horizontal overflow on mobile                       | Done   | Measured at 390, 768, and 1180 px: `scrollWidth === clientWidth` at all sizes.   |
| 25 | Accessible labels and keyboard support                             | Done   | Lighthouse accessibility 100; tabs work with Enter/Arrow keys; visible focus.    |
| 26 | Separate HTML, CSS, and JS                                         | Done   | `public/index.html`, `public/css/styles.css`, `public/js/*.js`.                  |
| 27 | API key in `.env`, not committed                                   | Done   | `.env` and generated `public/js/config.js` are git-ignored.                      |
| 28 | No out-of-scope features                                           | Done   | No accounts, storage, maps, forecasts, or ads.                                   |
| 29 | GitHub push and Vercel production URL                              | Done   | Pushed to `main`; live at https://skycred-zeta.vercel.app.                      |
| 30 | Cute pastel redesign requested after the first build               | Done   | Pastel palette, Baloo 2/Nunito, smiling cloud, sticker icon, pastel sky scenes.  |

### Testing performed

- **Unit tests:** 32/32 passing (`npm test`) across interpretation, API error mapping,
  timeout/abort handling, payload validation, city aliases, formatting, and JSON highlighting.
- **Browser smoke tests:** default load, button search, Enter search, chip selection, repeated
  searches, empty input, unknown city, invalid key, 429, 500, network failure, malformed JSON,
  incomplete payload, retry, stale-response race, JSON tabs, copy, and recovery.
- **Layout:** rendered in iframes at 390 px, 768 px, and 1180 px; no horizontal overflow.
- **Lighthouse (desktop-class local run):** Performance not measured in this run;
  Accessibility 100, Best Practices 100, SEO 100. No console errors and no CSP violations.

### Not tested / known limitations

- No physical iOS/Android device or real screen reader was used. Responsiveness was verified with
  viewport-sized iframes in Chromium.
- Only Chromium was exercised. Firefox and Safari were not tested.
- Clipboard write succeeded, but reading the clipboard back was blocked by browser permissions;
  the UI confirmation and the `navigator.clipboard` success path were verified instead.
- The production deployment was verified for live Mumbai data, London search, invalid-city
  handling, CSP, config caching, and zero unexpected console errors. Production Lighthouse was
  not re-run because the audit timed out; the local run scored 100/100/100.
- WeatherAPI free-tier limits apply; the app surfaces rate-limit errors rather than hiding them.
- No screenshot or visual reference was supplied with the brief, so the pastel "sticker book"
  design was created from the product concept.

---

## Credits

Weather data and icons by [WeatherAPI.com](https://www.weatherapi.com/).
Typography: Baloo 2 and Nunito via Google Fonts.
