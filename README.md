# Additive Factory
 
## Browser demo (matches the hosted preview)
Run `npm ci` and `npm run build` from a fresh checkout, then run `npm run demo` with Node 24 and open http://127.0.0.1:3001/ or /admin/ on that address.  Demo edits and enquiries stay in browser storage. src/app.jsx builds into dist/.

## Repository structure

```
api/             Vercel serverless CMS endpoint
content/         Catalogue, default content and route definitions
docs/licenses/   Font licenses
public/          Static images, studio media and HTML template
scripts/         Build, demo server and studio asset generation
server/          Node/SQLite backend and shared CMS helpers
src/             React application entry points
  components/    Shared website sections
  features/      Admin, gallery, quote and studio UI
  motion/        Entrance and page transitions
  styles/        Site stylesheets
  three/         Knot, scene, model import and animation engines
  utils/         Shared utilities
tests/           Import and mesh rendering regression tests
```

Run commands from the repository root. `npm run build` produces the same
`dist/` static site and bundled files in `public/`; `npm test` builds and
runs the 3D regression tests. Generated output, local dependencies, database
files and environment files are excluded from source control.

## Source files
src/components/Guide.jsx contains the 15 SVG animations and captions. src/three/knot/model.js contains the Three.js hero. Both versions use src/styles/style.css. Run `npm ci` and `npm run build` only when rebuilding from source.

## Separate Node and SQLite version
src/backend-app.jsx builds into public/. server/server.cjs serves the site and stores enquiries and content.

Use Node.js 24 LTS. Build the site first with `npm ci` and `npm run build`. From this extracted folder in Windows PowerShell run

    $env:ADMIN_PASSWORD = Read-Host "Choose a private admin password (14+ characters)"
    npm start

Visit http://127.0.0.1:3000 and http://127.0.0.1:3000/admin . Keep the terminal open. Use Ctrl+C to stop. Set the same password environment variable on each restart. Use a long random password without surrounding spaces.

The editor publishes text immediately and stores enquiries in factory.db. Back up that file while stopped. Refresh the inbox manually. No email delivery, user roles or draft history. Catalogue adapted from https://www.additivefactory.in/ and its services, industries, about and contact pages. Confirm timing and commercial details before launch. Use a fresh folder. Existing saved content overrides content/catalogue.json. The model is illustrative.

For source changes run npm ci then npm run build. Edit src/app.jsx, src/three/knot/model.js and src/styles/style.css. The backend uses built-in Node SQLite. Use a persistent writable directory with a single server process. Before public use configure HTTPS via reverse proxy, individual client throttling, secure secrets, database backups and privacy/retention terms. The demo limiter counts requests per connection IP including a shared proxy. HOST and PORT can override the local listener.

src/components/Facility.jsx contains the animated layer study and six process diagrams. Edit facility, equipment1–6 and spec1–6 in the CMS.

## Interactive studio
src/features/studio/Studio.jsx builds the 3D service scenes, sample finishes and local STL/OBJ viewer. src/three/studio/Software.js provides a simplified renderer when WebGL2 is unavailable. Large meshes may show fewer faces in software mode. Dimensions are axis-aligned bounds in the file's coordinate units. Choose units before submitting. The previews and material colours are illustrative. Prices require manual review.

The browser demo keeps metadata only. In the backend edition, submitting the form stores an optional attachment with the enquiry in SQLite. Sign in at /admin/ and use Download in Enquiries. Only test with non-sensitive samples. Before opening uploads to the public add storage quotas, malware scanning, stronger server-side file validation, retention rules and access controls.

## V9 dashboard
Open /admin/ and choose Load sample leads in demo mode. Remove samples clears only those fictional records. The backend uses actual enquiries and requires the password. Back up factory.db before upgrading an existing installation. Run V9 with that database in the app directory to retain existing enquiries.

Choose an enquiry to enter status, internal notes, follow-up date and an INR total. Enter the scope, delivery, tax and validity terms manually. Save & print PDF opens the browser print dialog. Choose Save as PDF. The quote includes only the service summary, customer email, terms, total, reference and business contact details. There is one editable quote per lead, no automatic delivery or version history. CSV exports exclude staff notes but include customer details. Keep exports private. Follow-ups appear on the dashboard without external notifications.

## V10 service pages
Choose Explore next to any service, or open /services/industrial-3d-printing/ directly. Each page includes the model, a checklist, two FAQs and a quote form. Edit the copy under Site content using the individual service tabs. content/routes.json defines stable addresses. npm run build regenerates the HTML entry points and metadata from content/catalogue.json via scripts/pages.cjs. Changes saved through the dashboard update the live page in the browser. Review the new example copy before public use.

## V10.1 interactive service studies
Each service has its own #lab section, three selectable application guides and four process milestones. src/components/Lab.jsx provides the animations and examples. The service tabs in Site content use title | description for the new two-part fields. The sample geometry and numbers are educational, not facility specifications, production estimates or pricing rules. Check technical copy with the business before a public launch.

Images tab in /admin/ supports 12 captioned photos on the home and service pages. Use Save images to apply edits. Demo images use IndexedDB on this origin. The Node backend uses factory.db. Keep the database private and backed up.
Binary STL limit 50 MiB, OBJ or text STL 8 MiB, 1,050,000 triangles maximum. Only the Node backend stores files. Configure request size limits for base64 overhead (70 MB) and storage quotas before public use.

Vercel shared CMS
Set CMS_ADMIN_PASSWORD (random, production only) and connect a private Vercel Blob store with BLOB_READ_WRITE_TOKEN before building. Never expose either value to frontend code. With both variables, the Vercel build enables shared site text and gallery publishing at /admin/. Without them the static demo stays local. The public API serves published content only. Old demo edits are not imported. Enquiries, samples and quotes remain browser-only in the Vercel build. The separate SQLite app is unchanged.
