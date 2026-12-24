# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
## Production Deployment (`offer.activusdesignbuild.in`)

### Environment Variables
Copy `.env.example` to `.env` and fill in:
- `VITE_API_URL`: Backend API base URL (e.g., `https://offer.activusdesignbuild.in/api` or server port)
- SQL Server (`OfferSuite`) connection credentials for `server/index.js`

### Run Commands
- **Frontend build:** `npm run build`
- **Backend server:** `node server/index.js` (default port `5000`)

### Post-Deploy Smoke Test
1. Open `offer.activusdesignbuild.in` and verify login works.
2. Create one test offer and confirm the `AIDB-LN26NNN` offer number generates properly.
3. Download **Offer PDF**, **Appt. PDF**, and **Export CSV** (verify columns split properly in Excel).