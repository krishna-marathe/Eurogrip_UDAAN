# Final Competition Release Checklist

- [x] `npm run lint` passed (`0` errors)
- [x] `npm run typecheck` passed across `@udaan/shared`, `@udaan/api`, `@udaan/web`
- [x] `npm run build` passed across all 3 workspaces
- [x] `npm run test` passed (`10/10` shared, `3/3` api, `1/1` web)
- [x] `npm run test:e2e --workspace=@udaan/api` passed (`6/6` suites, `9/9` tests on `udaan_test`)
- [x] `npm run test:e2e:browser` passed (`7/7` Playwright suites on `udaan_browser_test`)
- [x] `udaan_dev` integrity baseline verified unchanged before & after all tests
- [x] `pg_dump` / `pg_restore` verified into temporary DB
- [x] `scripts/perf-bench.mjs` benchmarked (`217.8 req/s`, `p95=189.41 ms`, `0%` errors)
- [x] Production Dockerfiles & `docker-compose.prod.yml` created
- [x] 25+ screenshots captured in `docs/screenshots/`
- [ ] Hosted deployment (pending explicit hosting approval & environment provisioning)
