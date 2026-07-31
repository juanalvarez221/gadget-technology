begin;
select plan(4);

-- anon can select from products (RLS permits active rows; empty OK)
set local role anon;
select lives_ok(
  $$ select count(*) from public.products $$,
  'anon can select products under RLS'
);

select throws_ok(
  $$ insert into public.products (slug, name, brand, category) values ('x','x','x','portatiles') $$,
  '42501',
  null,
  'anon cannot insert products'
);

reset role;

-- authenticated without admin role gets zero audit rows (no policy ⇒ deny)
set local role authenticated;
select results_eq(
  $$ select count(*)::int from public.audit_logs $$,
  $$ values (0) $$,
  'authenticated without admin sees zero audit_logs rows'
);

reset role;

select lives_ok(
  $$ select public.is_admin() $$,
  'is_admin() is callable'
);

select * from finish();
rollback;
