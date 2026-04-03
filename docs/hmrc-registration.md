# HMRC Developer Registration — Step-by-Step Guide

This guide explains how to connect OrthoTrack to HMRC so you can submit Making Tax Digital (MTD) quarterly returns directly from the app. You only need to do this once.

If you only want to track your income and expenses without submitting to HMRC, you can skip this guide entirely.

---

## What This Is For

HMRC requires approved software to connect to their systems via a secure process called **OAuth 2.0**. To use this, OrthoTrack needs a unique identifier — called a **Client ID** — that tells HMRC which application is connecting.

The process involves:
1. Creating a free account on the HMRC Developer Hub
2. Registering OrthoTrack as an application
3. Copying your Client ID into OrthoTrack's Settings
4. Testing in sandbox mode before going live

This sounds technical, but the steps below walk you through it one at a time. No programming is required.

---

## Step 1: Create an HMRC Developer Account

1. Go to [developer.service.hmrc.gov.uk](https://developer.service.hmrc.gov.uk)
2. Click **Register** in the top-right corner
3. Enter your name, email address, and choose a password
4. Verify your email address by clicking the link HMRC sends you
5. Log in to the Developer Hub

> This is a separate account from your Government Gateway / personal tax account. You are creating a developer account to register software, not to file your tax return.

---

## Step 2: Create an Application

Once logged in to the Developer Hub:

1. Click **Applications** in the top navigation bar
2. Click **Add an application**
3. Fill in the form:
   - **Application name**: OrthoTrack (or any name you will recognise)
   - **Application description**: Orthodontic associate earnings tracker for MTD ITSA submissions
   - **Privacy policy URL**: You can leave this blank for a personal application
   - **Terms and conditions URL**: Leave blank
4. Under **Credentials**, select **Sandbox** first. You will switch to Production later once you have tested everything.
5. Under **Subscriptions / API scopes**, select:
   - `read:self-assessment`
   - `write:self-assessment`
6. Under **Redirect URIs**, click **Add a redirect URI** and enter your OrthoTrack app URL followed by `/hmrc-callback`. For example:
   - If your app is at `https://my-orthotrack.netlify.app`, enter: `https://my-orthotrack.netlify.app/hmrc-callback`
   - If running locally: `http://localhost:5173/hmrc-callback`
7. Click **Create**

---

## Step 3: Get Your Client ID

After creating the application, HMRC will show you your **Client ID** (sometimes called a Client Key).

1. Copy the Client ID — it will be a long string of letters and numbers
2. Open OrthoTrack and go to **Settings → HMRC Settings**
3. Paste your Client ID into the **Client ID** field
4. Make sure the **Environment** is set to **Sandbox** for now
5. Click **Save**

> Keep your Client ID private. Do not share it, email it, or post it publicly. Anyone with your Client ID could connect their software to HMRC in your name.

---

## Step 4: Testing in Sandbox

HMRC's sandbox environment lets you make test submissions using dummy data, with no effect on your real tax record.

1. In OrthoTrack Settings, confirm **Environment** is set to **Sandbox**
2. Go to **Tax Calculator → MTD Submission**
3. Click **Connect to HMRC**
4. A browser window will open asking you to log in with your **HMRC sandbox test credentials** (these are different from your real Government Gateway login — HMRC provides test accounts for developers; see the Developer Hub under **Test Users** to create one)
5. Once connected, select the current quarter and click **Preview Submission**
6. Review the figures, then click **Submit to HMRC (Sandbox)**
7. You should see a confirmation message. If you see an error, check that your Redirect URI in Step 2 exactly matches the URL you are accessing OrthoTrack from

Once sandbox submission is working correctly, you are ready to go live.

---

## Step 5: Going Live (Production)

Switching to Production means your submissions will go to the real HMRC system and count towards your MTD obligations.

### Request Production Credentials

1. Log back in to the [Developer Hub](https://developer.service.hmrc.gov.uk)
2. Go to **Applications** and click on your OrthoTrack application
3. Click **Request production credentials** (or **Get production access**)
4. HMRC will ask a few questions about how the application is used and who it is for — answer honestly as a personal-use application
5. Submit the request

HMRC typically takes **5–10 business days** to review and approve production access.

### Switch OrthoTrack to Production

Once HMRC approves your request:

1. Return to the Developer Hub → your application → **Production credentials**
2. Copy your **Production Client ID** (this will be different from your sandbox ID)
3. In OrthoTrack → **Settings → HMRC Settings**:
   - Paste your Production Client ID
   - Switch the **Environment** toggle from **Sandbox** to **Production**
4. Click **Save**
5. Go to Tax Calculator → MTD Submission → **Connect to HMRC**
6. This time, log in with your real **Government Gateway credentials** (your personal tax account login)

You are now connected to the live HMRC system.

---

## MTD Quarterly Submission Deadlines

You must submit four quarterly returns per tax year. Missing a deadline may result in penalty points from HMRC.

| Quarter | Period | Submission Deadline |
|---------|--------|---------------------|
| Q1 | 6 April – 5 July | **5 August** |
| Q2 | 6 July – 5 October | **5 November** |
| Q3 | 6 October – 5 January | **5 February** |
| Q4 | 6 January – 5 April | **5 May** |

> The quarterly return covers income and expenses only. The **End of Period Statement** (a final annual summary) and your **Self Assessment return** are submitted separately, as normal, after the tax year ends.

Setting a recurring calendar reminder on the 1st of August, November, February, and May will give you a few days' buffer before each deadline.

---

## Important Notes

- MTD ITSA applies to self-employed individuals with gross income above £10,000 per year. If your income is below this threshold, you are not currently required to use MTD, but you may still do so voluntarily.
- Mandatory MTD ITSA begins in **April 2026** for most self-employed people. Check HMRC's website for the latest implementation dates.
- OrthoTrack's tax estimates are a guide only. **Always have your accountant review your figures before final submission**, particularly in your first year of MTD.
- If your accountant uses their own MTD software, you do not need to submit through OrthoTrack — you can export your figures from Settings → Export All Data and share them with your accountant.

For further information, see [HMRC's MTD for Income Tax guidance](https://www.gov.uk/guidance/sign-up-your-business-for-making-tax-digital-for-income-tax).
