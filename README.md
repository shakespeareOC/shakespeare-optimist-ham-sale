# Shakespeare Optimist Club Ham Sale

A large, plain order page for the club’s bi-annual ham sale in Shakespeare, Ontario, plus a small desk for the person running the sale.

Customers enter their name, phone, and email, choose bone-in hams, boneless / Black Forest hams, and optional sauerkraut, pick a pickup day, say which member they know, and choose e-transfer or cash at pickup. An optional box lets them ask to hear about future club fundraising events. That choice is saved on the order, shown on the desk, and included in the CSV as `notify_events`. The named member gets an email with Approve and Decline buttons. One tap records the answer. E-transfer deposits can be matched to an order and marked paid.

Prices are in Canadian dollars. The first launch creates the three products and the starting member list, with no sample orders. Add anyone else, with their email, from the desk.

## Run it on a Mac or PC

Install [Node.js 22](https://nodejs.org/) or newer. Then, in this folder:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:4721. The member desk is the link at the bottom of the order page.

Edit `.env.local` and set `ADMIN_PASSWORD` to a phrase the person running the sale can remember. Change it before the site is shared.

For the real sale weekend:

```bash
npm run build
npm start
```

That listens on port 3000 unless you set `PORT`.

## Email

When someone orders, the app emails the member they named. If they pick “I don’t know a member”, or that member has no email yet, the message goes to the club email in Settings.

Set one of these in `.env.local`. Also set `PUBLIC_BASE_URL` to the public site address, with no slash at the end, so the Approve and Decline links open the real site.

**Resend** (simple, has a free tier):

```bash
RESEND_API_KEY=re_xxxxxxxx
EMAIL_FROM="Shakespeare Optimist Club <orders@yourdomain.com>"
PUBLIC_BASE_URL=https://hams.example.com
```

**Any normal email account (SMTP):**

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=an-app-password
EMAIL_FROM="Shakespeare Optimist Club <you@gmail.com>"
PUBLIC_BASE_URL=https://hams.example.com
```

If neither is set, messages are saved on the desk under Saved emails. The Approve and Decline buttons still work from there. That is only for trying the site. Hook up Resend or SMTP before real orders.

You can also set `APPROVAL_WEBHOOK_URL` and `APPROVAL_WEBHOOK_SECRET`. Each new order is posted there as JSON with `eventType` set to `order.created`. If the order names Gary W, the payload includes `skipEmail: true` so no approval email goes to Gary. When an order is approved, declined, marked paid, or marked picked up, the same address gets `eventType` set to `order.updated`. Both requests are signed in the `X-HamSale-Signature` header. The desk still keeps a copy of approval messages under Saved emails, except for orders that name Gary W.

Customers are emailed when their order is approved or declined. Turn that off in Settings if you do not want it.

## E-transfer matching

The order confirmation tells people the e-transfer address from Settings (a placeholder until the club puts in its own account) and asks them to put their name and the word Ham in the message.

An outside helper can tell the site about each deposit:

```bash
curl -X POST "$PUBLIC_BASE_URL/api/payments" \
  -H "Authorization: Bearer $PAYMENTS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"senderName":"Jordan Lee","amount":40,"memo":"Jordan Lee Ham","date":"2026-12-10"}'
```

Set `PAYMENTS_API_KEY` in `.env.local` to a long random string. The amount is in dollars and must match the order total. The sender name or the message must match the customer. If one order fits, it is marked paid. If none or several fit, it stays on the desk under “E-transfers that did not match”, where you can attach it by hand.

## Where orders are saved

Orders are kept in one SQLite file. Set `SQLITE_PATH` to choose the file. If it is unset, the app uses `/tmp/ham-sale.db` and creates the folder if needed.

To start over, stop the app and delete that file. The next launch puts the hams and the starting member list back, with an empty order list.

## Deploy

Docker:

```bash
docker build -t ham-sale .
docker run -d --name ham-sale \
  -p 8080:8080 \
  -e ADMIN_PASSWORD='a-phrase-you-can-remember' \
  -e PAYMENTS_API_KEY='a-long-random-string' \
  -e PUBLIC_BASE_URL='https://hams.example.com' \
  -e EMAIL_FROM='Shakespeare Optimist Club <orders@yourdomain.com>' \
  -e RESEND_API_KEY='re_xxxxxxxx' \
  -v ham-sale-data:/data \
  ham-sale
```

The app listens on port 8080. The database is in the `ham-sale-data` volume. If the site is served with https, also pass `-e COOKIE_SECURE=true`. Leave that off when people open the site with `http://` on the hall Wi-Fi, or the desk login will not stick.

On Render, use Node 22, build with `npm install && npm run build`, start with `npm start`, and set the health check to `/api/health`. Set `SQLITE_PATH` if the database should live somewhere other than `/tmp/ham-sale.db`.

Member approval emails are not stored in this repository. Set `APPROVER_EMAILS_JSON` as a private environment variable: a JSON object whose keys are the exact member display names and whose values are those members’ emails. On startup, any member whose email is still blank is filled from that object. Names are matched without regard to case. An email already saved on the desk is left alone. Members omitted from the object stay blank. Invalid or missing JSON is ignored and does not stop the site from starting.

## Already filled in

| | |
| --- | --- |
| Bone-in ham | $20, about 2–3 lb |
| Boneless / Black Forest ham | $20, about 2–3 lb |
| Sauerkraut | $5, from Tavistock Men’s Club |
| Orders due | Wednesday, January 13, 2027, 11:59 p.m. Eastern |
| Pickup | January 13 and January 20, 2027, Shakespeare Optimist Hall |
| Questions | Gary W, 519-272-9140 |
| E-transfer address | Set `ETRANSFER_EMAIL` before the first launch, or change it in Settings |
| Club email | Set `ADMIN_EMAIL` before the first launch, or change it in Settings |

Gary W, Trevor Glaab, Jeremy Witzel, and the Optimist Club Treasurer are on the member list with no email addresses in the source. Set `APPROVER_EMAILS_JSON` on the server, or add each member’s email from the desk. An order that names Gary W stays on the desk and does not send an approval email.
