# Google Search Console – xedimocchau.com
1. Enable Google Search Console API in a Google Cloud project.
2. Create a dedicated service account and grant its email access to the verified Search Console property (domain property sc-domain:xedimocchau.com or URL-prefix https://xedimocchau.com/).
3. Store the service-account JSON as a **server-only sensitive** Vercel Production environment variable GSC_SERVICE_ACCOUNT_JSON. Never put this key in GitHub, a public VITE_ variable, or chat. Optional GSC_PROPERTY selects the property; default is the domain property.
4. The dashboard reads finalized web performance data via read-only OAuth scope. Optional GSC_ALLOW_SITEMAP_SUBMIT=true enables the admin-only explicit submission button, which requires suitable Search Console write permission. Ordinary publishing updates the public sitemap without another submission or deployment.
5. Verify live data in Admin → SEO after redeploy. Google decides crawling, indexing and ranking; sitemap is a discovery hint. Data can lag several days and is reported in Pacific time. No quota or rank guarantee.
6. Separate site traffic dashboard requires its existing persistent analytics backend; Search Console clicks are not total visitors.

## Site traffic without Firebase
Production Vercel Web Analytics is the traffic source; SEO HTML pages use its script. The legacy Firestore SPA tracker is disabled unless VITE_ENABLE_SITE_ANALYTICS=true. The daily ChatGPT task uses Vercel's read-only analytics tools, independently of Search Console. The administrator can open the Vercel dashboard from the website. Never equate Google referral attribution with verified organic traffic.
