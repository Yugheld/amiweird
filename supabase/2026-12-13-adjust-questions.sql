-- Adjust starting guesses and reword the cheating questions (2026-12-13).
-- Only shifts the made-up starting numbers; real votes are kept.

-- "pretend to be happy": 80/20 -> 65/35
update public.questions set yes_count = greatest(yes_count - 15, 0), no_count = no_count + 15
 where question_text = 'Do you pretend to be happy for others when you''re not?';

-- "judge by looks": 75/25 -> 70/30
update public.questions set yes_count = greatest(yes_count - 5, 0), no_count = no_count + 5
 where question_text = 'Do you judge people by their looks?';

-- "faking your personality": 55/45 -> 40/60
update public.questions set yes_count = greatest(yes_count - 15, 0), no_count = no_count + 15
 where question_text = 'Do you feel like you''re faking your personality?';

-- clarify cheating = on a partner
update public.questions set question_text = 'Have you ever cheated on a partner?'
 where question_text = 'Have you ever cheated?';
update public.questions set question_text = 'Have you thought about cheating on a partner?'
 where question_text = 'Have you thought about cheating?';

-- show the result
select question_text, yes_count, no_count from public.questions
 where question_text in (
   'Do you pretend to be happy for others when you''re not?',
   'Do you judge people by their looks?',
   'Do you feel like you''re faking your personality?',
   'Have you ever cheated on a partner?',
   'Have you thought about cheating on a partner?');
