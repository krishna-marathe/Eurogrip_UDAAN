# Final Competition Release Checklist (Phase 8.1)

- [x] `npm run lint` passed (`0` errors)
- [x] `npm run typecheck` passed across `@udaan/shared`, `@udaan/api`, `@udaan/web`
- [x] `npm run build` passed across all 3 workspaces
- [x] `npm run test` passed (`11/11` shared, `3/3` api, `1/1` web)
- [x] `npm run test:e2e --workspace=@udaan/api` passed (`6/6` suites, `9/9` tests on `udaan_test`)
- [x] `npm run test:e2e:browser` passed (`7/7` Playwright suites on `udaan_browser_test`)
- [x] `udaan_dev` integrity baseline verified unchanged before & after all tests
- [x] `pg_dump` / `pg_restore` verified into temporary DB
- [x] `scripts/perf-bench.mjs` sustained benchmarked (`1,000` reqs @ `20` conc -> `334.4 req/s`, `p95=85.26 ms`, `0%` errors)
- [x] Production Docker images & `docker-compose.prod.yml` smoke-tested (`HEALTH=200`, `REF_CC=no-store`, `REF_RP=no-referrer`, `DOCS=404`, `DEMO=401`)
- [x] `25` clean screenshots (`01`–`25`) indexed in `docs/release-summary.md`
- [ ] Hosted deployment & remote Git push (pending explicit user authorization)
