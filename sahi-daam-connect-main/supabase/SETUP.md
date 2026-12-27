# Supabase setup — SAHI DAAM CONNECT

Target project: `lxiaiffuzodjmskpdidk`

## Before applying migrations

1. Confirm the Supabase dashboard URL ends in `/project/lxiaiffuzodjmskpdidk`.
2. In Project Settings → API, copy that project's Project URL and publishable key into your local `.env`.
3. Set `SUPABASE_SERVICE_ROLE_KEY` locally from the same project's secret/service-role key. Never prefix it with `VITE_`, commit it, or share it in chat.
4. The checked-in `.env.example` is a template only. Do not use keys from another Supabase project.

## Apply migrations

From the repository root, run:

```powershell
& "$HOME\.bun\bin\bun.exe" x supabase db push --remote=lxiaiffuzodjmskpdidk
```

Review the CLI migration list and target project before confirming. The initial migration intentionally does not insert demo farmer records and does not grant admin to the first person who signs up.

## Bootstrap the first Government Admin

1. Create the intended staff account through the app's staff sign-up flow.
2. In Supabase Dashboard → SQL Editor for the target project, run the following after replacing the email with the exact staff account email:

```sql
insert into public.staff_roles (user_id, role, centre_id)
select id, 'admin'::public.staff_role, null
from auth.users
where lower(email) = lower('REPLACE_WITH_ADMIN_EMAIL')
on conflict (user_id) do update set role = 'admin', centre_id = null;
```

3. Add operators from the Government Admin workflow (or assign them in `staff_roles`) with exactly one centre ID: `c-a`, `c-b`, `c-c`, or `c-d`. Operators are restricted by database row-level security to their assigned centre.

Do not create operators without a centre assignment.
