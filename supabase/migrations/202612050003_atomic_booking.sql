begin;
create or replace function public.formsetu_check_booking()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare question_id text; booking jsonb;
begin
  -- Every insert/update path shares the same lock, including trusted imports.
  perform 1 from public.forms where id=new.form_id for update;
  for question_id in select id::text from public.questions where form_id=new.form_id and type='slot_booking' loop
    booking := new.answers->question_id;
    if booking is not null and booking <> 'null'::jsonb and booking <> '""'::jsonb then
      if exists(select 1 from public.responses r where r.form_id=new.form_id and r.id<>new.id and r.answers->question_id=booking) then
        raise exception 'Booking unavailable' using errcode='23505';
      end if;
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.formsetu_check_booking() from public,anon,authenticated;
drop trigger if exists formsetu_booking_guard on public.responses;
create trigger formsetu_booking_guard before insert or update of answers,form_id on public.responses
for each row execute function public.formsetu_check_booking();
commit;
