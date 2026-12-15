# Chrome Web Store Listing — ZISKLY Asistent — Cashback & Slevy

> Last Updated: 2026-12-15

## Store Listing

**Extension Name**
ZISKLY Asistent — Cashback & Slevy

**Short Description**
Automaticky upozorní na cashback, ověřené slevové kódy a bonusy ve více než 900 českých e-shopech jedním kliknutím.

**Detailed Description**
ZISKLY Asistent vám při nakupování v českých e-shopech automaticky připomene dostupný cashback, slevové kódy a aktuální akce — bez nutnosti pokaždé začínat nákup na portálu ZISKLY.cz.

Hlavní funkce:
Automatické upozornění při návštěvě více než 900 zapojených českých obchodů a finančních služeb
Aktivace cashbacku a zápis měřicí cookie jediným kliknutím přímo z navštíveného e-shopu
Přehled ověřených slevových kódů, probíhajících akcí a délky měřicí cookie pro daný obchod
Rychlé vyhledávání mezi všemi podporovanými obchody a bankami přímo v okně rozšíření
Okamžitý proklik na detail výluk a podmínek konkrétního partnera na ZISKLY.cz

Jak rozšíření používat:
1. Nainstalujte rozšíření a připněte si ikonu ZISKLY v horní liště Chrome.
2. Navštivte oblíbený e-shop — pokud podporuje cashback nebo slevy, rozšíření vás upozorní v pravém horním rohu a změní barvu odznaku na ikoně.
3. Klikněte na „Aktivovat cashback & přejít“ a dokončete nákup běžným způsobem. Pro připsání odměny buďte přihlášeni ke svému účtu na ziskly.cz.

Soukromí a bezpečnost:
Doménu navštíveného e-shopu ověřujeme výhradně lokálně přímo ve vašem prohlížeči oproti uloženému seznamu podporovaných obchodů. Navštívené URL adresy ani obsah stránek se nikdy neodesílají na naše servery ani třetím stranám.

Podpora a zpětná vazba:
Podrobné zásady ochrany soukromí najdete na https://ziskly.cz/ochrana-soukromi a podporu na info@ziskly.cz.

**Category**
Shopping

**Single Purpose**
Notify shoppers when visiting supported Czech online stores and let them activate cashback or open verified deals on ZISKLY.cz with one click.

**Primary Language**
Czech (cs)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 | 1280×800 or 640×400 | ⬜ Capture after load unpacked | |
| Promo Tile | 440×280 | ⬜ Capture before CWS submit | |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores the cached list of participating Czech stores fetched from ziskly.cz and remembers whether cashback was activated or the banner was dismissed for a store locally in the browser. |
| `tabs` | permissions | Reads the active tab's URL hostname solely to check locally whether the current store participates in ZISKLY cashback, and opens the ziskly.cz activation link in a new tab only when the user clicks the button. |
| `alarms` | permissions | Periodically refreshes the public list of participating stores and current rates from https://ziskly.cz/api/extension/merchants every 6 hours. |
| `https://ziskly.cz/*` | host_permissions | Fetches the public list of participating merchants, cashback rates, and verified promos from `https://ziskly.cz/api/extension/merchants`. |
| `https://*/*` (content script) | content_scripts | Matches the current tab's hostname locally against the cached merchant directory inside the browser without reading page contents or sending any visited URLs to external servers, so the assistant banner appears on any newly added partner store automatically. |

## Privacy & Data Use

- **What data is stored locally:** Participating merchant metadata (`chrome.storage.local`), 12-hour activation timestamps per store domain, and 24-hour banner dismissal timestamps per store domain.
- **What is sent off-device:** Nothing except a plain `GET https://ziskly.cz/api/extension/merchants` request every 6 hours (or when the user clicks refresh) to retrieve the public merchant catalog. No browsing history, URLs, personal info, or form data are collected or transmitted.
- **Privacy Policy URL:** https://ziskly.cz/ochrana-soukromi

## Packaging (Before Upload to Chrome Web Store)

```bash
cd extension && zip -r ../public/downloads/ziskly-asistent-chrome.zip manifest.json background.js content.js popup.html popup.css popup.js icons data -x "*.DS_Store"
```

## Version History
- `1.0.1` (2026-12-15): Added Top Layer (`popover="manual"`) promotion and automatic corner collision avoidance alongside competing extensions.
- `1.0.0` (2026-12-15): Initial MV3 release with 900+ Czech stores, 1-click cashback activation, shadow DOM floating bar, and popup search.
