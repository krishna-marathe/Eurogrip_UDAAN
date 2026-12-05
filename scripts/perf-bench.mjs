/* global process, fetch, console */
import { performance } from 'node:perf_hooks';

const API_BASE = process.env.PERF_API_BASE || 'http://localhost:4100/api/v1';

async function login(username, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error(`Login failed (${res.status})`);
  const setCookie = res.headers.get('set-cookie') || '';
  return setCookie.split(';')[0];
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return Number(sorted[idx].toFixed(2));
}

async function runStage(name, totalRequests, concurrency, endpoints) {
  const latencies = [];
  let errors = 0;
  let nextIdx = 0;
  const start = performance.now();

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= totalRequests) break;
      const ep = endpoints[idx % endpoints.length];
      const t0 = performance.now();
      try {
        const res = await fetch(`${API_BASE}${ep.path}`, {
          headers: ep.cookie ? { Cookie: ep.cookie } : {},
        });
        await res.arrayBuffer();
        if (!res.ok) errors++;
      } catch {
        errors++;
      }
      latencies.push(performance.now() - t0);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = (performance.now() - start) / 1000;
  latencies.sort((a, b) => a - b);

  return {
    stage: name,
    totalRequests,
    concurrency,
    elapsedSec: Number(elapsedSec.toFixed(2)),
    rps: Number((totalRequests / elapsedSec).toFixed(1)),
    errorRatePct: Number(((errors / totalRequests) * 100).toFixed(2)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
  };
}

async function main() {
  const adminCookie = await login('admin_national', 'UdaanDemo!2026');
  const mechCookie = await login('mech_pune_ns', 'UdaanDemo!2026');

  const endpoints = [
    { path: '/health', cookie: '' },
    { path: '/workshops?pageSize=10', cookie: adminCookie },
    { path: '/benefits/catalog', cookie: mechCookie },
    { path: '/learning/modules', cookie: mechCookie },
    { path: '/analytics/overview', cookie: adminCookie },
  ];

  const results = [];
  results.push(await runStage('Smoke', 20, 2, endpoints));
  results.push(await runStage('Moderate', 100, 10, endpoints));
  results.push(await runStage('Peak-Local', 300, 25, endpoints));
  results.push(await runStage('Sustained-Local', 1000, 20, endpoints));

  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
