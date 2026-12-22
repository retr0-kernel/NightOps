# NightOps

The first on-call engineer that knows your company's history.

**Plan:** [docs/NIGHTOPS_PLAN.md](docs/NIGHTOPS_PLAN.md)  
**API (v1.2):** [docs/API_CONTRACT.md](docs/API_CONTRACT.md)  
**Frontend integration (Aryan — start here):** [docs/FE_INTEGRATION.md](docs/FE_INTEGRATION.md)  
**Backend status:** [docs/BACKEND_STATUS.md](docs/BACKEND_STATUS.md)  
**Backend deploy:** [docs/BACKEND_SETUP.md](docs/BACKEND_SETUP.md)  
**Deploy rules:** [docs/DEPLOY_ETIQUETTE.md](docs/DEPLOY_ETIQUETTE.md)  
**Team access (invite Aryan):** [ARYAN_DEMO_ACCESS.md](ARYAN_DEMO_ACCESS.md)

**Ship:** Dec 22 afternoon (IST).  
**Dev site:** `one-atlas-m9n5q.atlassian.net` · **Worker:** `https://nightops-demo.krish22092003.workers.dev`  
**Demo script:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) · **E2E smoke:** [docs/E2E_SMOKE_TEST.md](docs/E2E_SMOKE_TEST.md) · **UI handshake stuck?** [docs/FORGE_UI_LOADING.md](docs/FORGE_UI_LOADING.md) · **Rovo/MCP/TWG:** [docs/ROVO_MCP.md](docs/ROVO_MCP.md)

```bash
npm run preflight              # unit tests + Worker HTTP smoke
npm run smoke:worker           # optional: NIGHTOPS_CLOUD_ID=… after Connect Worker
npm run smoke:webtrigger       # needs NIGHTOPS_WEBTRIGGER_URL
```