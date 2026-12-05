# Tailor Desk

A web app for a tailoring shop: clients, measurements, orders, costs and invoices
sent to clients on WhatsApp. It works on phones (installable to the home screen)
and laptops, and keeps data online so both stay in sync.

```
app/                 React + Vite web app (the code)
supabase/schema.sql  database tables and security rules
design/              the screen designs
```

## 1. Create the database (once)

1. Sign up at https://supabase.com and create a new project (free plan is fine).
2. In the project, open **SQL Editor → New query**, paste everything from
   `supabase/schema.sql` and press **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the
   **anon public** key.
4. In the `app` folder, copy `.env.example` to `.env.local` and paste the two values.

Optional: under **Authentication → Sign In / Providers → Email** you can turn off
"Confirm email" if you don't want to confirm the email address when signing up.

## 2. Run it on your computer

```powershell
cd app
npm install
npm run dev
```

Open http://localhost:5173, create an account and start adding clients.

## 3. Put it online (so you can use it on your phone)

Host it free on Netlify.

**Quick way (drag and drop):**

1. In the `app` folder run `npm run build`. This makes the `app/dist` folder with your
   Supabase keys built in (they come from `app/.env`).
2. Sign in at https://app.netlify.com, open **Sites → Add new site → Deploy manually**
   and drag the `app/dist` folder onto the page.
3. To update the site later: run `npm run build` again, open the site's **Deploys** tab
   and drag the new `dist` folder there.

**Automatic way (later, once the code is on GitHub):** connect the repository in
Netlify with base directory `app`. `app/netlify.toml` already sets the build command and
page routing. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under
**Site configuration → Environment variables**.

After the first deploy, put your Netlify address (e.g. `https://house-of-kayy.netlify.app`)
in Supabase under **Authentication → URL Configuration → Site URL**, so password-reset
links open the live app.

On your phone, open the link and choose **Add to Home Screen**.

## How sending on WhatsApp works

- **Phone:** "Open WhatsApp & send" opens the share sheet with the invoice PDF or
  image attached. Pick WhatsApp, then the client's chat. The message is also copied,
  in case WhatsApp drops the text when a file is attached.
- **Laptop:** WhatsApp links cannot carry files, so the invoice is downloaded and
  WhatsApp opens with the message ready. Attach the file with the paperclip.
