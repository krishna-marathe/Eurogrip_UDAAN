# Known Limitations & Scope Boundaries

1. **Prototype Data**: All workshops, budgets, equipment catalogs, pilot observations, and fraud cases are synthetic demonstration fixtures.
2. **External Integrations**: No live Eurogrip ERP, supplier API, payment gateway, or WhatsApp Business API integration.
3. **Translations**: Hindi (`hi`) and Marathi (`mr`) UI and learning strings are demonstration translations requiring native-speaker and domain review prior to production.
4. **Performance Benchmark Scale**: Local benchmark (`217.8 req/s`, `p95=189.41 ms`) ran against the local synthetic dataset; 25,000-workshop production scale requires load testing on production-sized fixtures.
5. **Email Delivery & Unrestricted Public Registration**: No external SMTP/email provider is purchased or configured in this competition prototype; public registration and password recovery remain gated in production (`PUBLIC_REGISTRATION_ENABLED=true` required for controlled testing) until an authorized email provider is connected.
6. **Distributed Rate Limiting**: Process-local IP rate limits are supplemented by PostgreSQL `AuthToken`/`AuditLog` checks; a distributed Redis store is recommended before unrestricted public traffic.
