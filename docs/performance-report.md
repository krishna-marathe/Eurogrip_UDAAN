# Performance Benchmark Report

## Environment & Dataset
- **Tool**: `scripts/perf-bench.mjs` (Node 22 `fetch` + `performance.now()`)
- **Target**: Isolated `@udaan/api` production build (`node apps/api/dist/src/main.js`) on port `4100` connected to `udaan_browser_test` (PostgreSQL 16 on `55432`).
- **Endpoint Mix**: `/health`, `/workshops?pageSize=10`, `/benefits/catalog`, `/learning/modules`, `/analytics/overview`.

## Observed Results
| Stage | Total Requests | Concurrency | Elapsed (s) | Throughput (req/s) | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Smoke | 20 | 2 | 0.35 | 56.9 | 0% | 30.06 | 95.79 | 95.79 |
| Moderate | 100 | 10 | 0.61 | 163.2 | 0% | 57.50 | 106.64 | 181.11 |
| Peak-Local | 300 | 25 | 1.38 | 217.8 | 0% | 108.36 | 189.41 | 237.72 |

## Assessment
- Peak-Local reached **217.8 req/s** with **p95 = 189.41 ms** and **0% errors**, meeting the prototype target of p95 < 500 ms under local benchmark conditions.
- **Limitation**: Local synthetic dataset benchmark (`4` workshops, `10` users) does not by itself prove 25,000-workshop national production scale without production-sized dataset testing.
