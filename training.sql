create function public.vitalis_training_day(p_day date,p_minutes integer default null,p_expected integer default null)
returns integer language plpgsql security invoker set search_path='' as $$
declare
 uid uuid:=auth.uid(); w public.taskring_workspace%rowtype; k text; prior integer; entry jsonb;
begin
 if uid is null or p_day is null or p_day<date '1900-01-01' or p_day>((now() at time zone 'Asia/Tokyo')-interval '4 hours')::date
    or p_minutes not between 0 and 1440 then raise exception 'Invalid training day';end if;
 k:='taskring_github_v2_'||to_char(date_trunc('week',p_day::timestamp),'YYYY-MM-DD')||'_vitalis_minutes_'||to_char(p_day,'YYYY-MM-DD');
 select * into strict w from public.taskring_workspace where user_id=uid for update;
 prior:=coalesce((w.execution#>>array['state_meta',k,'minutes'])::integer,0);
 if p_minutes is null or p_minutes=prior then return prior;end if;
 if prior is distinct from p_expected then raise sqlstate 'PT409' using message='Training day changed';end if;
 entry:=jsonb_build_object('value',case when p_minutes=0 then '0' else '1' end,'minutes',p_minutes,'deviceId','vitalis-web',
 'updatedAt',to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 perform public.save_taskring_execution_delta(w.state_revision,jsonb_build_object(k,entry),null,null);
 if not exists(select from public.taskring_execution_records where user_id=uid and state_key=k and record=entry) then
  raise exception 'Training record mismatch';end if;
 return p_minutes;
end $$;
revoke all on function public.vitalis_training_day(date,integer,integer) from public,anon;
grant execute on function public.vitalis_training_day(date,integer,integer) to authenticated;
