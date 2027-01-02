-- 포스 화면 인식(2027-01-02 사용자): 포스기 프로그램(ilpum-pos.exe)이 본 "사용 중인 자리 번호"만 기록. 금액·메뉴·사진은 안 받음.
-- 연결 코드는 NEW 예약 관리 "포스 연결"에서 만들고 서버에는 해시만 둠(sch_items cfg 'poskey' {h:[sha256…]}). 이 함수로는 아무것도 읽을 수 없음.
-- cfg 'pos' = {at, f:{층:{at, t:{번호:[앉은 때ms, 대략이면 1]}, c:{번호:[앉은 때, 비운 때, 대략]}}}}
create or replace function public.pos_in(k text, f text, t text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare sid uuid; ms bigint := (extract(epoch from now()) * 1000)::bigint; hx text; cur jsonb; fl jsonb; ot jsonb; oc jsonb; nt jsonb := '{}'; nc jsonb := '{}'; ap int; x text; v jsonb;
begin
  if length(coalesce(pos_in.k, '')) < 32 or length(pos_in.k) > 100 then return 'no'; end if;
  hx := encode(sha256(convert_to(pos_in.k, 'UTF8')), 'hex');
  select i.store_id into sid from public.sch_items i
    where i.kind = 'cfg' and i.id = 'poskey' and i.deleted = false and jsonb_typeof(i.data->'h') = 'array' and i.data->'h' ? hx limit 1;
  if sid is null then return 'no'; end if;
  if pos_in.f is null then return 'ok'; end if;                        -- 연결 확인만
  if pos_in.f !~ '^[A-Za-z0-9_-]{1,20}$' or coalesce(array_length(pos_in.t, 1), 0) > 80 then return 'bad'; end if;
  insert into public.sch_items (store_id, kind, id, data) values (sid, 'cfg', 'pos', '{"f":{}}'::jsonb) on conflict (store_id, kind, id) do nothing;
  select i.data into cur from public.sch_items i where i.store_id = sid and i.kind = 'cfg' and i.id = 'pos' for update;
  if jsonb_typeof(cur->'f') is distinct from 'object' then cur := '{"f":{}}'::jsonb; end if;
  fl := cur->'f'->pos_in.f; ot := coalesce(fl->'t', '{}'::jsonb); oc := coalesce(fl->'c', '{}'::jsonb);
  ap := case when fl is null or ms - coalesce((fl->>'at')::bigint, 0) > 600000 then 1 else 0 end;    -- 한동안 못 본 층이면 앉은 때는 대략
  foreach x in array coalesce(pos_in.t, '{}'::text[]) loop
    continue when x is null or x !~ '^(\d{1,2}|R\d{1,2}(-\d{1,2})?)$';
    if ot ? x then nt := nt || jsonb_build_object(x, ot->x);
    elsif oc ? x and ms - (oc->x->>1)::bigint < 120000 then nt := nt || jsonb_build_object(x, jsonb_build_array(oc->x->0, oc->x->2));   -- 2분 안에 다시 차면 같은 손님
    else nt := nt || jsonb_build_object(x, jsonb_build_array(ms, ap)); end if;
  end loop;
  for x, v in select * from jsonb_each(oc) loop
    if not nt ? x and ms - (v->>1)::bigint < 21600000 then nc := nc || jsonb_build_object(x, v); end if;
  end loop;
  for x, v in select * from jsonb_each(ot) loop
    if not nt ? x then nc := nc || jsonb_build_object(x, jsonb_build_array(v->0, ms, v->1)); end if;
  end loop;
  update public.sch_items i set deleted = false, data = jsonb_build_object('at', ms, 'f', (cur->'f') || jsonb_build_object(pos_in.f, jsonb_build_object('at', ms, 't', nt, 'c', nc)))
    where i.store_id = sid and i.kind = 'cfg' and i.id = 'pos';
  return 'ok';
end $$;
revoke all on function public.pos_in(text, text, text[]) from public;
grant execute on function public.pos_in(text, text, text[]) to anon, authenticated;
notify pgrst, 'reload schema';
