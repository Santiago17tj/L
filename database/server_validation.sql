alter table public.nexo_people add constraint people_email_format check(email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');
alter table public.nexo_people add constraint people_phone_format check(phone ~ '^[+0-9() .-]{7,35}$');
alter table public.nexo_people add constraint people_consent_date check((consent_at at time zone 'America/Bogota')::date <= (now() at time zone 'America/Bogota')::date and consent_at >= '1900-01-01'::timestamptz);

alter table public.nexo_people add constraint people_phone_digits check(length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15);
