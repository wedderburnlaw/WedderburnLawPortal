# Moving wedderburnlaw.com from Cloudflare to Vercel (domain stays at GoDaddy)

**Today:** your domain is registered at GoDaddy, but its DNS (the address book that says where the
website and email live) is run by **Cloudflare**, in an account set up by the person who helped you before.

**After this:** GoDaddy runs the DNS again (you can see and change it yourself), the website points to
**Vercel**, and your **Microsoft 365 email keeps working exactly as now**.

> The order matters: enter all the records at GoDaddy **first** (step 2), switch the nameservers **last** (step 3).
> That way there is no moment where email or the website has nowhere to go.

Time: about 20 minutes of clicking, then up to a few hours for the internet to catch up.

---

## Step 1 — Open the DNS page at GoDaddy

1. Go to **godaddy.com** → **Sign in**.
2. Click your name (top right) → **My Products**.
3. Next to **wedderburnlaw.com**, click **DNS** (or the three dots ⋯ → **Manage DNS**).
4. Stay on the **DNS Records** tab. GoDaddy may show a banner saying these records aren't in use because
   the nameservers point elsewhere — that's expected. You can still edit them, and they take effect in step 3.

## Step 2 — Make the records match this list exactly

First **delete** anything already there that clashes with the list below — usually:
- an **A** record for `@` pointing to *Parked* or any other address,
- a **CNAME** for `www` pointing to `@` or anywhere else,
- any other **MX** record, and any other TXT record starting `v=spf1`.

(Leave GoDaddy's **NS** and **SOA** records alone — you can't change those anyway.)

Then click **Add New Record** for each row. *Name* is called "Host" or "Name" at GoDaddy. Use `@` for the bare domain.
TTL: choose **1 Hour** (or leave the default).

### The website (Vercel)

| Type | Name | Value |
|---|---|---|
| A | `@` | `216.198.79.1` |
| A | `@` | `64.29.17.1` |
| CNAME | `www` | `d17f742846fcccc4.vercel-dns-017.com` |

### Email — Microsoft 365 (copied from your current settings; do not skip any)

| Type | Name | Value | Extra |
|---|---|---|---|
| MX | `@` | `wedderburnlaw-com.mail.protection.outlook.com` | Priority **0** |
| TXT | `@` | `v=spf1 include:spf.protection.outlook.com -all` | |
| TXT | `@` | `NETORG20627802.onmicrosoft.com` | |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; adkim=r; aspf=r; rua=mailto:dmarc_rua@onsecureserver.net;` | |
| CNAME | `autodiscover` | `autodiscover.outlook.com` | |

### Microsoft Teams / Skype (copied from your current settings)

| Type | Name | Value | Extra |
|---|---|---|---|
| CNAME | `lyncdiscover` | `webdir.online.lync.com` | |
| CNAME | `sip` | `sipdir.online.lync.com` | |
| SRV | Service `_sip`, Protocol `_tls`, Name `@` | Target `sipdir.online.lync.com` | Priority 100, Weight 1, Port 443 |
| SRV | Service `_sipfederationtls`, Protocol `_tcp`, Name `@` | Target `sipfed.online.lync.com` | Priority 100, Weight 1, Port 5061 |

*Not copied on purpose:* three records for **Resend** (`resend._domainkey`, and `send` MX/TXT). They belonged to the old
site's contact form. The new site sends email through your Microsoft 365, so they are no longer needed.

**Check your work:** the list should now have 12 records (plus GoDaddy's NS/SOA). Compare it line by line with the tables above.

## Step 3 — Switch the nameservers back to GoDaddy (this makes it live)

1. On the same DNS page, open the **Nameservers** tab → **Change Nameservers**.
2. Choose **GoDaddy Nameservers (recommended)** → **Save** → confirm (**Continue** / **Yes**).
3. It will say it can take up to 48 hours. In practice it's usually 15 minutes to a few hours.

## Step 4 — Check everything (after about an hour)

1. **Website:** open **https://wedderburnlaw.com** — you should see the new site.
   In Vercel → project **wedderburn-law-portal** → **Settings → Domains**, both addresses should show **Valid Configuration**.
   Vercel adds the security certificate (the padlock) by itself within a few minutes.
2. **Email:** send an email **to** info@wedderburnlaw.com from a personal account, and **reply** from Outlook. Both should arrive.
3. **Tell me** — I'll then:
   - set `SITE_URL` in Vercel to `https://wedderburnlaw.com` and redeploy, so links in emails use your real address;
   - check the DNS records from the outside to confirm nothing is missing.

## If something looks wrong

- **Email stopped arriving:** compare the MX and TXT rows with the table above — that's almost always a typo or a missing record.
  Fix it at GoDaddy; it recovers on its own within the hour.
- **Website shows the old site or "parked" page:** wait a little longer; if it persists after a few hours, check the two **A** records and the **www CNAME**.
- **Need to undo:** set the nameservers back to `mia.ns.cloudflare.com` and `benedict.ns.cloudflare.com` — everything returns to how it was
  (as long as the old Cloudflare account still exists).

Afterwards you can ask the person who set up Cloudflare to remove wedderburnlaw.com from their account. It no longer does anything.
