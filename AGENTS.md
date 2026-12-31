# Architecture
- Render geographic maps with the shared Google Maps JavaScript loader and native Maps API; this preserves one loader and the configured browser credentials.
- Query veterinary businesses through the authenticated veterinary-places Cloud function, never browser Places APIs; credentials stay server-side and queries stay bounded.
- Persist only Google place identifiers and time-limited coordinates in veterinary_coordinates; live names/addresses are not stored permanently.
