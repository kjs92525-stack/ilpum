-- 구글 드라이브 자동 백업 통로 (2027-01-01 사용자: "구글 드라이브에 매일 자동 백업", "급여도 다 백업")
-- 구글 Apps Script 가 비밀 값(64자)을 내고 전체 자료를 받아 감. 서버에는 비밀 값의 해시만 둠(원래 값은 만들 때 한 번만 보임, 저장소에는 없음).
create table if not exists public.backup_link (
  id int primary key default 1 check (id = 1),
  key_hash text not null, made_at timestamptz not null default now(), made_by uuid,
  pulled_at timestamptz, saved_at timestamptz, saved jsonb);
alter table public.backup_link enable row level security;      -- 정책 없음 = 아래 함수로만
revoke all on public.backup_link from anon, authenticated;

-- 본사(급여 권한 있는 계정)만: 새 비밀 값. 예전 값은 바로 못 쓰게 됨
create or replace function public.backup_key_new() returns text
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not coalesce(public.is_hq() and public.has_perm('finance'), false) then raise exception '본사만 할 수 있어요'; end if;
  k := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.backup_link as b (id, key_hash, made_at, made_by) values (1, encode(sha256(convert_to(k, 'UTF8')), 'hex'), now(), auth.uid())
    on conflict (id) do update set key_hash = excluded.key_hash, made_at = excluded.made_at, made_by = excluded.made_by, pulled_at = null, saved_at = null, saved = null;
  return k;
end $$;

create or replace function public.backup_off() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.is_hq() and public.has_perm('finance'), false) then raise exception '본사만 할 수 있어요'; end if;
  delete from public.backup_link where id = 1; return 'ok';
end $$;

create or replace function public.backup_status() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.is_hq(), false) then raise exception '본사만 볼 수 있어요'; end if;
  return coalesce((select jsonb_build_object('on', true, 'made_at', b.made_at, 'pulled_at', b.pulled_at, 'saved_at', b.saved_at, 'saved', b.saved) from public.backup_link b where b.id = 1), '{"on":false}'::jsonb);
end $$;

-- 비밀 값이 맞을 때만 전체 자료. 모양은 설정의 "전체 백업 받기" 파일과 같음(그대로 복원 가능)
-- 급여(pay): 본점 + 이름에 "직영"이 든 매장은 담고, 개인 가맹점 급여는 본사도 못 보는 규칙이라 빼고 건수만 알려 줌
create or replace function public.backup_pull(k text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare paysid uuid[];
begin
  if length(coalesce(k, '')) <> 64 or not exists (select 1 from public.backup_link b where b.id = 1 and b.key_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex')) then
    return jsonb_build_object('error', 'key'); end if;
  update public.backup_link set pulled_at = now() where id = 1;
  select coalesce(array_agg(s.id), '{}') into paysid from public.stores s where s.is_hq or s.name like '%직영%';
  return jsonb_build_object('app', 'ilpum', 'version', 1, 'from', 'drive', 'createdAt', now(),
    'stores', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'is_hq', s.is_hq) order by s.is_hq desc, s.created_at), '[]') from public.stores s),
    'accounts', (select coalesce(jsonb_agg(x), '[]') from (
        select u.email as login, p.role, p.store_id, p.display_name as name, p.perms, null::boolean as can_pay from public.profiles p join auth.users u on u.id = p.user_id
        union all select u.email, m.role, m.store_id, m.staff_id, null, m.can_pay from public.sch_members m join auth.users u on u.id = m.user_id) x),
    'skippedPay', (select count(*) from public.sch_items i where i.kind = 'pay' and not (i.store_id = any (paysid))),
    'tables', jsonb_build_object(
      'sch_items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.store_id, i.kind, i.id), '[]') from public.sch_items i where i.kind <> 'pay' or i.store_id = any (paysid)),
      'res_days', (select coalesce(jsonb_agg(to_jsonb(r) order by r.store_id, r.id), '[]') from public.res_days r),
      'wh_items', (select coalesce(jsonb_agg(to_jsonb(w)), '[]') from public.wh_items w),
      'wh_orders', (select coalesce(jsonb_agg(to_jsonb(w)), '[]') from public.wh_orders w),
      'board_notices', (select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.board_notices n),
      'board_msgs', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from public.board_msgs m)));
end $$;

-- 드라이브에 저장하고 다시 읽어 확인한 뒤 알려 옴 → 설정 화면에 "마지막 백업"
create or replace function public.backup_done(k text, info jsonb) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(k, '')) <> 64 or length(coalesce(info::text, '')) > 600 then return 'no'; end if;
  update public.backup_link b set saved_at = case when coalesce((info->>'ok')::boolean, false) then now() else b.saved_at end, saved = info
    where b.id = 1 and b.key_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex');
  return case when found then 'ok' else 'no' end;
end $$;

revoke all on function public.backup_key_new(), public.backup_off(), public.backup_status(), public.backup_pull(text), public.backup_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.backup_key_new(), public.backup_off(), public.backup_status() to authenticated;
grant execute on function public.backup_pull(text), public.backup_done(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
