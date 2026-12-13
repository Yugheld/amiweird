-- ============================================================
-- Am I Weird — Supabase setup
-- Paste this whole file into Supabase > SQL Editor > New query, then click "Run".
-- Safe to run more than once.
-- ============================================================

-- 1. The questions table
create table if not exists public.questions (
  id            uuid primary key default gen_random_uuid(),
  question_text text not null unique,
  yes_count     integer not null default 0 check (yes_count >= 0),
  no_count      integer not null default 0 check (no_count >= 0),
  created_at    timestamptz not null default now()
);

-- 2. Security: anyone can READ questions, but nobody can edit the table directly.
alter table public.questions enable row level security;
grant select on public.questions to anon, authenticated;

drop policy if exists "Anyone can read questions" on public.questions;
create policy "Anyone can read questions"
  on public.questions for select
  to anon, authenticated
  using (true);

-- 3. Voting goes through this function, which can only add 1 to a count.
--    Returns the updated counts so the app can show fresh percentages.
create or replace function public.vote(q_id uuid, answer boolean)
returns table (yes_count integer, no_count integer)
language sql
security definer
set search_path = public
as $$
  update public.questions q
     set yes_count = q.yes_count + case when answer then 1 else 0 end,
         no_count  = q.no_count  + case when answer then 0 else 1 end
   where q.id = q_id
  returning q.yes_count, q.no_count;
$$;

revoke all on function public.vote(uuid, boolean) from public;
grant execute on function public.vote(uuid, boolean) to anon, authenticated;

-- 4. Seed questions (skipped if a question already exists)
insert into public.questions (question_text, yes_count, no_count) values
  ('Does someone''s body count decide whether you''d date them?', 55, 45),
  ('Do you pee in the shower?', 70, 30),
  ('Do you sleep with socks on?', 20, 80),
  ('Do you eat the pizza crust?', 60, 40),
  ('Do you chew ice?', 35, 65),
  ('Do you eat food that fell on the floor?', 65, 35),
  ('Do you poop in public bathrooms?', 50, 50),
  ('Do you read the terms and conditions?', 5, 95),
  ('Do you pour milk before cereal?', 15, 85),
  ('Do you pick your nose?', 85, 15),
  ('Do you mumble aloud songs you don''t know?', 75, 25),
  ('Do you pee sitting down?', 40, 60),
  ('Have you ever had dark thoughts that made you worry?', 85, 15),
  ('Have you ever looked through your partner''s phone?', 60, 40),
  ('Do you compare yourself to people doing better than you?', 85, 15),
  ('Have you ever faked an orgasm?', 55, 45),
  ('Do you have a favorite parent?', 50, 50),
  ('Do you lie about how much you make?', 45, 55),
  ('Do you lie on your resume?', 60, 40),
  ('Do you feel bitter when you see friends succeed?', 40, 60),
  ('Do you feel like you''re falling behind in life?', 70, 30),
  ('Do you masturbate daily?', 35, 65),
  ('Have you stayed with someone just to not be alone?', 55, 45),
  ('Do you check your ex''s social media?', 70, 30),
  ('Have you felt nothing at a funeral?', 30, 70),
  ('Do you secretly think you''re smarter than most people?', 70, 30),
  ('Do you pretend to be happy for others when you''re not?', 65, 35),
  ('Do you delete messages so your partner won''t see them?', 35, 65),
  ('Have you ever cheated on a partner?', 25, 75),
  ('Have you thought about cheating on a partner?', 45, 55),
  ('Do you feel like you''re faking your personality?', 40, 60),
  ('Have you ever cried after sex?', 30, 70),
  ('Do you judge people by their looks?', 70, 30)
on conflict (question_text) do nothing;
