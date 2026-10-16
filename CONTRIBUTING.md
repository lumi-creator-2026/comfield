# Contributing to Comfield

Thanks for helping. Comfield aims to stay easy to run for people who aren't developers, so changes should keep `npm install && npm start` working on Windows, macOS and Linux.

## Set up

```bash
git clone https://github.com/synthetic-ape/comfield.git
cd comfield
npm install
npm run setup:local   # optional: local open-weights models
npm run dev           # API on :5177 with reload, UI on http://localhost:5173
```

## Before you open a pull request

```bash
npm run typecheck
npm test
```

`npm test` needs no API key and no GPU. It validates every Comfy Router request body against the model's published schema and checks every workflow graph for broken bindings.

## Common changes

- **Add a cloud model:** add a `RouterModelDef` in `server/src/models/router.ts`. Its `build()` maps Comfield's request to the model's native body; check the model's schema at `https://docs.comfy.org/router-schemas/<provider>/<model>.json`. The tests pick it up automatically.
- **Add an open-weights model:** add an API-format workflow with bindings in `workflows/` (see [workflows/README.md](workflows/README.md)) and a family entry in `server/src/models/workflows.ts`.
- **Add a camera motion or style:** edit `shared/presets.ts`. Camera motions also need a preview animation class in `web/src/styles.css`.
- **UI copy:** sentence case, plain verbs, say what happens. Errors explain what went wrong and how to fix it.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.

## Reporting bugs

Open an issue with what you did, what you expected, what happened, your OS and GPU, and the server log from the terminal running Comfield.
