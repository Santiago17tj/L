import test from 'node:test';
import assert from 'node:assert/strict';
import { runSupabaseKeepalive } from '../lib/keepalive.js';

function makeResponse(status, body = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

test('rejects missing Supabase URL or publishable key without calling fetch', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return makeResponse(200);
  };

  await assert.rejects(
    () => runSupabaseKeepalive({ url: '', publishableKey: 'sb_publishable_secret', fetchImpl }),
    /Missing Supabase URL/
  );
  await assert.rejects(
    () => runSupabaseKeepalive({ url: 'https://demo.supabase.co', publishableKey: '', fetchImpl }),
    /Missing Supabase publishable key/
  );
  assert.equal(calls, 0);
});

test('uses rpc mode when nexo_keepalive_ping responds HTTP 200 and omits Authorization header', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/auth/v1/health')) return makeResponse(200, { name: 'GoTrue' });
    if (url.endsWith('/rest/v1/rpc/nexo_keepalive_ping')) {
      return makeResponse(200, {
        status: 'ok',
        ping_count: 3,
        last_ping_at: '2026-12-30T19:00:00Z',
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const result = await runSupabaseKeepalive({
    url: 'https://demo.supabase.co/',
    publishableKey: 'sb_publishable_test_key',
    fetchImpl,
  });

  assert.deepEqual(result, {
    ok: true,
    mode: 'rpc',
    authStatus: 200,
    dbStatus: 200,
    pingCount: 3,
    lastPingAt: '2026-12-30T19:00:00Z',
  });
  assert.equal(requests.length, 2);
  assert.equal(requests[1].init.method, 'POST');
  assert.equal(requests[1].init.body, '{}');
  for (const req of requests) {
    assert.equal(req.init.headers.apikey, 'sb_publishable_test_key');
    assert.equal(req.init.headers.authorization, undefined);
    assert.equal(req.init.headers.Authorization, undefined);
  }
});

test('uses table mode when nexo_keepalive_ping is absent (404) and nexo_keepalive responds HTTP 200', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/auth/v1/health')) return makeResponse(200, { name: 'GoTrue' });
    if (url.endsWith('/rest/v1/rpc/nexo_keepalive_ping')) return makeResponse(404);
    if (url.endsWith('/rest/v1/nexo_keepalive?select=id,status&limit=1')) {
      return makeResponse(200, [{ id: 1, status: 'ok' }]);
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const result = await runSupabaseKeepalive({
    url: 'https://demo.supabase.co/',
    publishableKey: 'sb_publishable_test_key',
    fetchImpl,
  });

  assert.deepEqual(result, {
    ok: true,
    mode: 'table',
    authStatus: 200,
    dbStatus: 200,
  });
  assert.equal(requests.length, 3);
  for (const req of requests) {
    assert.equal(req.init.headers.apikey, 'sb_publishable_test_key');
    assert.equal(req.init.headers.authorization, undefined);
    assert.equal(req.init.headers.Authorization, undefined);
  }
});

test('uses fallback mode when RPC and nexo_keepalive are absent (404) and nexo_teams enforces RLS (401 code 42501)', async () => {
  const fetchImpl = async url => {
    if (url.endsWith('/auth/v1/health')) return makeResponse(200);
    if (url.endsWith('/rest/v1/rpc/nexo_keepalive_ping')) return makeResponse(404);
    if (url.endsWith('/rest/v1/nexo_keepalive?select=id,status&limit=1')) return makeResponse(404);
    if (url.endsWith('/rest/v1/nexo_teams?select=id&limit=1')) {
      return makeResponse(401, { code: '42501', message: 'permission denied for table nexo_teams' });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const result = await runSupabaseKeepalive({
    url: 'https://demo.supabase.co',
    publishableKey: 'sb_publishable_test_key',
    fetchImpl,
  });

  assert.deepEqual(result, {
    ok: true,
    mode: 'fallback',
    authStatus: 200,
    dbStatus: 401,
    pgCode: '42501',
  });
});

test('throws on auth, RPC, or paused DB 503 failure without leaking publishableKey', async () => {
  const secretKey = 'sb_publishable_never_leak_this';

  await assert.rejects(
    () =>
      runSupabaseKeepalive({
        url: 'https://demo.supabase.co',
        publishableKey: secretKey,
        fetchImpl: async () => makeResponse(503),
      }),
    err => {
      assert.match(err.message, /HTTP 503/);
      assert.equal(err.message.includes(secretKey), false);
      return true;
    }
  );

  await assert.rejects(
    () =>
      runSupabaseKeepalive({
        url: 'https://demo.supabase.co',
        publishableKey: secretKey,
        fetchImpl: async url => {
          if (url.endsWith('/auth/v1/health')) return makeResponse(200);
          if (url.endsWith('/rest/v1/rpc/nexo_keepalive_ping')) return makeResponse(503);
          return makeResponse(200);
        },
      }),
    err => {
      assert.match(err.message, /Supabase RPC keepalive failed: HTTP 503/);
      assert.equal(err.message.includes(secretKey), false);
      return true;
    }
  );

  await assert.rejects(
    () =>
      runSupabaseKeepalive({
        url: 'https://demo.supabase.co',
        publishableKey: secretKey,
        fetchImpl: async url => {
          if (url.endsWith('/auth/v1/health')) return makeResponse(200);
          if (url.endsWith('/rest/v1/rpc/nexo_keepalive_ping')) return makeResponse(404);
          if (url.endsWith('/rest/v1/nexo_keepalive?select=id,status&limit=1')) return makeResponse(404);
          return makeResponse(503);
        },
      }),
    err => {
      assert.match(err.message, /HTTP 503/);
      assert.equal(err.message.includes(secretKey), false);
      return true;
    }
  );
});
