# Known Limitations & Scope Boundaries

1. **Prototype Data**: All workshops, budgets, equipment catalogs, pilot observations, and fraud cases are synthetic demonstration fixtures.
2. **External Integrations**: No live Eurogrip ERP, supplier API, payment gateway, or WhatsApp Business API integration.
3. **Translations**: Hindi (`hi`) and Marathi (`mr`) UI and learning strings are demonstration translations requiring native-speaker and domain review prior to production.
4. **Performance Benchmark Scale**: Local benchmark (`217.8 req/s`, `p95=189.41 ms`) ran against the local synthetic dataset; 25,000-workshop production scale requires load testing on production-sized fixtures.
5. **Hosted Deployment**: Application is `FEATURE_COMPLETE`, `LOCALLY_VERIFIED`, and `DEPLOYMENT_READY` (Docker/Nginx), but **not** yet hosted on an external cloud environment pending explicit authorization.
