# Performance Benchmark Report (Phase 8.1)

## Environment & Dataset
- **Tool**: `scripts/perf-bench.mjs` (Node 22 `fetch` + `performance.now()`)
- **Target**: Isolated `@udaan/api` production build (`node apps/api/dist/src/main.js`) on `http://localhost:4100/api/v1` connected to `udaan_browser_test` (PostgreSQL 16 on Docker `55432`).
- **Dataset**: Local synthetic seed (`4` workshops, `10` users, `8` learning modules, `2` regional budgets).
- **Endpoint Mix**: `/health`, `/workshops?pageSize=10`, `/benefits/catalog`, `/learning/modules`, `/analytics/overview`.

## Short Local Benchmarks (Initial Phase 8 Run)
| Stage | Total Requests | Concurrency | Elapsed (s) | Throughput (req/s) | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Smoke | 20 | 2 | 0.35 | 56.9 | 0% | 30.06 | 95.79 | 95.79 |
| Moderate | 100 | 10 | 0.61 | 163.2 | 0% | 57.50 | 106.64 | 181.11 |
| Peak-Local | 300 | 25 | 1.01–1.38 | 217.8–296.3 | 0% | 81.70–108.36 | 124.80–189.41 | 137.55–237.72 |

## Sustained Local Benchmark (Phase 8.1 Run)
| Stage | Total Requests | Concurrency | Elapsed (s) | Throughput (req/s) | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Sustained-Local | 1000 | 20 | 2.99 | 334.4 | 0% | 58.72 | 85.26 | 99.88 |

## Assessment & Limitations
- All local stages achieved **0% errors** and **p95 <= 189.41 ms** (well below the 500 ms local prototype target).
- **Explicit Limitation**: These are local single-machine benchmarks on a small synthetic dataset and **do not** establish 25,000-workshop national production capacity.
