# Super Admin development demo data

The separate Super Admin fixture is intentionally limited to the local `hrm_dev` PostgreSQL database and `NODE_ENV=development`. It creates fictional organizations, demo catalogue plans/prices, subscriptions, pending/failed payment records marked with provider `demo`, and a seed audit entry. It does not seed successful or provider-verified payments.

Run from the repository root after setting the local API environment:

```powershell
$env:NODE_ENV = 'development'
pnpm --filter @hrm/api demo:seed:super-admin
```

The seed uses reserved demo slugs/keys and idempotent upserts. If a reserved key is already associated with a different entity, the transaction fails without continuing. It never changes existing records on conflict. It does not seed users, invoices, usage, notifications, or payment-success history because the current schema does not provide a supported entity/relationship for those fixture records.
