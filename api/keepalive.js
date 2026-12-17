import { handleSchedule } from '@vercel/schedules';
import { metric } from '@vercel/functions';
import { runSupabaseKeepalive } from '../lib/keepalive.js';

export const POST = handleSchedule(async metadata => {
  const startedAt = performance.now();
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const publishableKey =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

  try {
    const result = await runSupabaseKeepalive({ url, publishableKey });
    metric('supabase.keepalive.runs', 1, { outcome: 'ok', mode: result.mode });
    console.log(
      `[keepalive] ${metadata.name} execution=${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()} mode=${result.mode} auth=${result.authStatus} db=${result.dbStatus}`
    );
  } catch (error) {
    metric('supabase.keepalive.runs', 1, { outcome: 'error', mode: 'unknown' });
    console.error(`[keepalive] ${metadata.name} execution=${metadata.executionId} failed:`, error);
    throw error;
  } finally {
    metric('supabase.keepalive.duration_ms', performance.now() - startedAt);
  }
});
