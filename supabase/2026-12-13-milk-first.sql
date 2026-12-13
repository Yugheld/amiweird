-- "milk before cereal": 15/85 -> 20/80 (shifts seed only; real votes kept)
update public.questions set yes_count = yes_count + 5, no_count = greatest(no_count - 5, 0)
 where question_text = 'Do you pour milk before cereal?';

select question_text, yes_count, no_count from public.questions
 where question_text = 'Do you pour milk before cereal?';
