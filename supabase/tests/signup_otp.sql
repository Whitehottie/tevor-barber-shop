-- Run against a test DB with the migration applied. Rolls back the test data.
begin;
do $$
declare
  addr text := gen_random_uuid()::text;
  id1 uuid := gen_random_uuid();
  id2 uuid := gen_random_uuid();
  result jsonb;
begin
  assert not has_function_privilege('anon','public.signup_consume(text,uuid,text)','execute');
  assert not has_function_privilege('authenticated','public.signup_issue(text,uuid,text)','execute');
  assert has_function_privilege('service_role','public.signup_consume(text,uuid,text)','execute');
  assert public.signup_issue(addr,id1,'correct') = 0;
  assert public.signup_issue(addr,id2,'other') between 59 and 60;
  for i in 1..5 loop
    result := public.signup_consume(addr,id1,'wrong');
    assert result->>'status' = (case when i = 5 then 'locked' else 'incorrect' end);
    assert (result->>'remaining')::int = 5-i;
  end loop;
  assert public.signup_consume(addr,id1,'correct')->>'status' = 'locked';
  update signup_private.codes set sent_at = now() - interval '61 seconds' where address_key = addr;
  assert public.signup_issue(addr,id2,'other') = 0;
  assert public.signup_consume(addr,id1,'correct')->>'status' = 'expired';
  assert public.signup_consume(addr,id2,'other')->>'status' = 'verified';
  assert public.signup_consume(addr,id2,'other')->>'status' = 'expired';
  update signup_private.codes set sent_at = now() - interval '61 seconds' where address_key = addr;
  assert public.signup_issue(addr,id1,'correct') = 0;
  update signup_private.codes set sent_at = now() - interval '5 minutes' where address_key = addr;
  assert public.signup_consume(addr,id1,'correct')->>'status' = 'expired';
  assert public.signup_issue(addr,id2,'other') = 0;
  perform public.signup_revoke(addr,id2);
  assert public.signup_consume(addr,id2,'other')->>'status' = 'expired';
  for i in 1..30 loop
    assert public.signup_allow_send(addr);
  end loop;
  assert not public.signup_allow_send(addr);
end;
$$;
rollback;
