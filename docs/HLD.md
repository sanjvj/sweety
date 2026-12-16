# System boundaries
React on Firebase Hosting calls an Express modular monolith. PostgreSQL owns accounts, readings, grants and notifications. Redis holds disposable report entries and BullMQ jobs. A worker writes reminders to PostgreSQL. Redis outages must leave journal operations available.

## Delivery
Run CI against disposable services. Trusted PRs target development only, with Firebase previews and browser smoke tests. After merge, verify, migrate and deploy API then frontend. Keep databases, queues and configuration isolated. Verify free quotas, cross-origin sign-in and cold starts before promising availability. Hosted scheduled workers may run late. Compose runs a continuous worker locally.
