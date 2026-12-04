# Prompt notes

- I initially assumed the app only needed basic sign-in details. The user asked for profile details, so I added a stored display name and create-on-signup profile record.
- A browser-only “check seats, then reserve” approach would oversell during simultaneous requests. I moved capacity checks into a database transaction that locks the event row; confirmation and ownership checks also run in database functions.
- No sample users, events, or bookings are included. The event list stays empty until an organizer creates a real event.