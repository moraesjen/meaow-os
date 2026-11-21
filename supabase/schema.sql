-- jennyfer.os: banco da nuvem (Supabase)
-- Como usar: no painel do projeto, abra SQL Editor > New query, cole este arquivo inteiro e toque em Run.
-- Pode rodar de novo sem problema (não apaga dados).

-- uma linha por "gaveta" do app (to-do, hábitos, notas, finanças...) de cada conta
create table if not exists public.app_data (
  user_id    uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  key        text   not null,
  value      jsonb  not null,
  updated_at bigint not null, -- hora da alteração no aparelho, em ms (a mais nova vence)
  primary key (user_id, key)
);

-- só quem está logado acessa a tabela; sem login, nada
revoke all on table public.app_data from anon;
grant select, insert, update, delete on table public.app_data to authenticated;

-- regras de acesso (RLS): cada conta só lê e altera as próprias linhas
alter table public.app_data enable row level security;

drop policy if exists "app_data: ler as próprias" on public.app_data;
create policy "app_data: ler as próprias" on public.app_data
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "app_data: criar as próprias" on public.app_data;
create policy "app_data: criar as próprias" on public.app_data
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "app_data: alterar as próprias" on public.app_data;
create policy "app_data: alterar as próprias" on public.app_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "app_data: apagar as próprias" on public.app_data;
create policy "app_data: apagar as próprias" on public.app_data
  for delete to authenticated using ((select auth.uid()) = user_id);

-- dois aparelhos enviando ao mesmo tempo: nunca troca uma versão mais nova por uma mais velha
create or replace function public.app_data_keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return old; -- mantém a linha que já estava (é a mais nova)
  end if;
  return new;
end;
$$;

drop trigger if exists app_data_keep_newest on public.app_data;
create trigger app_data_keep_newest
  before update on public.app_data
  for each row execute function public.app_data_keep_newest();
