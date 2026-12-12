# Am I Weird?

**▶ Live: https://amiweird-mu.vercel.app/**

Answer yes/no questions, then see what % of people answered the same way: normal or weird mfer.

Plain HTML/CSS/JS with no build step. Data is stored in Supabase and the site is hosted on Vercel.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `style.css` | The look (dark mode, mobile-first) |
| `app.js` | The logic: random questions, voting, results, sharing |
| `config.js` | **Where you paste your Supabase details** |
| `supabase/setup.sql` | Creates the database table and adds the 33 starter questions |

## Try it right now (no setup)

Double-click `index.html`. With `config.js` still blank, the app runs in **demo mode**: it works fully, but votes are only saved on your own device.

## Go live (about 10 minutes)

### 1. Database (Supabase)
1. Sign up at https://supabase.com and click **New project** (the free tier is fine).
2. When it's ready, open **SQL Editor** → **New query**, paste everything from `supabase/setup.sql`, and click **Run**. This creates the table and adds the questions.
3. Go to **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `config.js`:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```
   The anon key is safe to make public. It can only read questions and add a vote.

### 2. Website (Vercel)
- **Easiest:** push this folder to GitHub, then on https://vercel.com click **Add New → Project**, pick the repo, and click **Deploy**. Leave all settings at their defaults.
- **Or, without GitHub:** run `npx vercel` in this folder and follow the prompts.

## Adding more questions later
In Supabase, open **Table Editor → questions → Insert row** and type the question. Leave the counts at 0, or set starting numbers.

Share text works best for questions that start with "Do you…", "Have you…" or "Have you ever…" (for example, "70% of people pee in the shower"). Questions worded any other way get a generic "X% of people said Yes to '…'" message.

## How it works
- All questions load once at startup, so moving between questions is instant.
- When you answer, results show immediately, then quietly update with the live numbers from the database.
- Questions you've already answered are remembered on your device, so you won't see them again. When you've answered them all, you get a summary and can start over.
- Votes go through a small database function (`vote`) that can only add 1. Nobody can edit or delete counts from the website.
- Share creates an image card in the browser (1080×1350, Instagram's portrait size) showing the question, your answer, your verdict and the percentages. On phones, **Share image** sends it through the phone's own share menu (Instagram Stories, TikTok, WhatsApp, iMessage…). **Save image** downloads it, and **Copy text** copies a one-line text version with a link.
- The address at the bottom of the image is filled in from wherever the site is hosted, e.g. `amiweird.vercel.app`.
