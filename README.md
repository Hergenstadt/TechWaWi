# TechWaWi

**Self-hosted equipment management for event technology, photo/video crews, clubs and rental businesses.**
One server, any browser: inventory with QR codes, projects and packing lists, crew and shifts, stage and truss plans in 2D and 3D, sound and power calculations, quotes and invoices.

![Overview](docs/screenshots/overview.jpg)

[What it does](#what-it-does) · [Screenshots](#screenshots) · [Installation](#installation) · [First steps](#first-steps) · [Good to know](#good-to-know) · [License](#license-and-notices)

> *WaWi* is short for *Warenwirtschaft*, German for merchandise or inventory management. The app was built in German; an English interface is included (beta).

## Why

Most inventory tools stop at "who has what". Running an event needs more: is the gear free that weekend, is it packed, is there enough power, where does the truss go, who works which shift, and what goes on the invoice. TechWaWi keeps all of that in one place, on your own hardware, with no subscription and no cloud account.

## What it does

### Inventory
- Products with any number of **units**, each with its own QR code, serial number, condition, location and note
- **Cases** and **sets**, accessories without their own code, quantity-based **cables and material** with crates, shrinkage and defect tracking
- Categories on two levels, storage locations, permanently installed and privately owned gear
- **Stocktaking** by scanning, **repairs** workflow, recurring **inspections** with due dates, insurance values
- Technical data, photos, manuals and links per product; optional online lookup of product data
- **Rack builder**: fill a rack case by height units, also in 3D
- Everything deleted goes to a **trash** and can be restored for 30 days; a **history** shows who did what

### Checking out and back in
- **QR scanner** in the phone browser, no app store needed
- Check out to yourself or to a project; partial returns, extra items and missing items are tracked
- **Storage station**: scan the shelf code, then scan item after item
- **Label printing** for QR and cable labels (Bluetooth label printers in Chrome/Edge, or A4 label sheets)
- **Handover lists** with signatures on a tablet

### Projects and events
Every project has a date range, equipment list and schedule. Everything else is added per project as a **module**:

| Module | What you get |
|---|---|
| Equipment | Pack, hand out and book back with the scanner; hints when something is obviously missing |
| Tasks & deadlines | One owner per task, deadlines counted back from the event, suggestions for permits |
| Pre-check & capacity | Which documents are needed and how many people fit, based on area and exits (German rules) |
| Live day | Incident log, visitor counter at the door |
| Channel list | Inputs and monitor sends proposed from the stage plan, line check |
| Stage timer | Large countdown on stage, controlled from a phone |
| Wiring | What plugs into what: audio, light, video, network and power |
| Power check | Watts from the packing list, spread over sockets and phases |
| Weather & wind | Forecast and official warnings against the wind limit of your structures |
| Expenses & travel | Photograph receipts, enter mileage, track reimbursement |
| Files, notes & links | Everything belonging to the job in one place |
| Crew catering | Collect food wishes and build a shopping list |
| Advancing | Artists and suppliers fill in their details through a personal link |
| Handover | Loan and return lists signed on screen |
| Contracts | Rental and service contracts from templates, signed digitally |
| Time tracking | Punch clock or manual entries for set-up, show, travel and tear-down |
| Document studio | Technical riders and info sheets as branded PDFs |
| Maps | Routes, closures and site sketches on OpenStreetMap |
| Plans, sound, light, tuning | See *Planning* below |
| Documents & controlling | Quotes and invoices for the job, revenue against cost |
| People, shifts & access | Crew, volunteers, artists and guests; shift plan, zones, badges, entry scanning, meal vouchers, sign-up links |
| Export | All reports and lists of a project in one place |

Plus: **calendar** with monthly sheet, reservations, absences and iCal subscription, an **equipment timeline** that shows where gear gets tight, **"My day"** for each user, **loading lists** and vehicle load plans, and share links for people without an account.

### Planning
- **Site plan** editor: stage, walls, furniture, audio, lighting, video, power and more from a large symbol library; measure, layers, cable routing
- **Truss plan** editor with common truss systems and a parts list
- **3D view** of the plan with walk-through, plan check, camera simulation, image/panorama/video and 3D model export, VR via SteamVR
- **Sound**: level and coverage maps, delay and EQ suggestions, and tuning with a measurement microphone
- **Light**: fixture database, automatic DMX addressing, patch list and CSV export
- **Power** and **load** calculations
- Optional **Stream Deck** support for the planner (`tools/streamdeck`)

> Calculations are planning aids only. They do not replace a structural engineer, an electrician or an official approval. See [DISCLAIMER.md](DISCLAIMER.md).

### Business
- Customers, price list with a rental scale and a price calculator based on replacement value
- **Quotes, order confirmations and invoices**, e-invoices (XRechnung, ZUGFeRD), payment QR code (GiroCode)
- Cash-basis income and expense overview, team fund, bank statement matching including FinTS
- Statistics on revenue and utilisation

Invoicing and finance features follow German conventions and are **not certified accounting software**.

### Team, security and operation
- Users, **roles and permissions** per area (none / read / edit)
- Password login or **OpenID Connect** (for example Pocket ID), automatic logout, login throttling
- Automatic daily **backup**, optional second target such as a NAS
- Shared **file storage** with per-user private space and public share links
- Light, dark or system theme; works on desktop, tablet and phone and can be added to the home screen
- Built-in help, guided tour and a feedback roadmap

### AI (optional)
With your own Anthropic API key, the app can research product data and assist with some tasks. Without a key nothing is sent to an AI service. A small **MCP server** (`mcp/`) lets an assistant such as Claude Desktop search, create and update items and projects with the permissions of a dedicated user. It cannot delete.

## Screenshots

All names and data shown are invented.

### Inventory
| | |
|---|---|
| ![Items](docs/screenshots/items.jpg) **Items** | ![Unit with QR code](docs/screenshots/item-detail.jpg) **Units with QR code** |
| ![Cables and material](docs/screenshots/cables.jpg) **Cables and material** | ![Scanner](docs/screenshots/scanner.jpg) **Scanner** |

### Projects
| | |
|---|---|
| ![Projects](docs/screenshots/projects.jpg) **Projects** | ![Project](docs/screenshots/project.jpg) **Packing list with hints** |
| ![Calendar](docs/screenshots/calendar.jpg) **Calendar** | ![Timeline](docs/screenshots/timeline.jpg) **Equipment timeline** |
| ![Running order](docs/screenshots/running-order.jpg) **Running order** | ![Crew and shifts](docs/screenshots/crew-and-shifts.jpg) **People, shifts and access** |
| ![Loading](docs/screenshots/loading.jpg) **Loading** | ![My day](docs/screenshots/my-day.jpg) **My day** |

### Planning
| | |
|---|---|
| ![Site plan](docs/screenshots/site-plan.jpg) **Site plan** | ![3D planner](docs/screenshots/planner-3d.jpg) **The same plan in 3D** |
| ![Sound](docs/screenshots/acoustics.jpg) **Sound coverage** | ![Truss plan](docs/screenshots/truss-plan.jpg) **Truss plan** |
| ![Lighting](docs/screenshots/lighting.jpg) **Lighting and DMX** | ![Power check](docs/screenshots/power-check.jpg) **Power check** |

### Business and settings
| | |
|---|---|
| ![Documents](docs/screenshots/documents.jpg) **Quotes and invoices** | ![Price list](docs/screenshots/price-list.jpg) **Price list** |
| ![Pre-check](docs/screenshots/safety-check.jpg) **Pre-check and capacity** | ![Settings](docs/screenshots/settings.jpg) **Users and permissions** |
| ![Sign in](docs/screenshots/login.jpg) **Sign in** | ![Light theme](docs/screenshots/overview-light.jpg) **Light theme** |

### On the phone
<p>
<img src="docs/screenshots/mobile-overview.jpg" width="200" alt="Overview on a phone">
<img src="docs/screenshots/mobile-items.jpg" width="200" alt="Items on a phone">
<img src="docs/screenshots/mobile-my-day.jpg" width="200" alt="My day on a phone">
<img src="docs/screenshots/mobile-crew.jpg" width="200" alt="Crew list on a phone">
</p>

## Installation

You need a computer, mini PC, NAS VM or server with **Node.js 20 or 22**. No external database: data is stored in SQLite.

### Quick start
```bash
git clone https://github.com/Hergenstadt/TechWaWi.git
cd TechWaWi
npm install
npm start
```
Open `http://localhost:3000`, or `http://<server-ip>:3000` from another device.

**[docs/INSTALL.md](docs/INSTALL.md)** covers the other ways: Linux service (systemd or pm2), Windows, macOS, Docker, reverse proxy, HTTPS for the camera, backup, update and all settings.

## First steps
1. Sign in as `Admin` with password `1234` and **change it immediately**. Do the same for the second account `Nutzer`, or delete it.
2. The language follows your browser (German or English) and can be changed in the user menu.
3. Under *Settings → Master data* set up categories and storage locations. The initial entries are German (for example *Hauptlager*, main storage); rename them as you like.
4. Add your first items, print the QR labels, create a project.

## Good to know
- The **English interface is a beta**. Some longer texts, the built-in help, generated PDFs and library entries are still partly German.
- Legal texts, contract templates, event safety checks and tax-related features are written for **Germany**.
- Direct label printing needs Web Bluetooth (Chrome or Edge); it does not work in Safari.
- Weather data comes from the German Weather Service, so forecasts and warnings target Germany.
- Some features send data to external services, listed in [DATA-SOURCES.md](DATA-SOURCES.md).
- **Do not expose the server to the internet unprotected.** Read [SECURITY.md](SECURITY.md) first.

## Built with
Node.js, Express, SQLite (better-sqlite3) and plain HTML, CSS and JavaScript without a build step. three.js for 3D, pdf.js and PDFKit for documents.

## License and notices

Private hobby project, not affiliated with any other service or vendor. **Use at your own risk**, no warranty and no support promise.

[PolyForm Noncommercial 1.0.0](LICENSE) © 2026 Hergenstadt. Private and other noncommercial use is allowed (under the license this includes charitable, educational and government organisations). **Commercial use requires prior written consent.** Please ask by opening an issue. This is "source available", not an OSI open source license. The license text is binding.

See also the [disclaimer](DISCLAIMER.md), [external services](DATA-SOURCES.md), [third-party components](NOTICE) and [contributing](CONTRIBUTING.md).
