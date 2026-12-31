# Graph Report - ward  (2026-12-30)

## Corpus Check
- Large corpus: 1579 files · ~646,452 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 7874 nodes · 25478 edges · 263 communities (224 shown, 39 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 866 edges (avg confidence: 0.85)
- Token cost: 706,549 input · 0 output

## Community Hubs (Navigation)
- Transfers and Transfer Links
- Owner Context and Controllers
- Error Codes and Auth E2E
- Account Test Setup
- Provider Bills and Calendar
- Reconciliation Lifecycle
- Frontend Owner Context Specs
- Bank Module Wiring
- Frontend Account Form Fields
- Bank Routes and Owner Scope
- App Module and Guards
- Frontend Load Effects
- Frontend API Clients
- Transaction and Account Entities
- Cache Policy Coverage
- Hash Routing and Context Switcher
- Account Detail Page
- Device Authorization Requests
- Frontend Date and Money Format
- Organizations and Admin
- Ledger Form
- Users and Admin Service
- Bank Test App Harness
- Database Migrations
- Account Type E2E
- App Shell and NotFound
- Account Service
- Bank Form Components
- Calendar List UI
- Release Script Tests
- Account Form Pages
- Reconciliation and Lock E2E
- Auth and Bank Module Docs
- Link Transfer Modal
- Provider Bill Service
- Provider Pages and Handoff
- DB Integration Test Support
- API Errors and Session Expiry
- Fake Window Test Support
- User Entity and Password Reset
- Ledger Query and Response
- Bank List Pages and Alerts
- Transfer Form
- Bill Payment Writer
- Accountant Charges Queries
- Ledger Table Rows
- Backend Package Dependencies
- Reconcile and Statements UI
- Auth Controller
- Auth Sessions and Refresh Tokens
- Debt Account Type
- My Account Service
- Provider Expense Accounts
- User Edit Forms
- Bill Form
- Release Scripts
- Fake Query Runner
- Confirm Modal
- Account DTOs
- Investment Account Type
- frontend/package.json
- AccountantHandoffController.js
- LoginModalController.js
- classifyError()
- field-validators.ts
- accountant-charges-query.dto.ts
- ReconcileController
- pidgey.module.ts
- BillHistoryHelper.jsx
- Header.jsx
- LedgerFormHelperSpec.js
- request-logging.e2e-spec.ts
- DisplayLocale.js
- @nestjs/config
- AdminUsersController
- AccountShortcuts()
- bill-payments.history.e2e-spec.ts
- LoggerService
- compilerOptions
- OrganizationPagesSpec.js
- base()
- AccountEditFormController
- AccessTokenCookieTest
- category.service.ts
- mail.module.ts
- CacheInvalidationMiddlewareTest
- MailService
- ApiClient.js
- Bank Routes
- Tent\Models\ProcessingRequest
- LoginModalController
- LoginModal.jsx
- http-exception.filter.ts
- Backend Routes Index
- OwnerContextProvider.jsx
- mail.config.ts
- isSessionExpired()
- DomainHashTestRequest
- ExpiredTokenCacheBypassMiddlewareTest.ph
- reconciliation.dto.ts
- 20261117120025-bank-expand-provider-bill
- ReconciliationQuery
- useCategoryForm.js
- ExpiredTokenCacheBypassMiddlewareTest
- todayUtc()
- InvestmentShortcutsSpec.js
- dependencies
- CreateTransactionDto
- template-registry.ts
- bank-e2e.ts
- Tent Middlewares
- PHPUnit\Framework\TestCase
- in-memory-bank-repos.ts
- ProviderBillsControllerSpec.js
- CalendarActionsController.js
- CategoryFieldHelper.jsx
- .build()
- Deployment
- transferErrors.js
- origin.guard.ts
- mail.fixtures.ts
- transferE2e()
- jobs
- AccountantClient.js
- BillHistoryControllerSpec.js
- ReconcileControllerSpec.js
- proxy agent (Claude)
- BillService
- bank-contract-provider-bills-migration.s
- bills.crud.e2e-spec.ts
- jwt.guard.spec.ts
- architect agent (Claude)
- services
- backend_integration
- services
- Ward Request Flow
- Reconciliation entity (bank_reconciliati
- scripts
- engines
- base_prod_build
- ward_mysql
- Ward project instructions (AGENTS.md)
- frontend/eslint.config.mjs
- JwtGuard
- cors-config.ts
- provider-bills.integration-spec.ts
- release-image
- CategoryActionsControllerSpec.js
- StatementsHistoryControllerSpec.js
- StatementsHistoryHelperSpec.js
- CreateTransferDto
- mysql-ssl.ts
- image
- How to Use Navi (cache warmer)
- Bank UI
- jsx-loader.mjs
- deploy.sh
- UndeclaredOrgRoleController
- run
- Security Posture
- Cache Warmer
- Product Definitions
- LedgerFormControllerSpec.js
- ReconcileSectionHelperSpec.js
- AccountantHandoffHelperSpec.js
- workers
- render.sh
- Frontend architecture
- CreateProviderBillDto
- UpdateProviderBillDto
- 20261205120029-bank-link-bill-payment-tr
- architect agent (Copilot)
- Infra Architecture
- TransfersController (create transfer)
- Contributing Guidelines
- Bank Transfers
- Bank UI: Linked Transfers
- bank.config.ts
- settings.controller.ts
- 20261123120027-bank-create-reconciliatio
- 20261225120031-bank-create-categories.ts
- PolicyTestController
- image.sh
- dir
- yarn_project
- parameters
- ward_app
- Backend architecture
- API caching strategy
- Proxy Architecture
- Deployment — Releasing
- Navi YAML configuration (clients and res
- Mail Module
- BankAccountDetailController
- BankAccountDetailHelperSpec.js
- nest-cli.json
- CreateBillDto
- UpdateBillDto
- provider-bills-summary.query.ts
- reconciliation-eligibility.ts
- 20261201120028-bank-create-transfers.ts
- tags
- backend agent (Claude)
- frontend agent (Claude)
- ward_tests
- Environment Variables
- navi-hey-client
- Tent Complete Example Layout
- dependencies
- LedgerTableHelperSpec.js
- Filesystem mail templates and template r
- resolutions
- 20260903120008-auth-create-authorization
- proxy_extension_tests
- ward_prod_app
- ward_proxy
- Tent: Creating Request Hashers
- c8
- scripts
- AccountHeaderHelperSpec.js
- 20261108120022-bank-add-schedule-fields.
- ProtectedTestController
- base_build
- Ward README
- Backend Modular Pattern
- ignored_matches
- default
- Frontend role permissions can(role, acti
- jest.integration.config.mjs
- OrganizationNameDto
- CreateCategoryDto
- transfer-description.ts
- AdminReviewContext
- build-and-release
- coverage-final
- upload_proxy_files
- base
- circleci
- scripts_tests
- ward_navi
- ward_phpmyadmin
- ListAccountsQueryDto
- proxy_tests
- Navi Reference
- StubUserGuard
- jasmine
- init_project.sh
- server.sh
- Text-only template fixture: body
- check_backend.sh
- check_cache.sh
- check_frontend.sh
- check_infra.sh
- check_proxy.sh
- Commit message template 2.0
- Ward pixel-art gate illustration (locked
- Missing-subject template fixture: body
- Pull request template

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 317 edges
2. `renderedOutput()` - 231 edges
3. `OwnerContext` - 222 edges
4. `Account` - 203 edges
5. `typeorm` - 197 edges
6. `react` - 172 edges
7. `send()` - 131 edges
8. `Transaction` - 113 edges
9. `base()` - 104 edges
10. `BillPayment` - 90 edges

## Surprising Connections (you probably didn't know these)
- `Backend-declared X-Cache-Invalidate, cleared by proxy` --references--> `CacheInvalidationInterceptor`  [EXTRACTED]
  docs/agents/architecture/caching.md → backend/src/core/cache/cache-invalidation.interceptor.ts
- `architect agent (Copilot)` --semantically_similar_to--> `architect agent (Claude)`  [INFERRED] [semantically similar]
  .github/agents/architect.agent.md → .claude/agents/architect.md
- `backend agent (Copilot)` --semantically_similar_to--> `backend agent (Claude)`  [INFERRED] [semantically similar]
  .github/agents/backend.agent.md → .claude/agents/backend.md
- `data-access agent (Copilot)` --semantically_similar_to--> `data-access agent (Claude)`  [INFERRED] [semantically similar]
  .github/agents/data-access.agent.md → .claude/agents/data-access.md
- `frontend agent (Copilot)` --semantically_similar_to--> `frontend agent (Claude)`  [INFERRED] [semantically similar]
  .github/agents/frontend.agent.md → .claude/agents/frontend.md

## Import Cycles
- 2-file cycle: `backend/tests/support/bank/in-memory/in-memory-bank-repos.ts -> backend/tests/support/bank/in-memory/in-memory-category-repo.ts -> backend/tests/support/bank/in-memory/in-memory-bank-repos.ts`

## Hyperedges (group relationships)
- **Per-caller opt-in caching strategy** — claude_agents_cache_cache_policy_classes, claude_agents_proxy_cache_headers, claude_agents_cache_cachepolicyinterceptor, claude_agents_proxy_accesstokenrequesthasher, claude_agents_proxy_expiredtokencachebypassmiddleware, claude_agents_cache_navi_cache_warmer [EXTRACTED 1.00]
- **Organization-owned access control rules** — claude_agents_data_access_ownercontext_filtering, claude_agents_data_access_uniform_404, claude_agents_data_access_minorgrole, claude_agents_data_access_ownership_models [EXTRACTED 1.00]
- **Read-only reviewer agents reporting to architect** — claude_agents_security_security, claude_agents_data_access_data_access, claude_agents_cache_cache, claude_agents_architect_architect [INFERRED 0.85]
- **Tent per-caller caching and invalidation flow** — docs_agents_architecture_caching_opt_in_cache_headers, docs_agents_architecture_caching_per_caller_cache_key, docs_agents_architecture_caching_cache_classes, docs_agents_architecture_caching_owner_prefix_invalidation, docs_agents_architecture_caching_expired_token_bypass [EXTRACTED 1.00]
- **Design driven by the 512 MB hosting constraint** — readme_render_free_tier, docs_agents_architecture_lazy_modules, docs_agents_architecture_single_process_modular_monolith, docs_agents_architecture_nestjs_typeorm_choice [EXTRACTED 1.00]
- **Frontend session expiry handling** — docs_agents_architecture_frontend_auth_flow_session_recovery, docs_agents_architecture_frontend_api_errors_apierror_classification, docs_agents_architecture_frontend_auth_flow_login_modal [EXTRACTED 1.00]
- **User approval flow** — docs_agents_architecture_frontend_user_approval_awaiting_approval_view, docs_agents_backend_routes_auth_sessions_status_json, docs_agents_backend_routes_admin_approve_endpoint, docs_agents_backend_routes_admin_deny_endpoint, docs_agents_architecture_security_session_lookup_gate [INFERRED 0.85]
- **Per-caller proxy caching** — docs_agents_architecture_proxy_opt_in_cache, docs_agents_architecture_proxy_accesstokenrequesthasher, docs_agents_architecture_proxy_expired_token_bypass, docs_agents_architecture_proxy_cacheinvalidationmiddleware, docs_agents_backend_routes_bank_user_scoped_caching [INFERRED 0.85]
- **Bill payment to ledger and hand-off flow** — docs_agents_backend_routes_bank_bills_occurrence_generation, docs_agents_backend_routes_bank_bills_pay_skip_undo, docs_agents_backend_routes_bank_accountant_accountant_charges, docs_agents_backend_routes_bank_reconciliations_reconciliation_locks, docs_agents_backend_routes_bank_transactions_ledger_pagination [INFERRED 0.75]
- **Tagged release flow** — docs_agents_deployment_releasing_release_sh, docs_agents_deployment_pipeline_tags_only_deploys, docs_agents_deployment_pipeline_job_graph, scripts_deploy, docs_agents_deployment_render_server_sh, docs_agents_deployment_ssh_host_staging_directory, docs_agents_deployment_ssh_host_release_swap_rollback [INFERRED 0.95]
- **Cache warm-up via navi-client** — scripts_warm_navi_cache, docs_agents_external_navi_client_cli_usage_navi_client_cli, docs_agents_external_navi_client_reference_api_namespace, docs_agents_cache_warmer_navi_config [INFERRED 0.85]
- **Navi CI integration options** — docs_agents_external_navi_option_a_docker_image_option_a_docker_image, docs_agents_external_navi_option_b_nodejs_image_option_b_nodejs_image, docs_agents_external_navi_option_c_circleci_executor_option_c_circleci_executor [EXTRACTED 1.00]
- **Tent caching pipeline** — docs_agents_external_tent_middlewares_filecachemiddleware, docs_agents_external_tent_creating_request_hashers_requesthasher, docs_agents_external_tent_middlewares_filterqueryparamsmiddleware, docs_agents_external_tent_middlewares_cachecleanupmiddleware [EXTRACTED 1.00]
- **Ward request path through proxy and backend** — docs_agents_flow_request_through_tent, docs_agents_flow_global_guards, docs_agents_flow_lazy_module_loading, docs_agents_flow_x_cache_invalidate [EXTRACTED 1.00]
- **default_proxy built-in middleware stack** — docs_agents_external_tent_request_handlers_defaultproxyrequesthandler, docs_agents_external_tent_middlewares_renameheadermiddleware, docs_agents_external_tent_middlewares_setheadersmiddleware, docs_agents_external_tent_middlewares_filterqueryparamsmiddleware, docs_agents_external_tent_middlewares_filecachemiddleware [EXTRACTED 1.00]
- **Owner-context authorization flow** — docs_agents_modules_auth_organizations_owner_context_ownercontextguard, docs_agents_modules_auth_organizations_owner_context_organization_membership_lookup_port, docs_agents_modules_auth_organizations_owner_context_minorgrole_with_closed_by_default_coverage_spec, docs_agents_modules_auth_organizations_owner_context_ownerscopedcontroller [EXTRACTED 1.00]
- **Session gate and revocation** — docs_agents_modules_auth_jwt_refresh_session_lookup_gate_session_lookup_port, docs_agents_modules_auth_jwt_refresh_refresh_token_rotation_with_replay_detection, docs_agents_modules_auth_user_approval_user_status_lifecycle_pending_approved_denied, docs_agents_modules_auth_jwt_refresh_jwtguard [EXTRACTED 1.00]
- **Occurrence generation and payment** — docs_agents_modules_bank_bills_provider_bills_providerbill_entity_recurring_or_one_off, backend_src_bank_occurrence_generator, docs_agents_modules_bank_bills_payments_bank_bill_payments_row_with_unique_payment_keys, docs_agents_modules_bank_bills_payments_payment_plus_withdrawal_linked_pair [EXTRACTED 1.00]
- **Statement reconciliation flow** — docs_agents_modules_bank_reconciliation_model_reconciliation_entity, docs_agents_modules_bank_reconciliation_lifecycle_and_locks_statement_lifecycle, docs_agents_modules_bank_reconciliation_lifecycle_and_locks_lock_matrix, docs_agents_modules_bank_reconciliation_model_reconciliation_formulas, docs_agents_modules_bank_ui_reconciliation_reconcile_mode [INFERRED 0.85]
- **Linked transfer pair** — docs_agents_modules_bank_transfers_model_bank_transfers, docs_agents_modules_bank_transfers_model_pair_rule, docs_agents_modules_bank_transfers_operations_create_transfer, docs_agents_modules_bank_transfers_operations_link_unlink, docs_agents_modules_bank_transfers_operations_bill_payment_pair [INFERRED 0.85]
- **Pluggable email delivery** — docs_agents_modules_mail_mailservice, docs_agents_modules_mail_emailmethod, docs_agents_modules_mail_nativeemailmethod, docs_agents_modules_pidgey_pidgeymodule [INFERRED 0.85]

## Communities (263 total, 39 thin omitted)

### Community 0 - "Transfers and Transfer Links"
Cohesion: 0.04
Nodes (72): AccountTypeRegistry, billPaymentTransaction(), syncBillPaymentAmount(), transferAmountMismatch(), concurrentUpdate(), mapDeadlock(), transactionCleared(), LockedTransaction (+64 more)

### Community 1 - "Owner Context and Controllers"
Cohesion: 0.05
Nodes (12): MarkChargesResponse, BillHistoryResponse, CategoriesController, StatementResponse, ReconciliationsController, LedgerResponse, CachePolicy(), CurrentOwner (+4 more)

### Community 2 - "Error Codes and Auth E2E"
Cohesion: 0.04
Nodes (67): hashToken(), CATEGORY_CODES, ErrorCodes, registerAndLogin(), NOT_PENDING, expectRevokedForDeny(), GATE_401, tokenRowsOf() (+59 more)

### Community 3 - "Account Test Setup"
Cohesion: 0.04
Nodes (65): ACCOUNT_TYPE_HANDLERS, RegularAccountHandler, Category, allHandlers(), SENT_AT, reconciliationQuery(), setup(), loan (+57 more)

### Community 4 - "Provider Bills and Calendar"
Cohesion: 0.04
Nodes (75): AccountRef, accountRefsById(), withPayingAccounts(), BillHistoryRow, BillHistoryService, offSchedule(), onSchedule(), serializeBill() (+67 more)

### Community 5 - "Reconciliation Lifecycle"
Cohesion: 0.05
Nodes (46): AccountBalancesQuery, AccountPresenter, PresentAccountsOptions, PresentOneOptions, ReconciliationFields, linkedTransactions(), lockPaymentRows(), readTransferId() (+38 more)

### Community 6 - "Frontend Owner Context Specs"
Cohesion: 0.04
Nodes (72): BankMenu(), BANK_MENU_ENTRIES, BankMenuHelper, DEFAULT_OWNER_CONTEXT, OwnerContext, PERMISSION_DENIED_MESSAGE, BankAccountListHelper, BankAccountsLoader (+64 more)

### Community 7 - "Bank Module Wiring"
Cohesion: 0.04
Nodes (56): accountOwnerWhere(), COPIED_FIELDS, assertPayingAccountCurrency(), ownerOf(), AccountantChargeResponse, assertMarkable(), isMarkable(), MarkMode (+48 more)

### Community 8 - "Frontend Account Form Fields"
Cohesion: 0.04
Nodes (82): amountEntry(), commonEntries(), idEntry(), oneOffEntries(), recurringEntries(), textEntry(), validateBillFields(), changedFields() (+74 more)

### Community 9 - "Bank Routes and Owner Scope"
Cohesion: 0.06
Nodes (50): AccountantController, QUERY_PIPE, AccountsController, QUERY_PIPE, BankModuleLoader, BillPaymentsController, BillsController, QUERY_PIPE (+42 more)

### Community 10 - "App Module and Guards"
Cohesion: 0.03
Nodes (40): AppModule, buildJwtSignOptions(), DEFAULT_ACCESS_TOKEN_TTL_MS, BankRoutesModule, AdminGuard, readBooleanMetadata(), SessionClaims, VerifiedPayload (+32 more)

### Community 11 - "Frontend Load Effects"
Cohesion: 0.04
Nodes (68): BankClient, ProviderBillsClient, BankAccountDetail(), BankAccountDetailHelper, buildBillHistoryPageLoadEffect(), fetchBillHistoryPage(), readBillHistoryId(), useBillHistoryPage() (+60 more)

### Community 12 - "Frontend API Clients"
Cohesion: 0.03
Nodes (75): ACCOUNT_FIELDS, accountPath(), nestedBody(), whitelist(), TRANSACTION_FIELDS, BILL_FIELDS, billPath(), CalendarClient (+67 more)

### Community 13 - "Transaction and Account Entities"
Cohesion: 0.05
Nodes (42): bigintTransformer, Transaction, LinkSide, TransferLegRow, TransferRowRef, TransferLeg, ALICE, buildBillPair() (+34 more)

### Community 14 - "Cache Policy Coverage"
Cohesion: 0.03
Nodes (48): AuthorizeAuthorizationRequestDto, CreateAuthorizationRequestDto, PollAuthorizationRequestDto, CacheInvalidation, InvalidatesOwner(), INVALIDATION_KEY, InvalidationPathBuilder, NoCacheInvalidation() (+40 more)

### Community 15 - "Hash Routing and Context Switcher"
Cohesion: 0.05
Nodes (45): App(), INITIAL_ROUTE, AppController, ContextSwitcherController, ContextSwitcherHelper, NEUTRAL_TITLE, ORGS_ERROR_MESSAGE, renderContextItem() (+37 more)

### Community 16 - "Account Detail Page"
Cohesion: 0.05
Nodes (56): ContextSwitcher(), currentHash(), useCan(), useOwnerContext(), buildCalendarMonthLoadEffect(), useCalendarMonth(), useCategoryList(), BillHistory() (+48 more)

### Community 17 - "Device Authorization Requests"
Cohesion: 0.05
Nodes (29): AuthorizationRequestAbuseGuardService, CreatedAuthorizationRequest, OpenAuthorizationRequest, PollResult, AuthorizationRequestService, transitionRequest(), TransitionSet, AuthorizationRequestApprovedEvent (+21 more)

### Community 18 - "Frontend Date and Money Format"
Cohesion: 0.06
Nodes (58): BankAccountHeaderHelper, renderDetails(), formatMoney(), formatDate(), localToday(), monthName(), pad(), DetailEntry() (+50 more)

### Community 19 - "Organizations and Admin"
Cohesion: 0.05
Nodes (25): AuthorizationRequestController, Organization, MembershipRole, OrganizationMembership, OrganizationController, organizationCreateInvalidation(), organizationRenameInvalidation(), OrganizationResponse (+17 more)

### Community 20 - "Ledger Form"
Cohesion: 0.04
Nodes (61): toSignedAmount(), actionHandlers(), buildDetailHandlers(), CONFIRM_ACTIONS, formHandlers(), runConfirmed(), transferHandlers(), categoryValue() (+53 more)

### Community 21 - "Users and Admin Service"
Cohesion: 0.06
Nodes (16): AdminController, AdminService, CANNOT_DENY_SELF_MESSAGE, USER_NOT_PENDING_MESSAGE, AdminUpdateUserDto, AuthService, User, PasswordResetService (+8 more)

### Community 22 - "Bank Test App Harness"
Cohesion: 0.11
Nodes (45): TYPES, TODAY, ACCOUNT_ROUTES, Method, CASES, Ids, Method, ROUTES (+37 more)

### Community 23 - "Database Migrations"
Cohesion: 0.06
Nodes (26): AuthCreateUsers20260824120001, AuthCreateRefreshTokens20260824120002, AuthCreateSessions20260824120003, AuthSeedDemoUser20260824120004, AuthCreatePasswordResetTokens20260901120005, AuthPromoteDemoUserAdmin20260903120007, AuthCreateAccountEditLockouts20260914120010, AuthCreateOrganizations20261107120015 (+18 more)

### Community 24 - "Account Type E2E"
Cohesion: 0.07
Nodes (50): AccountRoute, CachingOptions, CreateAccount, describeCaching(), describeRequestLogging(), describeUniform404(), Method, RequestLoggingOptions (+42 more)

### Community 25 - "App Shell and NotFound"
Cohesion: 0.11
Nodes (42): forgetStaleContext(), NotFound(), PermissionDenied(), AppHelper, PAGES, BankAccountEdit(), BankAccountList(), BankAccountNew() (+34 more)

### Community 26 - "Account Service"
Cohesion: 0.07
Nodes (35): copyEditableFields(), nestedObject(), presentFields(), AccountTypeHandler, accountArchived(), accountHasTransactions(), accountNameTaken(), currencyLocked() (+27 more)

### Community 27 - "Bank Form Components"
Cohesion: 0.07
Nodes (55): providerOptions(), KIND_OPTIONS, MONTH_OPTIONS, renderCommonInput(), renderDelete(), renderDueMonth(), renderFields(), renderForm() (+47 more)

### Community 28 - "Calendar List UI"
Cohesion: 0.06
Nodes (51): addDays(), formatWeekday(), formatWeekdayDay(), fromUtc(), maxMonth(), monthGridWeeks(), monthRange(), pad() (+43 more)

### Community 29 - "Release Script Tests"
Cohesion: 0.09
Nodes (68): bump(), bump_test.sh script, test_bump_checks_everything_before_writing(), test_bump_matches_the_repository_files(), test_bump_twice_changes_nothing_the_second_time(), test_bump_writes_every_version(), checks_test.sh script, test_codacy_checks_are_ignored() (+60 more)

### Community 30 - "Account Form Pages"
Cohesion: 0.05
Nodes (31): BankAccountEditController, BankAccountNewController, BankAccountFormHelper, AccountFormController, fieldsFromAccount(), BankProviderEditController, BankProviderFormController, BankProviderNewController (+23 more)

### Community 31 - "Reconciliation and Lock E2E"
Cohesion: 0.06
Nodes (38): ACCOUNT, State, TYPES, PAID(), Route, ROUTES, send(), reconcileRow() (+30 more)

### Community 32 - "Auth and Bank Module Docs"
Cohesion: 0.05
Nodes (72): Issue 262: Split oversized agent docs, AdminGuard and @AdminOnly, Auth Admin Authorization and Events, password-recovery.requested event, user.registered event, Auth Module, AuthorizationRequestAbuseGuardService, Device-Authorization Flow (+64 more)

### Community 33 - "Link Transfer Modal"
Cohesion: 0.05
Nodes (52): showsActions(), canLinkRow(), canonicalAmount(), canUnlinkRow(), filterLinkAccounts(), isOppositeAmount(), LINK_DISABLED_LABELS, linkDisabledLabel() (+44 more)

### Community 34 - "Provider Bill Service"
Cohesion: 0.06
Nodes (38): payingAccount(), undoPayment(), BillListResponse, applyPayingAccount(), paidPaymentExists(), isIsoDate(), Pagination, ListProviderBillsQueryDto (+30 more)

### Community 35 - "Provider Pages and Handoff"
Cohesion: 0.05
Nodes (44): BankBillHistoryHelper, renderHeader(), BillKindBadge(), KIND_LABELS, AccountHeaderHelper, renderEditLink(), BILLS_BASE, DEBTS_BASE (+36 more)

### Community 36 - "DB Integration Test Support"
Cohesion: 0.10
Nodes (43): ALICE, referenced(), ISSUED_AT, OWNER, seedProvider(), SCHEDULE_TABLES, seedTransferred(), AccountDetailsTable (+35 more)

### Community 37 - "API Errors and Session Expiry"
Cohesion: 0.07
Nodes (39): ApiError, build(), FIELDS, ACCOUNTS, BILL, CONTEXT, PROVIDERS, ACCOUNTS (+31 more)

### Community 38 - "Fake Window Test Support"
Cohesion: 0.09
Nodes (26): AuthSession, memoryStorage, AuthStatus, AuthEvents, LoginModalEvents, buildAuthEffect(), USER_DENIED_MESSAGE, buildContextStorage() (+18 more)

### Community 39 - "User Entity and Password Reset"
Cohesion: 0.08
Nodes (21): SearchUsersDto, TAKEN_CODES, USER_DENIED_MESSAGE, HashedTokenBase, PasswordResetToken, RevokedReason, UserStatus, UserRegisteredEvent (+13 more)

### Community 40 - "Ledger Query and Response"
Cohesion: 0.05
Nodes (33): RawResolvedRow, ResolvedMarkRow, CategoryKind, isHandOffRow(), isRefund(), ledgerPageSql(), LedgerQuery, LedgerRow (+25 more)

### Community 41 - "Bank List Pages and Alerts"
Cohesion: 0.07
Nodes (48): renderAccounts(), renderBody(), renderRow(), PayDialog(), BankCalendarMonthHelper, monthHref(), TOTAL_COLUMNS, CategoryRowActions() (+40 more)

### Community 42 - "Transfer Form"
Cohesion: 0.07
Nodes (45): isAfterLocalToday(), DESTINATION_GROUPS, eligibleDestinations(), findDestination(), groupDestinations(), dateError(), descriptionError(), ERROR_PLACEMENTS (+37 more)

### Community 43 - "Bill Payment Writer"
Cohesion: 0.07
Nodes (24): PayingAccountResolver, occurrenceAlreadyPaid(), lockPaymentAccounts(), BillPaymentWriter, PaymentTarget, PaymentCommand, paymentDescription(), BillPayment (+16 more)

### Community 44 - "Accountant Charges Queries"
Cohesion: 0.05
Nodes (30): ownerColumns(), AccountantChargeRow, AccountantChargesQuery, placeholders(), PREVIEW_MAX_ROWS, previewSql(), RawChargeRow, toDate() (+22 more)

### Community 45 - "Ledger Table Rows"
Cohesion: 0.08
Nodes (43): deleteQuestion(), amountHint(), CLEARED_HINT, isLocked(), LedgerFormHelper, readField(), renderControl(), renderCounterparty() (+35 more)

### Community 46 - "Backend Package Dependencies"
Cohesion: 0.05
Nodes (55): author, description, devDependencies, eslint@^8.0.1, eslint-config-standard@^17.0.0, @eslint/js@^8.0.0, eslint-plugin-complexity@^1.0.2, eslint-plugin-jsdoc@^62.7.1 (+47 more)

### Community 47 - "Reconcile and Statements UI"
Cohesion: 0.08
Nodes (42): amountError(), currencyDigits(), fromMinorUnits(), fromSignedAmount(), isZeroAmount(), MAX_ABS_MINOR_UNITS, minorUnits(), negateAmount() (+34 more)

### Community 48 - "Auth Controller"
Cohesion: 0.07
Nodes (13): AuthController, respondWithSession(), serializeUser(), LoginDto, RefreshTokenDto, RegisterDto, RecoverDto, ResetPasswordDto (+5 more)

### Community 49 - "Auth Sessions and Refresh Tokens"
Cohesion: 0.07
Nodes (23): AuthModule, RefreshToken, SessionService, SESSION_LOOKUP, SessionLookup, SessionUser, build(), queryBuilder() (+15 more)

### Community 50 - "Debt Account Type"
Cohesion: 0.09
Nodes (31): AccountTypeContext, DebtAccountHandler, assertDebtPairs(), COPIED_FIELDS, DebtResponse, DebtState, debtStateOf(), defaultDebtState() (+23 more)

### Community 51 - "My Account Service"
Cohesion: 0.08
Nodes (17): AccountService, assertValidLocale(), INVALID_LOCALE_MESSAGE, isCredentialChange(), UpdateAccountDto, assertAnyFieldPresent(), UserFieldChangesDto, isUserLocale() (+9 more)

### Community 52 - "Provider Expense Accounts"
Cohesion: 0.08
Nodes (17): rescaleProviderBills(), PREVIOUS_CURRENCIES, ProviderExpenseAccountHandler, COPIED_FIELDS, defaultProviderExpenseState(), mergeProviderExpenseState(), ProviderExpenseResponse, ProviderExpenseState (+9 more)

### Community 53 - "User Edit Forms"
Cohesion: 0.09
Nodes (24): AccountEditFormHelper, PASSWORD_FIELDS, PROFILE_FIELDS, useAccountEditForm(), LEADING_PASSWORD_FIELDS, MyAccountHelper, renderLocaleSelect(), LocaleSelect() (+16 more)

### Community 54 - "Bill Form"
Cohesion: 0.08
Nodes (35): BillFormController, ERROR_PLACEMENTS, asText(), billFieldsFromBill(), emptyBillFields(), findProvider(), withBillFieldChange(), buildBillFormLoadEffect() (+27 more)

### Community 55 - "Release Scripts"
Cohesion: 0.09
Nodes (41): argument_error(), parse_args(), args.sh script, usage(), valid_version(), commit_bump(), prepare_release_branch(), read_remote_tags() (+33 more)

### Community 56 - "Fake Query Runner"
Cohesion: 0.08
Nodes (14): AuthAddRefreshTokensSession20261018120011, AuthAddRefreshTokensRevokedReason20261018120012, AuthDropSessions20261018120013, AuthAddUsersStatus20261019120014, BankCreateInvestmentDetails20261108120019, BankAddTransactionsSentToAccountantAt20261108120021, AuthAddUsersLocale20261113120024, BankAddTransactionsCounterparty20261224120030 (+6 more)

### Community 57 - "Confirm Modal"
Cohesion: 0.08
Nodes (35): ActiveDialog(), CalendarActions(), renderConfirm(), renderConfirm(), UNDO_BODY, UNDO_CHARGE_WARNING, UndoPaymentConfirm(), undoWarnsCharge() (+27 more)

### Community 58 - "Account DTOs"
Cohesion: 0.07
Nodes (15): DebtDetailsDto, INVESTMENT_KINDS, ProviderExpenseDetailsDto, CreateAccountDto, UpdateAccountDto, ACCOUNT_NAME_MAX_LENGTH, ACCOUNT_SHORT_FIELD_MAX_LENGTH, ACCOUNT_TYPE_MAX_LENGTH (+7 more)

### Community 59 - "Investment Account Type"
Cohesion: 0.10
Nodes (17): InvestmentDetailsDto, InvestmentAccountHandler, assertInvestmentPairs(), COPIED_FIELDS, defaultInvestmentState(), InvestmentResponse, InvestmentState, investmentStateOf() (+9 more)

### Community 60 - "frontend/package.json"
Cohesion: 0.06
Nodes (44): author, description, devDependencies, @babel/core@^7.28.5, babel-plugin-react-compiler@^1.0.0, @babel/preset-react@^7.28.5, c8@11.0.0, eslint@^9.39.1 (+36 more)

### Community 61 - "AccountantHandoffController.js"
Cohesion: 0.09
Nodes (27): RFC-4180, lastFullMonth(), Download, downloadText(), ACCOUNTANT_CSV_HEADER, accountantCsvFilename(), buildAccountantCsv(), chargeRow() (+19 more)

### Community 62 - "LoginModalController.js"
Cohesion: 0.09
Nodes (26): LoginErrorMessages, MESSAGES, DEVICE_REJECTION_PANELS, INITIAL_FIELDS, MODES, ModalRedirect(), redirectToModal(), RegisterController (+18 more)

### Community 63 - "classifyError()"
Cohesion: 0.06
Nodes (29): classifyError(), validationMessages(), classifyReconciliationError(), RECONCILIATION_MESSAGES, HANDLERS, OPTIONS, CATEGORIES, handlers (+21 more)

### Community 64 - "field-validators.ts"
Cohesion: 0.17
Nodes (21): ORGANIZATION_NAME_MAX_LENGTH, DEBT_PERIODS, UpdateCategoryDto, CATEGORY_NAME_MAX_LENGTH, COUNTERPARTY_MAX_LENGTH, DESCRIPTION_MAX_LENGTH, INTEREST_RATE_MAX, IsCalendarDate() (+13 more)

### Community 65 - "accountant-charges-query.dto.ts"
Cohesion: 0.06
Nodes (15): AccountantChargesResponse, serializeCharge(), AccountantChargesQueryDto, assertHandOffRange(), HAND_OFF_MAX_RANGE_DAYS, handOffValidationFailed(), MARK_MAX_IDS, MarkChargesDto (+7 more)

### Community 66 - "ReconcileController"
Cohesion: 0.08
Nodes (15): eligibleIds(), isEligible(), isTicked(), visibleRows(), leaveMode(), ReconcileController, ReconcileTicker, restoreOverlay() (+7 more)

### Community 67 - "pidgey.module.ts"
Cohesion: 0.09
Nodes (23): pidgey-client@0.4.0, EmailMethodMessage, EmailMethodResult, PidgeyConfig, PidgeyEmailMethod, PidgeySendPayload, safeCode(), toFailureMessage() (+15 more)

### Community 68 - "BillHistoryHelper.jsx"
Cohesion: 0.08
Nodes (28): BankPagination(), linkProps(), BillHistoryHelper, EMPTY_HISTORY_TEXT, renderActionsHeader(), renderBody(), renderRow(), renderUndo() (+20 more)

### Community 69 - "Header.jsx"
Cohesion: 0.11
Nodes (16): AwaitingApproval(), AwaitingApprovalGate(), AwaitingApprovalController, CHECK_FAILED_MESSAGE, AwaitingApprovalHelper, buildWindowFocusEffect(), useWindowFocusRecheck(), HeaderController (+8 more)

### Community 70 - "LedgerFormHelperSpec.js"
Cohesion: 0.08
Nodes (27): GONE_MESSAGE, ACCOUNT, confirmModal(), HANDLERS, LEDGER, page(), state(), controls() (+19 more)

### Community 71 - "request-logging.e2e-spec.ts"
Cohesion: 0.10
Nodes (12): CONSOLE_WRITERS, LEVEL_RANK, LogLevel, RequestContextMiddleware, RequestContext, RequestContextService, ThrowawayModule, TestAppModule (+4 more)

### Community 72 - "DisplayLocale.js"
Cohesion: 0.11
Nodes (19): buildOption(), currencyOptions(), displayNames(), filterCurrencies(), CurrencySelect(), CurrencySelectHelper, LOCKED_HINT, visibleOptions() (+11 more)

### Community 73 - "@nestjs/config"
Cohesion: 0.11
Nodes (6): AccountEditAbuseGuardService, AccountEditLockout, computeLockoutState(), getNumberConfig(), RepoMock, @nestjs/config

### Community 74 - "AdminUsersController"
Cohesion: 0.11
Nodes (11): AdminUsers(), INITIAL_ROW_RESULTS, INITIAL_USERS, AdminUsersController, DENY_CONFIRM_MESSAGE, AdminUsersHelper, renderRow(), renderRowResult() (+3 more)

### Community 75 - "AccountShortcuts()"
Cohesion: 0.11
Nodes (22): AccountShortcuts(), DebtShortcuts(), interestPreset(), paymentPreset(), renderShortcuts(), ProviderShortcuts(), chargePreset(), paymentPreset() (+14 more)

### Community 76 - "bill-payments.history.e2e-spec.ts"
Cohesion: 0.24
Nodes (25): LedgerRow, payLoan(), Owned, ACCOUNT_NOT_FOUND, addRecurring(), archive(), billPaymentPath(), calendarRow() (+17 more)

### Community 77 - "LoggerService"
Cohesion: 0.11
Nodes (4): LogContext, LoggerService, ThrowawayConsumer, ProbeController

### Community 78 - "compilerOptions"
Cohesion: 0.06
Nodes (30): compilerOptions, rootDir, exclude, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl (+22 more)

### Community 79 - "OrganizationPagesSpec.js"
Cohesion: 0.11
Nodes (13): FormFieldsHelper, OrganizationEditController, OrganizationFormController, OrganizationNewController, OrganizationFormHelper, OrganizationOverviewHelper, renderBody(), renderOrganization() (+5 more)

### Community 80 - "base()"
Cohesion: 0.14
Nodes (24): base(), Method, orgRoleRoutes(), bill(), category(), expectOk(), occurrencePath(), perBillPath() (+16 more)

### Community 81 - "AccountEditFormController"
Cohesion: 0.11
Nodes (3): AccountEditFormController, MyAccountController, AdminUserEditController

### Community 83 - "category.service.ts"
Cohesion: 0.17
Nodes (15): categoryNotFoundInBody(), categoryHasTransactions(), categoryNameTaken(), mapCategoryNameClash(), mapMissingCategory(), CategoryResponse, serializeCategory(), CategoryChanges (+7 more)

### Community 84 - "mail.module.ts"
Cohesion: 0.12
Nodes (18): MailConfig, MailTransporter, NativeEmailMethod, createMailMethods(), createMailTransport(), MailModule, TEMPLATES_DIR, SendEmailParams (+10 more)

### Community 86 - "MailService"
Cohesion: 0.13
Nodes (5): PasswordRecoveryRequestedEvent, PasswordRecoveryRequestedListener, EmailMethod, MailService, makeService()

### Community 87 - "ApiClient.js"
Cohesion: 0.16
Nodes (14): ApiClient, buildApiError(), handleUnauthorized(), parseBody(), parseJson(), request(), sendJson(), sessionExpired() (+6 more)

### Community 88 - "Bank Routes"
Cohesion: 0.12
Nodes (26): LazyModuleLoaderService#loadOnFirstRequest, Accountant charges preview and mark sent/unsent, Accountant Hand-off Routes, Bank account endpoints and balance, Bank Account Routes, Debt account details object, Investment account details object, Provider-expense account object (+18 more)

### Community 89 - "Tent\Models\ProcessingRequest"
Cohesion: 0.12
Nodes (5): SetClientIpMiddleware, AccessTokenCookie, ExpiredTokenCacheBypassMiddleware, SetClientIpMiddleware, SetClientIpMiddlewareTest

### Community 90 - "LoginModalController"
Cohesion: 0.15
Nodes (7): LoginModalController, AuthorizationRequestPoller, buildPollTick(), dispatchPollResult(), handlePollError(), buildPoller(), buildTick()

### Community 91 - "LoginModal.jsx"
Cohesion: 0.12
Nodes (16): DEVICE_PANEL_MESSAGES, FIELDS_BY_MODE, formatCountdown(), LoginModalFormsHelper, MODE_TABS, renderDevicePanel(), renderResultPanel(), SUBMIT_LABELS (+8 more)

### Community 92 - "http-exception.filter.ts"
Cohesion: 0.11
Nodes (15): categoryCodeFor(), INTERNAL_ERROR_MESSAGE, ALLOWED_REASONS, ALLOWED_SIDES, clientErrorStatusOf(), ErrorPayload, ErrorResponseBody, extraFieldsOf() (+7 more)

### Community 93 - "Backend Routes Index"
Cohesion: 0.11
Nodes (26): Admin users page approve/deny, AuthStatus.refresh, Awaiting Approval view and focus re-check, Frontend User Approval, Pending state on AuthEvents bus, Admin Routes, POST /admin/users/:id/approve.json, POST /admin/users/:id/deny.json (+18 more)

### Community 94 - "OwnerContextProvider.jsx"
Cohesion: 0.14
Nodes (12): OrganizationsClient, buildOrgListEffect(), EMPTY_ORG_STATE, OrgListController, buildOwnerContextValue(), OwnerContextProvider(), resolveRole(), runEntryResolution() (+4 more)

### Community 95 - "mail.config.ts"
Cohesion: 0.15
Nodes (21): buildMailConfig(), buildTransportOptions(), collectInvalid(), collectMethodInvalid(), isKnownMethod(), isPositiveFinite(), parseOptionalNumber(), readTrimmed() (+13 more)

### Community 96 - "isSessionExpired()"
Cohesion: 0.14
Nodes (13): isSessionExpired(), AuthorizationRequests(), buildLoadEffect(), INITIAL_REQUESTS, INITIAL_ROW_STATE, AuthorizationRequestsController, AuthorizationRequestsHelper, formatAge() (+5 more)

### Community 97 - "DomainHashTestRequest"
Cohesion: 0.12
Nodes (3): DomainHash, DomainHashTest, DomainHashTestRequest

### Community 99 - "reconciliation.dto.ts"
Cohesion: 0.13
Nodes (9): CreateReconciliationDto, EmptyReconciliationBodyDto, RECONCILIATION_TICK_MAX_IDS, ReconciliationTicksDto, UpdateReconciliationDto, NormalizedTicks, normalizeTicks(), ticksInvalid() (+1 more)

### Community 100 - "20261117120025-bank-expand-provider-bill"
Cohesion: 0.13
Nodes (14): ADD_DERIVED_SQL, ADD_PROVIDER_BILL_ID_SQL, ADD_RECURRING_KEYS_SQL, ALTER_BILLS_SQL, BACKFILL_HIDDEN_SQL, BACKFILL_SCHEDULED_SQL, BankExpandProviderBills20261117120025, DROP_DERIVED_SQL (+6 more)

### Community 101 - "ReconciliationQuery"
Cohesion: 0.14
Nodes (6): ReconciliationQuery, ReconciliationServices, expectConflict(), failureOf(), setupReconciliationService(), ticks()

### Community 102 - "useCategoryForm.js"
Cohesion: 0.19
Nodes (12): changedCategoryFields(), emptyCategoryFields(), fieldsFromCategory(), NAME_MAX_LENGTH, nameError(), validateCategoryFields(), CategoryFormController, buildCategoryFormHandlers() (+4 more)

### Community 104 - "todayUtc()"
Cohesion: 0.13
Nodes (17): isAllowedLedgerDate(), todayUtc(), BASE, calendarE2e(), addBill(), addPayment(), addProviderPayment(), archive() (+9 more)

### Community 105 - "InvestmentShortcutsSpec.js"
Cohesion: 0.16
Nodes (15): initialUpdateValue(), InvestmentShortcuts(), applicationPreset(), withdrawalPreset(), renderNotice(), UpdateValueField(), UpdateValueForm(), renderShortcuts() (+7 more)

### Community 106 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, bcryptjs@^2.4.3, class-transformer@^0.5.1, class-validator@^0.14.1, cookie-parser@^1.4.7, dotenv@^16.4.5, mysql2@^3.11.0, @nestjs/common@^11.2.0 (+14 more)

### Community 107 - "CreateTransactionDto"
Cohesion: 0.09
Nodes (4): CreateTransactionDto, UpdateTransactionDto, pipe, valid

### Community 108 - "template-registry.ts"
Cohesion: 0.16
Nodes (13): escapeHtml(), HTML_ESCAPES, interpolate(), RenderedTemplate, renderTemplate(), buildTemplateRegistry(), RawTemplate, readTemplateDir() (+5 more)

### Community 109 - "bank-e2e.ts"
Cohesion: 0.20
Nodes (9): accountantE2e(), preview(), rowOf(), transactionsPath(), isoDay(), OCTOBER, resetBankRows(), VALIDATION_FAILED (+1 more)

### Community 110 - "Tent Middlewares"
Cohesion: 0.17
Nodes (22): Tent Cache Configuration, skip_cache_header / require_cache_header, Cached header filtering, Tent Frontend Dev Mode Flip, FRONTEND_DEV_MODE flip, Tent: Host Header, Host header rewrite to X-Forwarded-Host, Tent Middlewares (+14 more)

### Community 111 - "PHPUnit\Framework\TestCase"
Cohesion: 0.20
Nodes (4): CacheControlMiddleware, TestHeaderMiddleware, CacheControlMiddlewareTest, TestHeaderMiddlewareTest

### Community 112 - "in-memory-bank-repos.ts"
Cohesion: 0.12
Nodes (12): ProviderBillsSummary, createInMemoryDetailsRepo(), copy(), DetailsRow, InMemoryDebtDetailsRepo, InMemoryDetailsRepo, InMemoryInvestmentDetailsRepo, Row (+4 more)

### Community 113 - "ProviderBillsControllerSpec.js"
Cohesion: 0.14
Nodes (12): BILL_PAID_MESSAGE, EMPTY_BILLS, ProviderBillsController, RECURRING_PAID_MESSAGE, BILL, build(), RECURRING_FIELDS, VALID (+4 more)

### Community 114 - "CalendarActionsController.js"
Cohesion: 0.18
Nodes (8): CalendarActionsController, amountEntry(), dateError(), initialPayFields(), validatePayFields(), NOW, OCC, OPTIONS

### Community 115 - "CategoryFieldHelper.jsx"
Cohesion: 0.16
Nodes (15): KIND_LABELS, KIND_OPTIONS, kindLabel(), categoryLabel(), offeredCategories(), pickedCategoryId(), CATEGORIES_UNAVAILABLE_HINT, CategoryFieldHelper (+7 more)

### Community 117 - "Deployment"
Cohesion: 0.14
Nodes (17): Deployment, Base-image matrix (bin/image.sh), deploy_frontend.sh (darthjee/scripts), Deployment — Pipeline, CircleCI job graph, Deploys only on semver tags, CircleCI project variables, checkLastVersion guard (+9 more)

### Community 118 - "transferErrors.js"
Cohesion: 0.16
Nodes (10): isSignFlip(), LINK_MESSAGES, linkErrorFor(), linkMessage(), NOT_LINKABLE_FALLBACK, NOT_LINKABLE_MESSAGES, SIGN_FLIP_MESSAGE, TRANSFER_MESSAGES (+2 more)

### Community 119 - "origin.guard.ts"
Cohesion: 0.18
Nodes (11): isCrossSiteRequestAllowed(), isSameHost(), isTrustedOrigin(), OriginCheckRequest, OriginGuard, parseUrl(), readHeader(), SAFE_FETCH_SITES (+3 more)

### Community 120 - "mail.fixtures.ts"
Cohesion: 0.27
Nodes (10): SendEmailResult, states, EntryPoint, entryPoints, disabledConfig, enabledConfig, templateParams, templates (+2 more)

### Community 121 - "transferE2e()"
Cohesion: 0.14
Nodes (7): linkPath(), transferLinkE2e(), row(), stored(), transferE2e(), ledgerPath(), transfersPath()

### Community 122 - "jobs"
Cohesion: 0.13
Nodes (17): jobs, release, scripts_tests, upload_fe_files, docker, requires, steps, docker (+9 more)

### Community 123 - "AccountantClient.js"
Cohesion: 0.20
Nodes (7): AccountantClient, MarkUnsentController, useMarkUnsent(), CONTEXTS, stub(), ORG, probe()

### Community 124 - "BillHistoryControllerSpec.js"
Cohesion: 0.20
Nodes (8): BillsClient, BillHistoryController, EMPTY_HISTORY, build(), buildPerBill(), CONTEXT, DERIVED, ONE_OFF

### Community 125 - "ReconcileControllerSpec.js"
Cohesion: 0.13
Nodes (12): INITIAL_RECONCILE, ACCOUNT, build(), CONTEXT, setReconcile(), STATEMENT, ACCOUNT, build() (+4 more)

### Community 126 - "proxy agent (Claude)"
Cohesion: 0.21
Nodes (17): Post-implementation cache warm-up review, cache agent (Claude), Write-route cache invalidation declarations, @CachePolicy cache classes (public, user-scoped, never), CachePolicyInterceptor, Navi cache warmer, docker-compose services, AccessTokenRequestHasher per-caller cache key (+9 more)

### Community 127 - "BillService"
Cohesion: 0.28
Nodes (5): billPaid(), BillResponse, BillService, definedFields(), parseBillAmount()

### Community 128 - "bank-contract-provider-bills-migration.s"
Cohesion: 0.21
Nodes (10): ADD_FK_CLAUSE, BACKFILL_SQL, BankContractProviderBills20261120120026, DROP_SCHEDULE_SQL, EXISTS_SQL(), SCHEDULE_COLUMNS, runDown(), COLUMN_NAMES (+2 more)

### Community 129 - "bills.crud.e2e-spec.ts"
Cohesion: 0.41
Nodes (10): CURRENCY_MISMATCH, billPath(), createBill(), DUE_DATE, PAID_AMOUNT, post(), provider(), regular() (+2 more)

### Community 130 - "jwt.guard.spec.ts"
Cohesion: 0.17
Nodes (11): base64url(), claims(), contextFor(), INVALID, LookupDouble, MISSING, PAYLOAD, ROW (+3 more)

### Community 131 - "architect agent (Claude)"
Cohesion: 0.21
Nodes (15): architect agent (Claude), Cross-cutting coordination flows, Post-implementation security review gate, Ward modular everyday-life application, data-access agent (Claude), Minimum organization role (@MinOrgRole), User-owned vs user-or-organization-owned modules, Uniform 404 and 404-before-403 (+7 more)

### Community 132 - "services"
Cohesion: 0.12
Nodes (15): services, ward_app, ward_fe, ward_mysql, ward_navi, ward_phpmyadmin, ward_prod_app, ward_proxy (+7 more)

### Community 133 - "backend_integration"
Cohesion: 0.13
Nodes (15): docker, environment, filters, requires, environment, MYSQL_DATABASE, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD (+7 more)

### Community 134 - "services"
Cohesion: 0.13
Nodes (14): env_file, image, links, command, image, volumes, services, base_prod (+6 more)

### Community 135 - "Ward Request Flow"
Cohesion: 0.17
Nodes (15): Ward Request Flow, Global guards (OriginGuard, JwtGuard, AdminGuard), Lazy module loading (LazyModuleLoaderService), Login flow (JWT access_token cookie + rotating refresh token), Per-user cache (CacheClass.UserScoped, X-Cache-Allow), Request path through Tent proxy, X-Cache-Invalidate header, Ward Folder Structure (+7 more)

### Community 136 - "Reconciliation entity (bank_reconciliati"
Cohesion: 0.19
Nodes (9): Reconciliation Decisions, Reconciliation Lifecycle and Locks, AccountBalancesQuery, Reconciliation Model, Reconciliation entity (bank_reconciliations), Cleared balance / difference formulas, Bank Transactions, Transaction entity (bank_transactions) (+1 more)

### Community 137 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, coverage, lint, lint_fix, migration:revert, migration:run, migration:run:prod (+6 more)

### Community 138 - "engines"
Cohesion: 0.14
Nodes (13): engines, eslint, eslint-8, eslint-9, lizard, markdownlint, pmd, exclude_paths (+5 more)

### Community 139 - "base_prod_build"
Cohesion: 0.16
Nodes (14): build, build, command, env_file, image, links, context, dockerfile (+6 more)

### Community 140 - "ward_mysql"
Cohesion: 0.20
Nodes (14): MYSQL_DATABASE, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD, MYSQL_USER, PMA_HOST, PMA_PORT, ward_mysql, container_name (+6 more)

### Community 142 - "Ward project instructions (AGENTS.md)"
Cohesion: 0.17
Nodes (12): Plan issue skill, Plan hub (plan.md) with role-specific plans, Resolve issue skill, Ward project instructions (AGENTS.md), Run all commands through docker-compose, Max 300 lines per file, complexity 10, Planned modules (protocol, car-performance, links), Specialist agents roster (+4 more)

### Community 143 - "frontend/eslint.config.mjs"
Cohesion: 0.19
Nodes (7): eslint-plugin-import@^2.26.0, eslint-plugin-sort-class-members@1.22.1, typescript-eslint@^8.15.0, codacyRuleStubs, eslint-plugin-import, eslint-plugin-sort-class-members, typescript-eslint

### Community 145 - "cors-config.ts"
Cohesion: 0.28
Nodes (11): ALLOWED_PROTOCOLS, assertBareOrigin(), assertWildcardAllowed(), buildCorsOptions(), CorsConfig, originFromFrontendBaseUrl(), parseAllowedOrigins(), parseUrl() (+3 more)

### Community 146 - "provider-bills.integration-spec.ts"
Cohesion: 0.13
Nodes (3): AuthAddUsersIsAdmin20260903120006, AuthAddAuthorizeLockoutColumns20260909120009, ALICE

### Community 147 - "release-image"
Cohesion: 0.15
Nodes (13): type, release-image, parameters, image, suffix, filters, machine, matrix (+5 more)

### Community 148 - "CategoryActionsControllerSpec.js"
Cohesion: 0.26
Nodes (4): buildCategoryActionHandlers(), CategoryActionsController, CATEGORY, ORG

### Community 149 - "StatementsHistoryControllerSpec.js"
Cohesion: 0.27
Nodes (5): EMPTY_HISTORY, StatementsHistoryController, build(), CONTEXT, ROW

### Community 150 - "StatementsHistoryHelperSpec.js"
Cohesion: 0.19
Nodes (11): EMPTY_STATEMENTS_TEXT, StatementsHistoryHelper, ACCOUNT, element(), findAll(), HANDLERS, LATEST, OLD (+3 more)

### Community 151 - "CreateTransferDto"
Cohesion: 0.17
Nodes (3): CreateTransferDto, pipe, valid

### Community 152 - "mysql-ssl.ts"
Cohesion: 0.29
Nodes (9): AppDataSource, dataSourceOptions, assertNotProduction(), buildMysqlSslOptions(), EnvReader, isSslEnabled(), MysqlSslOptions, readTrimmed() (+1 more)

### Community 153 - "image"
Cohesion: 0.17
Nodes (12): docker, requires, steps, working_directory, image, copy_proxy_configuration, upload_extension, docker (+4 more)

### Community 154 - "How to Use Navi (cache warmer)"
Cohesion: 0.18
Nodes (11): Per-user Tent cache, Tent proxy, External Tooling, How to Use Navi (cache warmer), FileCacheMiddleware and default_proxy cache, How to Use darthjee/tent, Tent rules (handler, matchers, middlewares), Navi Option A: Docker image (+3 more)

### Community 155 - "Bank UI"
Cohesion: 0.18
Nodes (10): Statement lifecycle, Categories page and transaction picker, Bank UI, accountantCsv hand-off export, Add / edit bill form, Bank UI: Providers and Bills, Provider bills and Bill history, Bank UI: Reconciliation (+2 more)

### Community 156 - "jsx-loader.mjs"
Cohesion: 0.30
Nodes (6): FRONTEND_ROOT, IMAGE_EXTENSIONS, load(), loadJsx(), readSource(), shimImportMetaEnv()

### Community 157 - "deploy.sh"
Cohesion: 0.38
Nodes (9): check_deployment_status(), checkLastVersion(), force_deploy(), required_service_id(), run_deploy(), deploy.sh script, update_deploy_branch(), watch_deployment() (+1 more)

### Community 159 - "run"
Cohesion: 0.22
Nodes (11): steps, command, name, dir, run, setup_project, when, steps (+3 more)

### Community 160 - "Security Posture"
Cohesion: 0.24
Nodes (6): OriginGuard, SameSite=Strict access_token cookie, Security Posture, Access token cookie via respondWithSession, Device authorization create and poll, Minimum organization role (@MinOrgRole)

### Community 161 - "Cache Warmer"
Cohesion: 0.27
Nodes (9): cache agent, Cache Warmer, navi/navi_config.yaml and resources, Navi cache warmer variables, wake_navi.sh script, wake_navi(), push_config(), warm_navi_cache.sh script (+1 more)

### Community 162 - "Product Definitions"
Cohesion: 0.22
Nodes (8): Pidgey Module, bank module (Ward), Product Definitions, Planned modules: protocol, car-performance, links, User approval statuses, Feature Specs Hub, Pipeline spec Fold map and status, Documentation Summary

### Community 163 - "LedgerFormControllerSpec.js"
Cohesion: 0.27
Nodes (3): LedgerFormController, TRANSACTION, VALUES

### Community 164 - "ReconcileSectionHelperSpec.js"
Cohesion: 0.29
Nodes (10): ReconcileSectionHelper, ACCOUNT, button(), findAll(), modal(), output(), reconcile(), ROWS (+2 more)

### Community 165 - "AccountantHandoffHelperSpec.js"
Cohesion: 0.27
Nodes (9): button(), CHARGES, confirmModal(), findAll(), HANDLERS, ORG, output(), PERSONAL (+1 more)

### Community 166 - "workers"
Cohesion: 0.18
Nodes (10): failure, threshold, include, web, port, workers, max-retries, quantity (+2 more)

### Community 167 - "render.sh"
Cohesion: 0.31
Nodes (9): deploy(), deployment(), deployment_status(), get_env_vars(), last_deployment(), request(), service_id(), services() (+1 more)

### Community 168 - "Frontend architecture"
Cohesion: 0.24
Nodes (10): Auth module, Standard JSON error body and error codes (HttpExceptionFilter), ApiError and sessionExpired classification, Device authorization polling flow, Route-independent login modal and its modes, 401 session recovery via refresh token, Display locale store and backend allowlist mirror, Frontend architecture (+2 more)

### Community 171 - "20261205120029-bank-link-bill-payment-tr"
Cohesion: 0.31
Nodes (6): BankLinkBillPaymentTransfers20261205120029, BILL_TRANSFERS_SQL, INSERT_TRANSFER_SQL, LINK_PAIR_SQL, QUALIFYING_PAYMENTS_SQL, QualifyingRow

### Community 172 - "architect agent (Copilot)"
Cohesion: 0.42
Nodes (9): architect agent (Copilot), backend agent (Copilot), data-access agent (Copilot), frontend agent (Copilot), infra agent (Copilot), product-owner agent (Copilot), proxy agent (Copilot), security agent (Copilot) (+1 more)

### Community 173 - "Infra Architecture"
Cohesion: 0.24
Nodes (10): Atomic swap release job, CircleCI pipeline, Codacy false-positive suppression, Base image push sequenced before Render deploy, Infra Architecture, Throwaway MySQL integration test database, Migrations on production boot (bin/server.sh), Opt-in docker-compose.ports.yml (+2 more)

### Community 174 - "TransfersController (create transfer)"
Cohesion: 0.29
Nodes (9): CreateTransferDto, LinkTransferDto, @OwnerScopedController owner-prefix cache invalidation, Routes — Bank Transfers, Transfer error codes, transfer field on transaction responses, TransferLinksController (link/unlink), TransfersController (create transfer) (+1 more)

### Community 175 - "Contributing Guidelines"
Cohesion: 0.27
Nodes (8): Backend code organization (thin controllers, module per concern), CI checks per folder, Atomic commit guidelines, Contributing Guidelines, Definition of Done for PRs, PR Environment Variables & Settings section, Frontend code organization, Backend test placement mirroring source

### Community 176 - "Bank Transfers"
Cohesion: 0.24
Nodes (7): BankCreateReconciliations20261123120027 migration, Reconciliation Operations, Transfers Cross-cutting Concerns, TransferCounterpartQuery, TransferLinkWriter, Bank Transfers, bank_transfers link model (transfer_id)

### Community 177 - "Bank UI: Linked Transfers"
Cohesion: 0.22
Nodes (9): Bill payment linked pair, Create transfer route, Transfers Operations, Calendar page (list and month views), Bank UI: Calendar, Bank UI: Linked Transfers, LinkTransferModal, TransferForm (+1 more)

### Community 178 - "bank.config.ts"
Cohesion: 0.33
Nodes (4): BANK_CONFIG, buildBankConfig(), BankConfigModule, isSupportedCurrency()

### Community 179 - "settings.controller.ts"
Cohesion: 0.33
Nodes (3): BankConfig, BankSettingsResponse, SettingsController

### Community 180 - "20261123120027-bank-create-reconciliatio"
Cohesion: 0.33
Nodes (3): BankCreateReconciliations20261123120027, OPEN_KEY_SQL, TRANSACTIONS_RECONCILIATION_SQL

### Community 181 - "20261225120031-bank-create-categories.ts"
Cohesion: 0.33
Nodes (3): BankCreateCategories20261225120031, CATEGORIES_CONSTRAINTS_SQL, TRANSACTIONS_CATEGORY_SQL

### Community 183 - "image.sh"
Cohesion: 0.53
Nodes (8): build(), build_args(), image_version(), push(), setup_qemu(), image.sh script, skip_if_not_tag(), skip_if_unchanged()

### Community 184 - "dir"
Cohesion: 0.22
Nodes (9): commands, setup_project, setup_ssh, enum, type, dir, parameters, steps (+1 more)

### Community 185 - "yarn_project"
Cohesion: 0.22
Nodes (9): yarn_project, dir, filters, image, name, requires, script, step_name (+1 more)

### Community 186 - "parameters"
Cohesion: 0.22
Nodes (9): script, step_name, upload_coverage, type, default, type, default, type (+1 more)

### Community 187 - "ward_app"
Cohesion: 0.22
Nodes (9): ward_app, command, container_name, depends_on, env_file, environment, image, links (+1 more)

### Community 188 - "Backend architecture"
Cohesion: 0.25
Nodes (9): bank_provider_bills / bank_bill_payments schema, Backend architecture, Enumeration-safe uniform errors, Module-owned tables (auth_*, bank_*), Unit, e2e (in-memory repo) and MySQL integration specs, Architecture hub, NestJS and TypeORM chosen over Rails/Django/Prisma, Single DB with table prefix per module, logical cross-module FKs (+1 more)

### Community 189 - "API caching strategy"
Cohesion: 0.25
Nodes (9): Every backend route ends in .json, API caching strategy, ExpiredTokenCacheBypassMiddleware, CacheStalenessMiddleware deliberately not registered, Opt-in Tent caching via X-Cache-Allow / X-Skip-Cache, Backend-declared X-Cache-Invalidate, cleared by proxy, Per-caller cache key from access_token hash, No Vite proxy to backend (+1 more)

### Community 190 - "Proxy Architecture"
Cohesion: 0.31
Nodes (7): AccessTokenRequestHasher per-caller cache key, CacheInvalidationMiddleware, Expired-token cache bypass, Proxy Architecture, Tent rule loading order, Tent single entry point, Bank user-scoped caching and owner invalidation

### Community 191 - "Deployment — Releasing"
Cohesion: 0.36
Nodes (8): Deployment — Releasing, First-release checks, Provisioning checklist, scripts/release.sh, edit_file(), fail(), require_line(), bump_version.sh script

### Community 192 - "Navi YAML configuration (clients and res"
Cohesion: 0.33
Nodes (9): Navi Prerequisites, Navi YAML configuration (clients and resources), Navi resource chaining (actions / paginated_actions), Navi workers, retries and dead-job failure threshold, Navi: Splitting Configuration Across Files, Navi include directive, Navi namespaces and cross-namespace references, Navi: Warming HTML Pages and Assets (+1 more)

### Community 193 - "Mail Module"
Cohesion: 0.33
Nodes (8): Mail template registry and rendering, Mail Module, EmailMethod interface and registry, MailService, NativeEmailMethod, password-recovery email, pidgey-client 0.4.0 dependency, PidgeyModule pidgey method

### Community 195 - "BankAccountDetailHelperSpec.js"
Cohesion: 0.31
Nodes (7): ACCOUNT, findAll(), HANDLERS, LEDGER, modal(), output(), state()

### Community 196 - "nest-cli.json"
Cohesion: 0.25
Nodes (7): collection, compilerOptions, assets, deleteOutDir, tsConfigPath, $schema, sourceRoot

### Community 200 - "reconciliation-eligibility.ts"
Cohesion: 0.43
Nodes (6): IneligibilityReason, ineligibilityReason(), isEligibleToTick(), shouldAutoUntick(), account, statement

### Community 202 - "tags"
Cohesion: 0.43
Nodes (8): filters, filters, branches, tags, filters, filters, filters, filters

### Community 203 - "backend agent (Claude)"
Cohesion: 0.29
Nodes (8): backend agent (Claude), Dependency injection only, Hybrid inter-module communication (DI and events), Backend specs under backend/tests/<module>, Lazy-by-default domain modules, LazyModuleLoaderService, Standard NestJS module structure, Shared MySQL with per-module table prefixes

### Community 204 - "frontend agent (Claude)"
Cohesion: 0.25
Nodes (8): Backend implement-check-analyze cycle, Frontend client/ HTTP layer, Frontend implement-check-analyze cycle, frontend agent (Claude), Plain exported helper object shape, Jasmine specs mirroring source, JSX extraction rules (component vs render helper), LoginModal authentication UI

### Community 205 - "ward_tests"
Cohesion: 0.25
Nodes (8): ward_tests, container_name, depends_on, env_file, environment, image, links, volumes

### Community 206 - "Environment Variables"
Cohesion: 0.32
Nodes (8): Backend runtime variables, CORS allowlist and OriginGuard CSRF trust, Device-authorization and account-edit abuse limits, Email method selection (native / pidgey), Environment Variables, MySQL TLS boot guard, Pidgey configuration variables, WARD_SECRET_KEY rotation

### Community 207 - "navi-hey-client"
Cohesion: 0.36
Nodes (7): navi-hey-client, navi-client CLI, navi-hey-client installation and Docker image, NaviClient configFrom* file loading, NaviClient library class, Navi /api/* HTTP namespace, ApiRequestFailed error

### Community 208 - "Tent Complete Example Layout"
Cohesion: 0.32
Nodes (8): Tent Complete Example Layout, Tent docker-compose project layout, Tent Configuration Folder Layout, configure.php entry point, Tent: Defining Rules, Configuration::buildRule (handler, matchers, middlewares), Tent rule matcher types, Tent Quick Start with Docker

### Community 209 - "dependencies"
Cohesion: 0.25
Nodes (8): dependencies, bootstrap@^5.3.0, bootstrap-icons@^1.13.1, react@^19.2.0, react-bootstrap@2.10.10, react-dom@^19.2.0, bootstrap, bootstrap-icons

### Community 210 - "LedgerTableHelperSpec.js"
Cohesion: 0.36
Nodes (7): findAll(), OPENING, output(), reconcileOutput(), reconcileState(), ROWS, state()

### Community 211 - "Filesystem mail templates and template r"
Cohesion: 0.33
Nodes (7): Mail module (transactional email), Password recovery email body, Password recovery email subject, Broken template fixture: subject only, Full template fixture: HTML body, Full template fixture: subject, Filesystem mail templates and template registry

### Community 212 - "resolutions"
Cohesion: 0.29
Nodes (7): resolutions, body-parser, file-type, lodash, multer, qs, uuid

### Community 213 - "20260903120008-auth-create-authorization"
Cohesion: 0.33
Nodes (4): AuthCreateAuthorizationRequests20260903120008, COLUMNS, createIndexes(), STATUS_ENUM

### Community 214 - "proxy_extension_tests"
Cohesion: 0.29
Nodes (7): path, proxy_extension_tests, docker, filters, steps, working_directory, checkout

### Community 215 - "ward_prod_app"
Cohesion: 0.29
Nodes (7): ward_prod_app, container_name, depends_on, env_file, environment, image, links

### Community 216 - "ward_proxy"
Cohesion: 0.29
Nodes (7): ward_proxy, container_name, depends_on, env_file, image, links, volumes

### Community 217 - "Tent: Creating Request Hashers"
Cohesion: 0.48
Nodes (7): Tent: Creating Request Hashers, HeaderAwareRequestHasher, QueryRequestHasher (default cache key), RequestHasher interface, Extending Tent, Tent extension loader (loader.php), darthjee/tent-test image

### Community 218 - "c8"
Cohesion: 0.29
Nodes (7): c8, all, check-coverage, exclude, extension, include, reporter

### Community 219 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, coverage, lint, lint_fix, server, test

### Community 220 - "AccountHeaderHelperSpec.js"
Cohesion: 0.33
Nodes (5): ACCOUNT, buttons(), findAll(), HANDLERS, output()

### Community 221 - "20261108120022-bank-add-schedule-fields."
Cohesion: 0.47
Nodes (3): BankAddScheduleFields20261108120022, payingAccountForeignKey(), TABLES

### Community 223 - "base_build"
Cohesion: 0.33
Nodes (6): command, env_file, image, links, volumes, base_build

### Community 224 - "Ward README"
Cohesion: 0.33
Nodes (6): Navi warms only public GETs, Lazy-loaded domain modules, Ward README, Navi cache warmer, scripts/release.sh release flow, Render free tier hosting (512 MB RAM)

### Community 225 - "Backend Modular Pattern"
Cohesion: 0.33
Nodes (3): Backend Modular Pattern, Core / always-on / lazy module tiers, Module documentation page contract

### Community 226 - "ignored_matches"
Cohesion: 0.33
Nodes (5): match, name, secret, ignored_matches, version

### Community 227 - "default"
Cohesion: 0.33
Nodes (5): clients, default, base_url, timeout, namespace

### Community 228 - "Frontend role permissions can(role, acti"
Cohesion: 0.40
Nodes (5): Bank module, OwnerContextGuard with @MinOrgRole organization roles, Frontend role permissions can(role, action), Owner context: personal vs organization routing, Role refresh on 403 (PermissionEvents)

### Community 232 - "transfer-description.ts"
Cohesion: 0.70
Nodes (3): prefixed(), TransferDescriptions, transferDescriptions()

### Community 234 - "build-and-release"
Cohesion: 0.40
Nodes (5): machine, requires, steps, build-and-release, image

### Community 235 - "coverage-final"
Cohesion: 0.40
Nodes (5): docker, filters, requires, steps, coverage-final

### Community 236 - "upload_proxy_files"
Cohesion: 0.40
Nodes (5): upload_proxy_files, docker, requires, steps, working_directory

### Community 237 - "base"
Cohesion: 0.40
Nodes (5): env_file, image, links, volumes, base

### Community 238 - "circleci"
Cohesion: 0.40
Nodes (5): entrypoint, image, volumes, working_dir, circleci

### Community 239 - "scripts_tests"
Cohesion: 0.40
Nodes (5): command, image, volumes, working_dir, scripts_tests

### Community 240 - "ward_navi"
Cohesion: 0.40
Nodes (5): ward_navi, command, environment, image, volumes

### Community 241 - "ward_phpmyadmin"
Cohesion: 0.40
Nodes (5): ward_phpmyadmin, container_name, depends_on, image, links

### Community 243 - "proxy_tests"
Cohesion: 0.50
Nodes (4): command, image, volumes, proxy_tests

### Community 244 - "Navi Reference"
Cohesion: 0.67
Nodes (4): Navi Reference, Navi client env var substitution, Navi headless vs web UI mode, navi-hey production image ENV overrides

### Community 246 - "jasmine"
Cohesion: 0.67
Nodes (3): jasmine, spec_dir, spec_files

## Ambiguous Edges - Review These
- `@StrictBody validation` → `Decimal-string amounts stored as BIGINT minor units`  [AMBIGUOUS]
  docs/agents/backend/routes/auth/organizations.md · relation: semantically_similar_to

## Knowledge Gaps
- **119 isolated node(s):** `Public`, `UserScoped`, `Never`, `./widget.module.js`, `RFC-4180` (+114 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 2111 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **39 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ApiError` connect `API Errors and Session Expiry` to `Frontend Load Effects`, `Frontend API Clients`, `Calendar List UI`, `Account Form Pages`, `Fake Window Test Support`, `Transfer Form`, `AccountantHandoffController.js`, `classifyError()`, `LedgerFormHelperSpec.js`, `AdminUsersController`, `OrganizationPagesSpec.js`, `ApiClient.js`, `ProviderBillsControllerSpec.js`, `AccountantClient.js`, `BillHistoryControllerSpec.js`, `ReconcileControllerSpec.js`, `CategoryActionsControllerSpec.js`, `StatementsHistoryControllerSpec.js`, `LedgerFormControllerSpec.js`, `AccountantHandoffHelperSpec.js`, `Frontend architecture`, `BankAccountDetailHelperSpec.js`?**
  _High betweenness centrality (0.266) - this node is a cross-community bridge._
- **What connects `Public`, `UserScoped`, `Never` to the rest of the system?**
  _119 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Transfers and Transfer Links` be split into smaller, more focused modules?**
  _Cohesion score 0.043261382187556686 - nodes in this community are weakly interconnected._
- **Why does `Standard JSON error body and error codes (HttpExceptionFilter)` connect `Frontend architecture` to `http-exception.filter.ts`, `Backend architecture`?**
  _High betweenness centrality (0.248) - this node is a cross-community bridge._
- **Should `Owner Context and Controllers` be split into smaller, more focused modules?**
  _Cohesion score 0.04971383683088318 - nodes in this community are weakly interconnected._
- **Why does `ApiError and sessionExpired classification` connect `Frontend architecture` to `API Errors and Session Expiry`, `Frontend role permissions can(role, acti`?**
  _High betweenness centrality (0.248) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `@StrictBody validation` and `Decimal-string amounts stored as BIGINT minor units`?**
  _Edge tagged AMBIGUOUS (relation: semantically_similar_to) - confidence is low._