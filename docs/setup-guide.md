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

Repeat for each practice you work at (up to 3).

### 2. Set Your Bracket Fees

Still in **Settings**, find **Bracket Fees (Materials)**.

Click **Add Bracket Fee** and enter:

- **Material** — Metal or Ceramic
- **Cost per arch** — the fee charged per arch
- **Effective from** — the date this fee applies from
- **Effective to** — leave blank if this is the current fee

If your bracket fees change over time (e.g. a price increase in April), add a new entry with the new date. OrthoTrack automatically uses the correct fee based on each patient's treatment date.

### 3. Set Your GDC CPD Cycle Dates

In **Settings**, find **CPD Cycle**.

Enter the start and end dates of your current GDC five-year CPD cycle. This allows the CPD Tracker to show how many hours you have completed and how many remain across the full cycle.

If you are unsure of your cycle dates, log in to the [GDC website](https://www.gdc-uk.org) — your cycle start date is shown in your account.

### 4. Set Your Annual UOA Requirement

In **Settings**, find **UOA Target**.

Enter your annual UOA (Units of Orthodontic Activity) target as set out in your NHS contract. This figure is used to calculate your progress in the UOA Tracker view.

If you work at more than one NHS practice, enter the combined annual target.

### 5. Set Your UOA Rate(s)

Go to **UOA Tracker** and find the **Rate History** section.

Click **Add Rate** and enter your £ per UOA and the date it applies from. If your rate changes (e.g. annual contract renegotiation), add a new entry — OrthoTrack automatically uses the correct rate based on date.

### 6. Set Your Private Income Goal (Optional)

In **Settings**, find **Private Income Goal**.

Enter your annual private income target. The Dashboard and Ortho Private views will show your progress towards this goal throughout the year.

### 7. Choose Your Accounting Method

In **Settings**, find **Accounting Method**.

Choose between:

- **Cash Basis** (recommended for most associates) — records income when you receive it and expenses when you pay them
- **Accrual Basis** — records income when you earn it (work done) and expenses when incurred, regardless of when cash changes hands

If you are unsure, use Cash Basis — this is what most self-employed dentists use and what HMRC expects by default for MTD.

---

## Your Monthly Workflow

Once set up, OrthoTrack is designed to take around 15–30 minutes per month to keep up to date.

The full step-by-step process is in the [Monthly Workflow guide](monthly-workflow.md). In summary:

1. Update patient records (Ortho NHS and Ortho Private views)
2. Check your NHS payslip against the Payslip tab
3. Enter your monthly income totals (Monthly Input)
4. Log any new expenses or subscriptions
5. Log CPD and travel if applicable
6. Enter your NHS pension deduction from your payslip
7. Review the Dashboard and check any alerts

---

## Understanding the P&L

The **P&L view** (Profit and Loss) gives you a monthly and cumulative view of your finances as a self-employed associate. Here is what each line means in plain English:

| Term | What it means for you |
|------|----------------------|
| **Turnover** | Your total gross income — NHS income, private fees, and any locum work, before any deductions |
| **Cost of Sales** | Direct costs tied to earning that income — primarily lab fees and materials. If the practice deducts these from your gross, they appear here |
| **Gross Profit** | Turnover minus Cost of Sales. This is what you actually earned from clinical work after direct costs |
| **Overheads** | Your business running costs — professional indemnity, GDC registration, CPD courses, travel, equipment, accountancy fees, subscriptions |
| **Net Profit** | Gross Profit minus Overheads. This is your taxable profit — the figure your accountant and HMRC will use |

Your net profit is the most important number in the app. It is what drives your tax estimate.

### Cash vs Accrual

The P&L view has a toggle at the top: **Cash Basis** or **Accrual Basis**. When using accrual, an additional section shows:

- **Income Earned** — the value of work you did this period
- **Income Received** — the cash you actually received
- **Variance** — the difference between the two

This helps you understand the gap between what you have earned and what you have been paid, which is particularly useful for private work where patients pay in instalments.

### Year-on-Year Comparison

Below the P&L statement, a comparison table shows your figures against the same period last year. Improvements are shown in green, declines in red. This is useful for spotting trends and for discussions with your accountant.

### PDF Report

Click **Download PDF Report** to generate a professional, accountant-ready PDF of your P&L. This includes:

- Full P&L statement with all line items
- NHS and private income breakdowns
- Expense summary by category
- Year-on-year comparison
- Estimated tax liability

You can send this directly to your accountant each month or quarter.

---

## Ortho NHS — Payslip Reconstruction

The Ortho NHS view has two tabs:

### Patient Records Tab
Track each NHS patient with structured lab fee inputs:

- **Study model fees** (start and end)
- **Appliance fees** by type
- **Retainer fees** by type
- **Bracket fees** — select Metal or Ceramic, and the cost per arch is automatically filled from your bracket fee settings based on the treatment date

### Monthly Payslip Tab
Reconstructs your NHS payslip using a credit/debit model:

**Credits**: UOA value, withholding repayment, other credits
**Debits**: Practice expenses (default 55%), materials, lab fees, overpayment, superannuation, ERRBO, added benefits

This lets you verify that your payslip matches what you expect. If the calculated total does not match your actual payslip, you know something needs investigating.

---

## Ortho Private — Instalment Tracking

When adding a private patient, choose the payment type:

### Full Payment
Enter the total fee. Net payable is calculated immediately.

### Instalments
Enter the deposit, monthly instalment amount, duration, and start date. OrthoTrack then:

- **Generates a payment schedule** showing what is expected each month
- **Tracks payments received** — tick the box each month when payment arrives
- **Flags missed or late payments** automatically
- **Shows a reliability score** per patient (0–100) based on their payment history
- **Shows outstanding balances** with a progress bar

### Practice Payment Behaviour
Choose whether the practice is paid 50% upfront as the patient pays, or the payment is spread across the instalment plan. This affects your net income timing.

### Bad Debt & Write-Offs
If a patient stops paying, record the bad debt and write-off amounts. The Dashboard shows your total lost income so you can monitor this over time.

### Private Income Goal
Set an annual private income goal in Settings. The Ortho Private view and Dashboard show your progress throughout the year.

---

## Expenses & Subscriptions

All expenses are tracked centrally — they are not linked to a specific practice. This matches how HMRC treats self-employed expenses.

### Expense Log
For one-off or irregular expenses: courses, equipment, accountancy fees, indemnity, etc.

### Subscriptions Tab
For recurring professional subscriptions with structured categories:

- **GDC** registration
- **RCS**, **BOS**, **ICO**, **DBS** membership
- **Other** (journals, software, etc.)

Each subscription has an amount and due date. Tick when paid. The total feeds into your P&L overheads automatically.

---

## Travel & Courses

Travel is now organised by **course or event**. For each course or conference:

1. Create the course (name, location, registration fee)
2. Add individual travel and subsistence entries under it

### Tax Deductibility

OrthoTrack highlights whether each travel entry is likely tax-deductible:

- **Green — Tax Deductible**: Entries linked to a CPD course are automatically marked as deductible
- **Amber — Check Deductibility**: Entries not linked to CPD — confirm they are for professional development
- **Red — Not Deductible**: Travel on dates outside the course dates (e.g. extending a trip for personal reasons)

### Reimbursement Tracking

If you pay for travel with a personal card (e.g. Amex), OrthoTrack flags it as "Reimbursement Required" so you remember to claim it back from the business account.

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
- The **Rate History** section shows your £ per UOA over time — add new rates when your contract terms change

Falling significantly below target can trigger a clawback from NHS England, so it is worth monitoring this monthly rather than only at year-end.

---

## Dashboard

The Dashboard is a read-only summary — you do not enter any data here. It shows:

### Key Figures
- Monthly and annual earnings
- Net income (profit after all expenses)
- Private income vs your goal
- UOA progress and CPD hours
- Outstanding private balances
- NHS pension status

### Alerts
The Dashboard shows coloured alerts when something needs your attention:

- **Missed instalments** (red) — private patients who have missed payments
- **UOA target at risk** (amber) — your UOA run rate is below what is needed to meet your annual target
- **Reimbursements pending** (amber) — personal expenses that need to be claimed back
- **Pension mismatch** (red) — your NHS pension deduction does not match expectations

### Charts
- Monthly income trend (NHS vs private)
- Income forecast for the next 3 months
- Year-on-year comparison (this year vs last year)
- Practice performance breakdown (if multiple practices)

### Financial Summary
- Estimated tax owed
- Bad debt and write-off totals
- Forecast end-of-year income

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
2. Check that your bracket fees are set correctly with the right dates.
3. Check the Monthly Input view for the relevant month — make sure gross income figures have been entered correctly.
4. If you have recently changed browsers or devices, your data will not have carried over (data is stored locally in each browser).

**I can't see my data on a different device**

OrthoTrack stores data in your browser's local storage. Data entered on your work laptop will not appear on your home computer, and vice versa. Use **Settings → Export All Data** to download a backup file, and **Settings → Import Data** to load it on another device.

**I accidentally deleted something**

OrthoTrack does not have an undo function. If you export your data regularly (quarterly at minimum), you can restore from a backup via Settings → Import Data.

**The app seems slow or something is not loading**

Try a hard refresh: press `Ctrl + Shift + R` (Windows) or `Cmd + Shift + R` (Mac). If the problem persists, clear your browser cache for the app's URL and reload.

**Dashboard alerts are showing that I haven't seen before**

Alerts are generated automatically based on your data. Check the specific alert — it will tell you what needs attention (e.g. missed instalment, UOA pace, pension mismatch). Each alert links to the relevant view where you can investigate.
