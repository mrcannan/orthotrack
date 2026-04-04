# OrthoTrack Setup Guide

Welcome to OrthoTrack. This guide will walk you through setting up the app and explain what each section does. It is written for non-technical users — no programming knowledge needed.

---

## Your Data & Privacy

**This section is important. Please read it before entering any patient or financial information.**

### Where is your data stored?

All data you enter into OrthoTrack is stored **on your own device, inside your browser**. It uses a browser technology called IndexedDB — a private, local storage area that no one else can access.

- **No data is stored in the cloud.**
- **No data is sent to any server** (except HMRC, when you choose to submit a quarterly MTD return — that submission goes directly to HMRC over an encrypted connection).
- **No third party — including your developer — can see your data.**

Think of it like a spreadsheet saved to your hard drive, but inside your browser.

### What this means in practice

| Situation | What happens |
|-----------|-------------|
| You close the browser tab | Data is saved automatically — nothing is lost |
| You use a different browser on the same device | A separate empty database — data does not transfer |
| You use a different device (e.g. home vs. work laptop) | Data does not sync — you must export and import manually |
| You clear your browser's site data or cache | **Your OrthoTrack data will be deleted** — always keep a backup |
| You uninstall and reinstall Chrome | Data may be lost — always keep a backup |

### Backing up your data

Because data is stored locally, **you are responsible for your own backups**.

Go to **Settings → Export All Data** to download a complete backup as a JSON file. Store it somewhere safe — Google Drive, an encrypted USB drive, or email it to yourself. Do this at least quarterly.

To restore from a backup: **Settings → Import Data**, then select your backup file.

### Patient data and GDPR

OrthoTrack stores patient identifiers (ID numbers and initials) as part of the NHS and private treatment records. As a registered dental professional, you are a **data controller** under UK GDPR for this information.

**Recommendations:**
- Use patient ID numbers and initials only — do not enter full names, dates of birth, or NHS numbers.
- Make sure the device you use OrthoTrack on is password-protected and has full-disk encryption enabled (on by default on modern Macs and Windows 11 devices).
- If you stop using a device, go to **Settings → Clear All Data** before disposing of or transferring the device.
- Consider noting OrthoTrack in your practice's data register as a locally-held processing tool.

If you have questions about your GDPR obligations, speak to your practice's data protection lead or the Information Commissioner's Office (ICO): ico.org.uk.

---

## Before You Start

You will need:

- A modern web browser. **Google Chrome** or **Microsoft Edge** are recommended. Safari and Firefox will also work.
- The URL or address where OrthoTrack is hosted (your developer will have given you this, or you will have set it up yourself following the README).
- Your **HMRC Government Gateway login** — only needed if you plan to use the Making Tax Digital (MTD) quarterly submission feature. You can set the app up and use it fully without this.

---

## First-Time Setup

When you open OrthoTrack for the first time, it will be empty. Follow these steps before you start entering any patient or income data.

### 1. Add Your Practice(s)

Go to **Settings** in the left-hand menu.

Under **Practices**, click **Add Practice** and fill in:

- **Practice name** — e.g. "Mapletree Orthodontics" or "Monday practice"
- **NHS percentage** — the percentage of your gross NHS income that is paid to you (after the practice takes its share)
- **Private percentage** — the percentage of private fees you retain
- **Materials percentage** — the percentage deducted for lab and materials costs (if this is taken at practice level rather than billed separately)
- **Lab percentage** — any separate lab cost deduction

These percentages are used throughout the app to calculate your net income automatically. If you are unsure of the exact split, check your associate agreement or ask your practice manager.

Repeat for each practice you work at.

### 2. Set Your GDC CPD Cycle Dates

Still in **Settings**, find **CPD Cycle**.

Enter the start and end dates of your current GDC five-year CPD cycle. This allows the CPD Tracker to show how many hours you have completed and how many remain across the full cycle.

