# Generated API contracts

Do not edit the contract copy by hand.

```bash
cd backend
pnpm gen:contracts
```

The backend owns the schemas in `backend/packages/contracts/src`. The portal
imports the generated copy in this directory so it never imports backend source
or backend-only dependencies.
