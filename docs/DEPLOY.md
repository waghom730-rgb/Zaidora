# Putting ZAIKORA online

The game runs on **Vercel**, the save server on **Render**, and accounts live in **MongoDB Atlas**. The browser only talks to
Vercel, which passes `/api` on to Render (`vercel.json`). Both deploy again by themselves on every push to `main`.

## 1. MongoDB Atlas

1. Make sure the cluster exists and is running. Copy its address from **Connect → Drivers**.
2. **Network Access → Add IP Address → 0.0.0.0/0**. Render's free plan has no fixed address to list instead. The database
   password is then the only lock, so use a long random one.

## 2. Render

1. **New → Blueprint**, and choose this repository. It reads `render.yaml`.
2. Paste the Atlas address into **MONGODB_URI** when asked. It belongs only there, never in the repository.
3. When it is live, open `https://zaikora-server.onrender.com/api/health`. It should say `"db":true`.

If Render gives the service a different address, put that one in `vercel.json` and push.

## 3. Vercel

**Add New → Project**, choose this repository, **Deploy**. `vercel.json` holds every setting; there are no variables to add.

## Good to know

- Render's free plan sleeps after 15 quiet minutes and takes about a minute to wake. The sign-in screen says so and carries on by
  itself. Guests can play straight away, and the game works even if the save server is down.
- Phones and tablets can play it with on-screen buttons ([PHONE.md](PHONE.md)). On an iPhone, "Add to Home Screen" gives full screen.
- Logins are limited to 10 a minute per player address and per account.
