-- ============================================================================
-- HỆ THỐNG BẦU CỬ ĐA THÔN (MULTI-TENANT) - SUPABASE POSTGRESQL SCHEMA
-- Phiên bản: 1.0 (Hỗ trợ 5 cấp quyền: SUPER_ADMIN, ADMIN, MANAGER, EDITOR, VIEWER)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Bảng đơn vị Thôn / Tổ dân phố (Tenants)
create table if not exists public.villages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  code text not null,
  name text not null,
  commune text not null,
  province text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now()
);

-- 2. Bảng hồ sơ người dùng & phân quyền (liên kết Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  village_id uuid references public.villages(id) on delete set null,
  full_name text not null,
  email text unique not null,
  phone text not null default '',
  role text not null default 'VIEWER' check (role in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'EDITOR', 'VIEWER')),
  scope text not null default 'all' check (scope in ('all', 'truong_thon', 'bttnd')),
  status text not null default 'pending' check (status in ('pending', 'active', 'locked')),
  created_at timestamptz not null default now()
);

-- 3. Bảng cấu hình bầu cử theo từng Thôn
create table if not exists public.election_configs (
  village_id uuid primary key references public.villages(id) on delete cascade,
  term text not null default '2026 - 2031',
  election_date date not null default current_date,
  election_time text not null default '07:30',
  election_end_time text not null default '11:30',
  location text not null default '',
  phase text not null default 'chuan_bi' check (phase in ('chuan_bi', 'dang_bo_phieu', 'dang_kiem_phieu', 'hoan_thanh')),
  system_locked boolean not null default false,
  disable_voting_window boolean not null default true,
  allow_tally_anytime boolean not null default true,
  sync_from_roster boolean not null default true,
  sync_issued_with_voters boolean not null default true,
  total_households int not null default 0,
  attending_households int not null default 0,
  committee_json jsonb not null default '[]'::jsonb,
  witness_json jsonb not null default '[]'::jsonb,
  positions_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Bảng cử tri hộ gia đình theo từng Thôn
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  stt int not null,
  code text not null,
  head_name text not null,
  birth_date text,
  gender text check (gender in ('Nam', 'Nữ')),
  cccd text,
  ethnicity text default 'Kinh',
  group_name text not null default 'Tổ 1',
  residence text,
  eligible_truong_thon boolean not null default true,
  eligible_bttnd boolean not null default true,
  checked_in boolean not null default false,
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_households_village on public.households (village_id, stt);

-- 5. Bảng phiếu bầu chi tiết (ghi từng phiếu / từng lô nguyên tử)
create table if not exists public.ballots (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  position text not null check (position in ('truong_thon', 'bttnd')),
  ballot_index int not null,
  is_valid boolean not null,
  vote_choice text check (vote_choice in ('dong_y', 'khong_dong_y')),
  struck_numbers int[] not null default '{}',
  invalid_reason text,
  selected_candidate_ids text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (village_id, position, ballot_index)
);

create index if not exists idx_ballots_village_pos on public.ballots (village_id, position, ballot_index);

-- 6. Bảng tổng hợp kiểm phiếu thủ công / kho phiếu giấy
create table if not exists public.manual_tallies (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  position text not null check (position in ('truong_thon', 'bttnd')),
  tally_mode text not null default 'ballot' check (tally_mode in ('ballot', 'manual')),
  received_ballots int not null default 0,
  spoiled_ballots int not null default 0,
  issued_ballots int not null default 0,
  collected_ballots int not null default 0,
  valid_ballots int not null default 0,
  invalid_ballots int not null default 0,
  candidate_votes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (village_id, position)
);

-- 7. Bảng nhật ký thao tác (Audit Log)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  village_id uuid references public.villages(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null,
  action text not null,
  target_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_village_time on public.audit_logs (village_id, created_at desc);

-- ============================================================================
-- HELPER FUNCTIONS & ATOMIC RPC
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_election_configs_updated on public.election_configs;
create trigger trg_election_configs_updated
before update on public.election_configs
for each row execute function public.set_updated_at();

drop trigger if exists trg_manual_tallies_updated on public.manual_tallies;
create trigger trg_manual_tallies_updated
before update on public.manual_tallies
for each row execute function public.set_updated_at();

-- Helper lấy thông tin quyền của user hiện tại (tránh đệ quy RLS)
create or replace function public.get_my_profile()
returns table (
  user_id uuid,
  village_id uuid,
  role text,
  scope text,
  status text
)
language sql
stable
security definer
set search_path = public
as $$
  select id, village_id, role, scope, status
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

-- RPC chèn lô phiếu bầu an toàn (tự đánh số ballot_index tuần tự trong transaction)
create or replace function public.insert_ballot_batch(
  p_village_id uuid,
  p_position text,
  p_items jsonb
)
returns setof public.ballots
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prof record;
  v_locked boolean;
  v_next_idx int;
  v_item jsonb;
  v_inserted public.ballots;
begin
  select * into v_prof from public.get_my_profile();
  if v_prof.user_id is null or v_prof.status <> 'active' then
    raise exception 'Tài khoản chưa được kích hoạt.';
  end if;

  if v_prof.village_id <> p_village_id then
    raise exception 'Không có quyền thao tác trên thôn này.';
  end if;

  if v_prof.role not in ('ADMIN', 'MANAGER', 'EDITOR') then
    raise exception 'Vai trò hiện tại không có quyền kiểm phiếu.';
  end if;

  if v_prof.role = 'EDITOR' and v_prof.scope <> 'all' and v_prof.scope <> p_position then
    raise exception 'Kiểm phiếu viên không phụ trách mục %.', p_position;
  end if;

  select system_locked into v_locked
  from public.election_configs
  where village_id = p_village_id;

  if coalesce(v_locked, false) then
    raise exception 'Hệ thống thôn đã khóa chốt dữ liệu.';
  end if;

  -- Khóa mức hàng để tránh trùng ballot_index khi nhiều máy nhập song song
  perform 1 from public.election_configs where village_id = p_village_id for update;

  select coalesce(max(ballot_index), 0) + 1 into v_next_idx
  from public.ballots
  where village_id = p_village_id and position = p_position;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    insert into public.ballots (
      village_id,
      position,
      ballot_index,
      is_valid,
      vote_choice,
      struck_numbers,
      invalid_reason,
      selected_candidate_ids,
      created_by
    ) values (
      p_village_id,
      p_position,
      v_next_idx,
      (v_item->>'is_valid')::boolean,
      nullif(v_item->>'vote_choice', ''),
      coalesce(array(select jsonb_array_elements_text(v_item->'struck_numbers')::int), '{}'),
      nullif(v_item->>'invalid_reason', ''),
      coalesce(array(select jsonb_array_elements_text(v_item->'selected_candidate_ids')), '{}'),
      auth.uid()
    )
    returning * into v_inserted;

    v_next_idx := v_next_idx + 1;
    return next v_inserted;
  end loop;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.villages enable row level security;
alter table public.profiles enable row level security;
alter table public.election_configs enable row level security;
alter table public.households enable row level security;
alter table public.ballots enable row level security;
alter table public.manual_tallies enable row level security;
alter table public.audit_logs enable row level security;

-- Villages: ai cũng xem danh sách thôn active (để chọn khi đăng ký); chỉ SUPER_ADMIN sửa
drop policy if exists "villages_select_public" on public.villages;
create policy "villages_select_public" on public.villages
  for select using (status = 'active' or (select role from public.get_my_profile()) = 'SUPER_ADMIN');

drop policy if exists "villages_super_admin_write" on public.villages;
create policy "villages_super_admin_write" on public.villages
  for all using ((select role from public.get_my_profile()) = 'SUPER_ADMIN');

-- Profiles: tự xem hồ sơ mình; ADMIN thôn xem/duyệt user trong thôn; SUPER_ADMIN xem tất cả
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (
    id = auth.uid()
    or (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select role from public.get_my_profile()) = 'ADMIN'
      and (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update using (
    id = auth.uid()
    or (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select role from public.get_my_profile()) = 'ADMIN'
      and (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

-- Election Configs: user active trong thôn & SUPER_ADMIN được đọc; ADMIN/MANAGER trong thôn sửa
drop policy if exists "configs_select" on public.election_configs;
create policy "configs_select" on public.election_configs
  for select using (
    (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "configs_write" on public.election_configs;
create policy "configs_write" on public.election_configs
  for all using (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
    and (select role from public.get_my_profile()) in ('ADMIN', 'MANAGER')
  );

-- Households: active user trong thôn & SUPER_ADMIN đọc; ADMIN/MANAGER/EDITOR cập nhật
drop policy if exists "households_select" on public.households;
create policy "households_select" on public.households
  for select using (
    (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "households_write_admin_mgr" on public.households;
create policy "households_write_admin_mgr" on public.households
  for all using (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
    and (select role from public.get_my_profile()) in ('ADMIN', 'MANAGER')
  );

drop policy if exists "households_checkin_editor" on public.households;
create policy "households_checkin_editor" on public.households
  for update using (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
    and (select role from public.get_my_profile()) = 'EDITOR'
  );

-- Ballots & Manual Tallies: active user trong thôn & SUPER_ADMIN đọc; ADMIN/MANAGER/EDITOR theo scope ghi
drop policy if exists "ballots_select" on public.ballots;
create policy "ballots_select" on public.ballots
  for select using (
    (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "ballots_write" on public.ballots;
create policy "ballots_write" on public.ballots
  for all using (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
    and (
      (select role from public.get_my_profile()) in ('ADMIN', 'MANAGER')
      or (
        (select role from public.get_my_profile()) = 'EDITOR'
        and (
          (select scope from public.get_my_profile()) = 'all'
          or (select scope from public.get_my_profile()) = position
        )
      )
    )
  );

drop policy if exists "manual_tallies_select" on public.manual_tallies;
create policy "manual_tallies_select" on public.manual_tallies
  for select using (
    (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "manual_tallies_write" on public.manual_tallies;
create policy "manual_tallies_write" on public.manual_tallies
  for all using (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
    and (
      (select role from public.get_my_profile()) in ('ADMIN', 'MANAGER')
      or (
        (select role from public.get_my_profile()) = 'EDITOR'
        and (
          (select scope from public.get_my_profile()) = 'all'
          or (select scope from public.get_my_profile()) = position
        )
      )
    )
  );

-- Audit logs: user active trong thôn hoặc SUPER_ADMIN đọc; mọi user active trong thôn được insert
drop policy if exists "audit_select" on public.audit_logs;
create policy "audit_select" on public.audit_logs
  for select using (
    (select role from public.get_my_profile()) = 'SUPER_ADMIN'
    or (
      (select status from public.get_my_profile()) = 'active'
      and village_id = (select village_id from public.get_my_profile())
    )
  );

drop policy if exists "audit_insert" on public.audit_logs;
create policy "audit_insert" on public.audit_logs
  for insert with check (
    (select status from public.get_my_profile()) = 'active'
    and village_id = (select village_id from public.get_my_profile())
  );

-- ============================================================================
-- PHÂN QUYỀN TRUY CẬP SCHEMA & BẢNG CHO SUPABASE ROLES (QUAN TRỌNG)
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

grant select on public.villages to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.election_configs, public.households, public.ballots, public.manual_tallies, public.audit_logs to authenticated;
grant execute on function public.get_my_profile() to anon, authenticated, service_role;
grant execute on function public.insert_ballot_batch(uuid, text, jsonb) to authenticated, service_role;

-- ============================================================================
-- REALTIME PUBLICATION & SEED THÔN MẪU
-- ============================================================================

alter publication supabase_realtime add table public.election_configs;
alter publication supabase_realtime add table public.households;
alter publication supabase_realtime add table public.ballots;
alter publication supabase_realtime add table public.manual_tallies;

insert into public.villages (slug, code, name, commune, province, status)
values ('an-trach', 'AN_TRACH', 'Thôn An Trạch', 'Xã Hòa Tiến', 'Thành phố Đà Nẵng', 'active')
on conflict (slug) do nothing;
