/**
 * Sends a lightweight health check and PostgREST read query to keep a free-tier
 * Supabase PostgreSQL instance active without exposing secrets or personal data.
 */
export async function runSupabaseKeepalive({
  url,
  publishableKey,
  fetchImpl = fetch,
  timeoutMs = 10000,
} = {}) {
  const baseUrl = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
  const apiKey = typeof publishableKey === 'string' ? publishableKey.trim() : '';

  if (!baseUrl) {
    throw new Error('Missing Supabase URL for keepalive.');
  }
  if (!apiKey) {
    throw new Error('Missing Supabase publishable key for keepalive.');
  }

  const request = path =>
    fetchImpl(`${baseUrl}${path}`, {
      method: 'GET',
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    });

  const authRes = await request('/auth/v1/health');
  if (!authRes.ok) {
    throw new Error(`Supabase auth health check failed: HTTP ${authRes.status}`);
  }

  const dbRes = await request('/rest/v1/nexo_keepalive?select=id,status&limit=1');
  if (dbRes.ok) {
    return {
      ok: true,
      mode: 'table',
      authStatus: authRes.status,
      dbStatus: dbRes.status,
    };
  }

  if (dbRes.status === 404 || dbRes.status === 401) {
    const fbRes = await request('/rest/v1/nexo_teams?select=id&limit=1');
    const body = await fbRes.json().catch(() => null);

    if (fbRes.ok || (fbRes.status === 401 && body?.code === '42501')) {
      return {
        ok: true,
        mode: 'fallback',
        authStatus: authRes.status,
        dbStatus: fbRes.status,
        pgCode: body?.code || null,
      };
    }

    throw new Error(`Supabase PostgREST keepalive fallback failed: HTTP ${fbRes.status}`);
  }

  throw new Error(`Supabase PostgREST keepalive failed: HTTP ${dbRes.status}`);
}
