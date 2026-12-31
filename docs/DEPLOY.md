# Putting ZAIKORA online

The game runs on **Vercel**, the save server on a VPS with **Coolify**, and accounts live in **MongoDB Atlas**. The browser only
talks to Vercel, which passes `/api` on to Coolify (`vercel.json`). Vercel deploys by itself on every push to `main`; Coolify does
so only if its automatic deployment is switched on. **When the save rules change, update the save server first, then the game.**

**Only one version of the save server may use the database.** An older one erases progress it does not know with its next save.
Until 31 December 2026 the save server was on Render; that one must stay suspended.

## 1. MongoDB Atlas

1. Make sure the cluster exists and is running. Copy its address from **Connect → Drivers**.
2. **Network Access → Add IP Address → 0.0.0.0/0**. The VPS has a fixed address, so listing only that one is safer. The database
   password is then the only lock, so use a long random one.

## 2. Coolify

1. **New resource**, this repository, branch `main`. Coolify's automatic choice starts the save server, and the game with it.
2. Environment variables: `MONGODB_URI` (only here, never in the repository), `MONGODB_DB=zaikora`, `TRUST_PROXY=1`.
3. **Domains:** an `https://` address. Open `<address>/api/health`: it should say `"db":true`.

If the address changes, put the new one in `vercel.json` and push. The match server for online play is a second app:
[ONLINE.md](ONLINE.md).

## 3. Vercel

**Add New → Project**, choose this repository, **Deploy**. `vercel.json` holds every setting; there are no variables to add.

## Good to know

- If the save server is down, guests can play straight away and the game still works; progress of accounts waits on the device.
- Phones and tablets can play it with on-screen buttons ([PHONE.md](PHONE.md)). On an iPhone, "Add to Home Screen" gives full screen.
- Logins are limited to 10 a minute per player address and per account.
