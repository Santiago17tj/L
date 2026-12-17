import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const API = 'https://api.supabase.com/v1';

const SQL_MIGRATIONS = [
  'database/schema.sql',
  'database/backups.sql',
  'database/messaging.sql',
  'database/operations.sql',
  'database/server_validation.sql',
  'database/private_management.sql',
  'database/backup_operations.sql',
  'database/telegram_setup.sql',
  'database/password_recovery.sql',
  'database/cloud_workspaces.sql',
  'database/functional_upgrades.sql',
];

const SQL_TESTS = [
  'tests/permissions.sql',
  'tests/operations.sql',
  'tests/cloud_workspaces.sql',
  'tests/telegram.sql',
  'tests/password_recovery.sql',
  'tests/functional_upgrades.sql',
];

const EDGE_FUNCTIONS = [
  'nexo-signup',
  'nexo-users',
  'nexo-recovery',
  'nexo-telegram',
  'nexo-dispatch',
];

function parseArgs(argv) {
  const args = { name: 'nexo-gestion', region: 'us-east-2', adminEmail: 'adminnexo@example.invalid' };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--create-org') args.createOrg = argv[++i];
    else if (key === '--project-ref') args.projectRef = argv[++i];
    else if (key === '--name') args.name = argv[++i];
    else if (key === '--region') args.region = argv[++i];
    else if (key === '--admin-email') args.adminEmail = argv[++i];
    else if (key === '--functions-only') args.functionsOnly = true;
  }
  return args;
}

const randomSecret = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

async function mgmt(token, endpoint, options = {}) {
  const res = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const err = new Error(`Supabase API ${res.status} on ${endpoint}: ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

async function waitForProject(token, ref) {
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    const project = await mgmt(token, `/projects/${ref}`);
    if (project.status === 'ACTIVE_HEALTHY') return project;
    console.log(`Waiting for project ${ref} (status: ${project.status})...`);
    await new Promise(r => setTimeout(r, 5000));
  }
  throw new Error(`Timed out waiting for project ${ref} to become ACTIVE_HEALTHY.`);
}

async function runQuery(token, ref, sql) {
  return mgmt(token, `/projects/${ref}/database/query`, {
    method: 'POST',
    body: JSON.stringify({ query: sql }),
  });
}

async function main() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    console.error('Missing SUPABASE_ACCESS_TOKEN environment variable.');
    process.exit(1);
  }
  const args = parseArgs(process.argv.slice(2));
  if (!args.createOrg && !args.projectRef) {
    console.error('Pass --create-org <org_id> or --project-ref <ref>.');
    process.exit(1);
  }

  let ref = args.projectRef;
  if (args.createOrg) {
    console.log(`Creating new Supabase project "${args.name}" in org ${args.createOrg}...`);
    try {
      const created = await mgmt(token, '/projects', {
        method: 'POST',
        body: JSON.stringify({
          organization_id: args.createOrg,
          name: args.name,
          db_pass: randomSecret(20) + 'Aa1!',
          region: args.region,
        }),
      });
      ref = created.id || created.ref;
      console.log(`Created project ref: ${ref}`);
    } catch (err) {
      console.error(err.message);
      process.exit(err.status === 403 ? 2 : 1);
    }
  }

  await waitForProject(token, ref);

  if (!args.functionsOnly) {
    console.log('Fetching project API keys...');
    const keys = await mgmt(token, `/projects/${ref}/api-keys?reveal=true`);
    const publishableKey =
      keys.find(k => k.type === 'publishable')?.api_key ||
      keys.find(k => k.name === 'anon')?.api_key;
    const serviceKey =
      keys.find(k => k.name === 'service_role')?.api_key ||
      keys.find(k => k.type === 'secret')?.api_key;
    if (!publishableKey || !serviceKey) {
      throw new Error('Could not resolve publishable or service_role API keys.');
    }

    const schedulerSecret = crypto.randomBytes(24).toString('hex');
    for (const rel of SQL_MIGRATIONS) {
      console.log(`Applying ${rel}...`);
      let sql = await fs.readFile(path.join(ROOT, rel), 'utf8');
      if (rel === 'database/messaging.sql') {
        sql = sql
          .replaceAll('__SCHEDULER_SECRET__', schedulerSecret)
          .replaceAll('szrbdmqrrkzqrqpnnyuq', ref);
      }
      await runQuery(token, ref, sql);
    }

    const adminPassword = randomSecret(24);
    const projectUrl = `https://${ref}.supabase.co`;
    console.log(`Provisioning initial admin ${args.adminEmail}...`);
    const adminClient = createClient(projectUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    let userId;
    const created = await adminClient.auth.admin.createUser({
      email: args.adminEmail,
      password: adminPassword,
      email_confirm: true,
    });
    if (created.error) {
      if (!['email_exists', 'user_already_exists'].includes(created.error.code)) {
        throw new Error(`Failed creating admin user: ${created.error.message}`);
      }
      const { data: list, error: listError } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
      if (listError) throw listError;
      const existing = list.users.find(u => u.email === args.adminEmail);
      if (!existing) throw new Error('Admin user exists but could not be found.');
      userId = existing.id;
      const { error: updError } = await adminClient.auth.admin.updateUserById(userId, {
        password: adminPassword,
        email_confirm: true,
      });
      if (updError) throw updError;
    } else {
      userId = created.data.user.id;
    }
    const userJson = { id: userId };

    await runQuery(
      token,
      ref,
      `insert into public.nexo_members(user_id, display_name, role, active)
       values ('${userJson.id}', 'Administrador', 'admin', true)
       on conflict (user_id) do update set role = 'admin', active = true, display_name = 'Administrador';`
    );

    await fs.writeFile(
      path.join(ROOT, '.env.local'),
      `VITE_SUPABASE_URL=${projectUrl}\nVITE_SUPABASE_PUBLISHABLE_KEY=${publishableKey}\n`,
      'utf8'
    );
    await fs.writeFile(
      path.join(ROOT, '.nexo-access.txt'),
      `Correo: ${args.adminEmail}\nContraseña inicial: ${adminPassword}\nCambia esta contraseña en Configuración después de entrar.\n`,
      'utf8'
    );

    await runQuery(
      token,
      ref,
      `do $$ begin if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='rls_auto_enable') then revoke all on function public.rls_auto_enable() from public, anon, authenticated; end if; exception when others then null; end $$;`
    );

    for (const rel of SQL_TESTS) {
      console.log(`Running SQL verification ${rel}...`);
      const sql = await fs.readFile(path.join(ROOT, rel), 'utf8');
      await runQuery(token, ref, sql);
    }
  }
  const projectUrl = `https://${ref}.supabase.co`;

  for (const fn of EDGE_FUNCTIONS) {
    console.log(`Deploying Edge Function ${fn}...`);
    execFileSync(
      'npx',
      ['--yes', 'supabase', 'functions', 'deploy', fn, '--remote=' + ref, '--use-api', '--no-verify-jwt', '--yes'],
      {
        cwd: ROOT,
        stdio: 'inherit',
        shell: process.platform === 'win32',
        env: { ...process.env, SUPABASE_ACCESS_TOKEN: token },
      }
    );
  }

  try {
    const advisors = await mgmt(token, `/projects/${ref}/advisors/security`);
    const lints = advisors?.lints || [];
    console.log(`Security advisors: ${lints.length} findings`);
    for (const l of lints) console.log(` - [${l.level}] ${l.name}: ${l.detail || l.title}`);
  } catch (err) {
    console.log(`Could not read security advisors: ${err.message}`);
  }

  console.log(`Provisioning complete for ${projectUrl}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
