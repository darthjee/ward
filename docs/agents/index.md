# Documentation Index

Fast, link-only table of contents for `docs/agents/`. Fetch this first to decide what to open.
For a short abstract of each doc's content, see [summary.md](summary.md) instead.

## Architecture

- [Folder Structure](folder-structure.md)
- [Flow](flow.md)
- [Architecture](architecture.md)
- [Modular Pattern](architecture/modular-pattern.md)
- [API Caching](architecture/caching.md)
- [Modules](modules/)
  - [Auth](modules/auth.md)
    - [Routes](modules/auth/routes.md)
    - [Entities](modules/auth/entities.md)
    - [JWT/refresh-token flow](modules/auth/jwt-refresh.md)
    - [Device-authorization flow](modules/auth/device-authorization.md)
    - [Admin authorization and events](modules/auth/admin-and-events.md)
    - [User approval](modules/auth/user-approval.md)
    - [Organizations](modules/auth/organizations.md)
      - [Owner context](modules/auth/organizations/owner-context.md)
      - [Security](modules/auth/organizations/security.md)
  - [Mail](modules/mail.md)
  - [Pidgey](modules/pidgey.md)
  - [Bank](modules/bank.md)
    - [Accounts](modules/bank/accounts.md)
    - [Categories](modules/bank/categories.md)
    - [Transactions](modules/bank/transactions.md)
    - [Debt accounts](modules/bank/debt.md)
    - [Investment accounts](modules/bank/investment.md)
    - [Credit card accounts](modules/bank/credit-card.md)
    - [Provider-expense accounts](modules/bank/provider-expense.md)
    - [Transfers](modules/bank/transfers.md)
      - [Model](modules/bank/transfers/model.md)
      - [Operations](modules/bank/transfers/operations.md)
      - [Cross-cutting](modules/bank/transfers/cross-cutting.md)
    - [Bills](modules/bank/bills.md)
      - [Provider bills](modules/bank/bills/provider-bills.md)
      - [Payments](modules/bank/bills/payments.md)
      - [Calendar](modules/bank/bills/calendar.md)
    - [Reconciliation](modules/bank/reconciliation.md)
      - [Model](modules/bank/reconciliation/model.md)
      - [Lifecycle and locks](modules/bank/reconciliation/lifecycle-and-locks.md)
      - [Operations](modules/bank/reconciliation/operations.md)
      - [Decisions](modules/bank/reconciliation/decisions.md)
    - [UI](modules/bank/ui.md)
      - [Linked transfers](modules/bank/ui/linked-transfers.md)
      - [Reconciliation](modules/bank/ui/reconciliation.md)
      - [Providers and bills](modules/bank/ui/providers-and-bills.md)
      - [Calendar page](modules/bank/ui/calendar.md)
- [Routes](backend/routes.md)
  - [Auth routes](backend/routes/auth.md)
  - [Admin routes](backend/routes/admin.md)
  - [Bank routes](backend/routes/bank.md)

## Conventions

- [Contributing](contributing.md)
- [Product Definitions](product.md)
- [Issue Enhancement](issue-enhancement.md)
- [Arcanum Split Issue](arcanum-split-issue.md)
- [Environment Variables](environment-variables.md)
- [Deployment](deployment.md)
  - [Pipeline](deployment/pipeline.md)
  - [Render](deployment/render.md)
  - [SSH host](deployment/ssh-host.md)
  - [Security](deployment/security.md)
  - [Releasing](deployment/releasing.md)

## External tooling

- [External Tooling](external.md)
- [Cache Warmer](cache-warmer.md)

## Specs, Plans & Issues

- [Specs](specs.md)
- [Plans](plans/)
- [Issues](issues/)

## Meta

- [Summary](summary.md)
