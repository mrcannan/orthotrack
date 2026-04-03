# OrthoTrack — Orthodontic Associate Earnings Dashboard

OrthoTrack is a private, browser-based financial dashboard built specifically for orthodontic associates. It brings together NHS and private income tracking, pension monitoring, CPD compliance, and tax planning in one place — with no account required and no data ever leaving your device.

---

## What OrthoTrack Does

- **Tracks NHS and private patient income** across multiple practices, with per-patient records and automatic net pay calculations
- **Calculates profit and loss** each month — turnover, cost of sales, gross profit, overheads, and net profit — in a format your accountant will recognise
- **Monitors NHS pension contributions** against your payslip deductions and flags discrepancies before they become problems
- **Tracks CPD hours and GDC compliance** across all four learning outcomes, with PDP goal linking and evidence logging
- **Logs professional expenses and travel** in the categories HMRC recognises, ready for your self-assessment return
- **Tracks UOA (Units of Orthodontic Activity)** progress against your contract target, with monthly trend charts
- **Estimates your tax liability** each quarter and supports Making Tax Digital (MTD) quarterly submissions directly to HMRC
- **Stores everything locally in your browser** — no cloud account, no subscription, no third party ever sees your data

---

## Getting Started

### Option A — Run Locally

If you have Node.js installed:

```bash
npm install
npm run dev
```

Then open `http://localhost:5173` in your browser.

### Option B — Deploy to the Web

Deploy OrthoTrack to a URL you can access from any device (work laptop, home computer, tablet). See the deployment sections below.

---

## Deploying to Netlify

Netlify offers free hosting and takes about five minutes to set up.

1. Push this project to a GitHub repository
2. Go to [netlify.com](https://netlify.com) and sign in (or create a free account)
3. Click **Add new site** → **Import an existing project** → **GitHub**
4. Select your repository
5. Set the **Build command** to: `npm run build`
6. Set the **Publish directory** to: `dist`
7. Click **Deploy site**

Netlify will build and host the app. You'll get a URL like `https://your-app-name.netlify.app`.

> If you want a custom domain (e.g. `orthotrack.yourdomain.com`), you can configure this under **Domain settings** in Netlify.

---

## Deploying to GitHub Pages

1. Install the `gh-pages` package:

   ```bash
   npm install --save-dev gh-pages
   ```

2. Add the following to `package.json` under `"scripts"`:

   ```json
   "predeploy": "npm run build",
   "deploy": "gh-pages -d dist"
   ```

3. Also add the following top-level key to `package.json` (replace with your GitHub username and repo name):

   ```json
   "homepage": "https://your-username.github.io/dentist-dashboard"
   ```

4. Run:

   ```bash
   npm run deploy
   ```

Your app will be live at the homepage URL within a minute or two.

---

## HMRC Making Tax Digital (MTD) Integration

OrthoTrack supports MTD quarterly submissions to HMRC. The app is pre-configured for the **HMRC sandbox environment**, which lets you test submissions with dummy data before going live.

To submit real returns to HMRC, you will need to register your application with HMRC's Developer Hub. This is a one-time setup.

Full instructions: [docs/hmrc-registration.md](docs/hmrc-registration.md)

> MTD for Income Tax Self Assessment (ITSA) applies to self-employed individuals with income above £10,000 from April 2026. If you are unsure whether this applies to you, speak to your accountant.

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| UI Framework | React 18 |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Charts | Chart.js |
| Local Storage | IndexedDB (via `idb`) |
| PDF Export | jsPDF |
| Icons | lucide-react |

---

## Data Privacy

OrthoTrack stores all your data in your browser's **IndexedDB** — a private, local storage area that only your browser can access. Your income figures, patient records, and tax calculations are never transmitted to any server, never stored in the cloud, and never shared with any third party.

The only exception is when you choose to submit a quarterly MTD return: at that point, the relevant figures are sent directly to HMRC's servers over an encrypted connection. No other data is transmitted.

**Practical implication**: if you clear your browser's site data, your OrthoTrack data will be deleted. Export your data regularly as a backup. See Settings → Export All Data.

---

## Support

For help getting started, see the [Setup Guide](docs/setup-guide.md).

For the monthly data entry workflow, see [Monthly Workflow](docs/monthly-workflow.md).

For HMRC registration, see [HMRC Registration](docs/hmrc-registration.md).
