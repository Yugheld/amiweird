# Am I Weird?

**Anonymous yes/no questions about everyday habits. Answer one and instantly see what percentage of people agree with you, then find out if you're normal or a weirdo.**

### ▶ [Try it live: amiweird-mu.vercel.app](https://amiweird-mu.vercel.app/)

![Question, result, and share screens](docs/screenshot.png)

## Features

- **One question at a time** with big, thumb-friendly Yes / No buttons
- **Instant results:** your verdict and animated percentage bars appear the moment you tap, then quietly update with live numbers from the database
- **Normal vs. weird verdict:** green if you're in the majority, purple if you're not, plus a running "% weird" score for the session
- **Shareable image cards:** Share generates a 1080×1350 image in the browser and sends it through the phone's native share sheet (Instagram Stories, WhatsApp, iMessage…), or saves or copies it on desktop
- **No repeats:** questions come in random order and the ones you've answered are remembered on your device, so nobody counts twice
- **Final weird score:** answer everything to get an overall "You're 39% weird" result with its own shareable card
- **No login, mobile-first, dark mode**

## How it's built

| | |
|---|---|
| **Frontend** | Plain HTML, CSS and JavaScript, with no framework and no build step, so the page loads instantly |
| **Database** | [Supabase](https://supabase.com) (Postgres), called directly through its REST API with no client library |
| **Hosting** | [Vercel](https://vercel.com), which redeploys automatically on every push to `main` |

Interesting bits:

- **Optimistic UI:** results render from cached counts right away. The real vote is sent in the background, and the bars correct themselves when the response arrives.
- **Tamper-resistant voting:** visitors can read the `questions` table but can't write to it. Votes go through a single Postgres function, `vote(q_id, answer)`, which can only add 1 to one count, so nobody can edit or reset the numbers from the browser. ([`supabase/setup.sql`](supabase/setup.sql))
- **Share images drawn on `<canvas>`:** text wrapping and auto-sizing keep long questions on the card, and there's no image server involved.
- **Natural share text:** questions are rewritten into statements, e.g. *"Do you check your ex's social media?"* → *"70% of people check their ex's social media."* That includes swapping pronouns and avoiding double negatives.

## Project structure

```
index.html          page markup
style.css           styles and animations
app.js              all app logic (questions, voting, results, share images)
config.js           Supabase URL + public key
supabase/setup.sql  table, security rules, vote function, seed questions
```

## Run your own copy

1. Create a free Supabase project and run [`supabase/setup.sql`](supabase/setup.sql) in its SQL Editor.
2. Put the project URL and publishable (anon) key in `config.js`.
3. Deploy the folder to Vercel or any static host, or just open `index.html`.

Leave `config.js` blank to run in **demo mode**, where votes are stored only in your browser.
