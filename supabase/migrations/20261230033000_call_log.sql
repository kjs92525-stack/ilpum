-- 가게 비서 "최근 통화": 가게 폰 MacroDroid 가 전화 온 번호를 보내면 매장별로 최근 30개(3일)만 기억 (2026-12-30 사용자)
-- 비밀 값은 앱에서 "연결하기"를 누를 때 만들어 sch_items cfg 'callhook' 에 둠(저장소에는 없음). 값이 맞아야만 기록되고, 이 함수로는 아무것도 읽을 수 없음.
create or replace function public.call_in(k text, n text) returns text
language plpgsql security definer set search_path = '' as $$
declare sid uuid; num text; ms bigint := (extract(epoch from now()) * 1000)::bigint; cur jsonb; nxt jsonb;
begin
  if length(coalesce(call_in.k, '')) < 24 then return 'no'; end if;
  select i.store_id into sid from public.sch_items i
    where i.kind = 'cfg' and i.id = 'callhook' and i.deleted = false and i.data->>'k' = call_in.k limit 1;
  if sid is null then return 'no'; end if;
  num := regexp_replace(coalesce(call_in.n, ''), '\D', '', 'g');
  if num like '82%' then num := '0' || substr(num, 3); end if;
  if num !~ '^(0\d{8,11}|1\d{7})$' then return 'skip'; end if;   -- 발신번호 표시제한 등
  insert into public.sch_items (store_id, kind, id, data) values (sid, 'cfg', 'calls', '{"rows":[]}'::jsonb)
    on conflict (store_id, kind, id) do nothing;
  select i.data into cur from public.sch_items i where i.store_id = sid and i.kind = 'cfg' and i.id = 'calls' for update;
  if jsonb_typeof(cur->'rows') is distinct from 'array' then cur := '{"rows":[]}'::jsonb; end if;
  -- 같은 번호는 맨 위로 한 번만, 3일 지난 것은 버림
  select coalesce(jsonb_agg(r.v order by r.o), '[]'::jsonb) into nxt from (
    select e.v, e.o from jsonb_array_elements(cur->'rows') with ordinality e(v, o)
    where e.v->>'n' is distinct from num and coalesce((e.v->>'t')::bigint, 0) > ms - 259200000 order by e.o limit 29) r;
  update public.sch_items i set data = jsonb_build_object('rows', jsonb_build_array(jsonb_build_object('n', num, 't', ms)) || nxt), deleted = false
    where i.store_id = sid and i.kind = 'cfg' and i.id = 'calls';
  return 'ok';
end $$;
revoke all on function public.call_in(text, text) from public;
grant execute on function public.call_in(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