If you are unsure of your cycle dates, log in to the [GDC website](https://www.gdc-uk.org) — your cycle start date is shown in your account.

### 3. Set Your Annual UOA Requirement

In **Settings**, find **UOA Target**.

Enter your annual UOA (Units of Orthodontic Activity) target as set out in your NHS contract. This figure is used to calculate your progress in the UOA Tracker view.

If you work at more than one NHS practice, enter the combined annual target.

---

## Your Monthly Workflow

Once set up, OrthoTrack is designed to take around 15–30 minutes per month to keep up to date.

The full step-by-step process is in the [Monthly Workflow guide](monthly-workflow.md). In summary:

1. Update patient records (Ortho NHS and Ortho Private views)
2. Enter your monthly income totals (Monthly Input)
3. Log any new expenses (Expense Log)
4. Log CPD and travel if applicable
5. Enter your NHS pension deduction from your payslip
6. Review the Dashboard

---

## Understanding the P&L

The **P&L view** (Profit and Loss) gives you a monthly and cumulative view of your finances as a self-employed associate. Here is what each line means in plain English:

| Term | What it means for you |
|------|----------------------|
| **Turnover** | Your total gross income — NHS income, private fees, and any locum work, before any deductions |
| **Cost of Sales** | Direct costs tied to earning that income — primarily lab fees and materials. If the practice deducts these from your gross, they appear here |
| **Gross Profit** | Turnover minus Cost of Sales. This is what you actually earned from clinical work after direct costs |
| **Overheads** | Your business running costs — professional indemnity, GDC registration, CPD courses, travel, equipment, accountancy fees |
| **Net Profit** | Gross Profit minus Overheads. This is your taxable profit — the figure your accountant and HMRC will use |

Your net profit is the most important number in the app. It is what drives your tax estimate.

---

## CPD Tracker

The CPD Tracker helps you stay on top of your GDC continuing professional development requirements.

**How to log CPD:**

1. Go to **CPD Tracker**
2. Click **Add Entry**
3. Fill in the date, activity title, provider, number of hours, and the GDC learning outcome

**GDC learning outcomes — what they mean:**

| Outcome | What it covers |
|---------|---------------|
| **A** | Effective communication with patients, the dental team, and others |
| **B** | Effective management of yourself, your business, and your team |
| **C** | Maintenance and development of knowledge and skill |
| **D** | Maintenance of patient safety and clinical effectiveness |

You can also link CPD entries to a **PDP (Personal Development Plan) goal**. This is optional, but it helps you demonstrate to the GDC that your CPD is relevant and planned.

**Evidence**: OrthoTrack reminds you to note where your evidence is held (e.g. certificate saved in Google Drive, folder on desktop). The GDC may audit your CPD, so keeping evidence is important.

---

## NHS Pension Checker

As an NHS associate, a portion of your NHS earnings is deducted as **superannuation** — your contribution to the NHS Pension Scheme. This is calculated as a percentage of your **pensionable pay**.

**What superannuation is**: It is not a fee or a tax. It is your pension contribution, which builds up your NHS Pension entitlement. The rate you pay depends on your earnings tier.

**How to use the NHS Pension Checker:**

1. Find your NHS payslip for the month
2. Note your **pensionable pay** (your gross NHS income before deductions) and the **superannuation amount** actually deducted
3. Go to **NHS Pension** in OrthoTrack
4. Enter both figures

OrthoTrack will calculate what the deduction *should* be based on the current NHS Pension contribution tiers, and compare it to what was actually deducted.

**Traffic lights:**

- **Green** — the deduction matches what is expected. No action needed.
- **Amber** — minor discrepancy. Worth noting; check next month.
- **Red** — significant discrepancy. Contact your practice manager or the NHS Pension helpline to investigate.

---

## UOA Tracker

**UOAs (Units of Orthodontic Activity)** are the measure used by NHS England to value orthodontic treatment. Your contract specifies how many UOAs you are expected to deliver each year.

**How to read the UOA Tracker:**

- The tracker shows your UOAs delivered each month alongside your annual target
- A progress bar shows how far through your contract year you are and how many UOAs you have completed
- If your rate is behind target, the tracker will flag this so you can plan accordingly

Falling significantly below target can trigger a clawback from NHS England, so it is worth monitoring this monthly rather than only at year-end.

---

## Tax Calculator

The Tax Calculator uses your P&L figures to estimate:

- Your income tax liability (based on current tax year rates and your personal allowance)
- Your Class 4 National Insurance contributions
- A recommended amount to set aside each month

**Important**: These are **estimates only**. OrthoTrack does not know your full financial picture — other income sources, pension contributions you make personally, tax reliefs you are entitled to, or prior year adjustments. Always forward your quarterly figures to your accountant before making any payments to HMRC.

---

## Making Tax Digital

**Making Tax Digital for Income Tax Self Assessment (MTD ITSA)** is a government requirement for self-employed people to report income to HMRC quarterly using approved software, rather than through a single annual self-assessment return.

**When it applies**: MTD ITSA applies to you if your self-employed income is above £10,000 per year. From April 2026, quarterly digital reporting will be mandatory for most associates.

**What OrthoTrack does**: Once connected to HMRC, the Tax Calculator view can submit your quarterly income and expense summary directly to HMRC at the end of each quarter.

**To get connected**: You will need to register OrthoTrack with HMRC's Developer Hub. This is a one-time process. Full instructions are in the [HMRC Registration guide](hmrc-registration.md).

---

## Troubleshooting

**The figures look wrong**

1. Go to **Settings** and check that your practice percentages are correct. A wrong NHS % is the most common cause of incorrect income calculations.
2. Check the Monthly Input view for the relevant month — make sure gross income figures have been entered correctly.
3. If you have recently changed browsers or devices, your data will not have carried over (data is stored locally in each browser).

**I can't see my data on a different device**

OrthoTrack stores data in your browser's local storage. Data entered on your work laptop will not appear on your home computer, and vice versa. Use **Settings → Export All Data** to download a backup file, and **Settings → Import Data** to load it on another device.

**I accidentally deleted something**

OrthoTrack does not have an undo function. If you export your data regularly (quarterly at minimum), you can restore from a backup via Settings → Import Data.

**The app seems slow or something is not loading**

Try a hard refresh: press `Ctrl + Shift + R` (Windows) or `Cmd + Shift + R` (Mac). If the problem persists, clear your browser cache for the app's URL and reload.
