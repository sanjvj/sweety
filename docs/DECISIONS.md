# Decisions · 2026-12-16
- PostgreSQL satisfies the explicit database requirement and supports atomic uniqueness. MongoDB would duplicate persistence.
- A modular API and separate worker keep deployment smaller than microservices. Shared TypeScript rules avoid divergent UI and API calculations.
- Patient-local calendar dates preserve historical entries across timezone conversions. UTC instants suit access expiry.
- Firebase Hosting serves static previews. Render, Neon and Upstash are candidates pending free-tier validation. A bounded hosted worker trades punctuality for cost compared with dedicated hosting.
