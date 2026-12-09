# Deployment and operations

## Current deployment

- Public HTTPS app: https://defilter.jamesbonds520.chatgpt.site
- Public code: https://github.com/Jameslovecs/defilter
- Worker configuration: `.openai/hosting.json`
- Storage: managed D1 database (`DB`) and R2 bucket (`BUCKET`)
- Moderator: the verified Firebase-authenticated email matching the environment secret `ADMIN_EMAIL`

No service upgrade or paid API was enabled. Included platform quotas still apply. Ask the owner before adding paid capacity, a domain, or another service.

## Redeploy through Sites

1. Check out this repository and install locked dependencies with `npm ci`.
2. Read the existing Site using the project ID in `.openai/hosting.json`; preserve its public audience and storage bindings.
3. Obtain a short-lived source repository write credential for the same Site from Sites. Keep the credential in memory; pass it to the Sites workflow helper over hidden stdin. Do not store it in a file, Git URL, or shell argument.
4. Run `npm run typecheck`, `npm test`, and the Sites `build-site.mjs` helper (or `npm run build` for a plain source check).
5. Use the Sites `site-workflow.mjs` helper to commit/push the exact source and package `dist`, including `.openai/hosting.json` and its copied `drizzle` migrations. Source changes must match the deployment archive.
6. Save the verified commit/archive using `save_site_version`, then deploy with `deploy_site_version`. Poll the returned deployment ID only while pending/building/publishing.
7. Verify the public URL and `/api/health`, sign-in navigation, and absence of development camera assets. Push the same source commit to the public GitHub repo.

The public GitHub repository is a source mirror, not the deployment authentication mechanism. A GitHub push alone does not redeploy Sites. CI runs checks without any production credentials.

## Fresh independent deployment

Register a new public Site in the destination owner's account, replace only the project ID, preserve the declared D1/R2 bindings, configure the new moderator's `ADMIN_EMAIL` as a secret, and publish via the workflow above. Do not deploy another owner's source with this deployment's project ID.

Configure Firebase Authentication as described in [AUTHENTICATION.md](AUTHENTICATION.md). Ordinary sign-in uses Firebase tokens, not Sites authentication. The optional legacy migration alone relies on Sites stripping/injecting trusted `oai-authenticated-user-*` headers; remove that migration before exposing a Worker through a different host without this guarantee. Do not overwrite platform-owned sign-in/callback routes.

## Database changes

Append ordered SQL files to `drizzle/`; separate statements with `--> statement-breakpoint`. Never edit an applied migration. The build copies migrations to `dist/.openai/drizzle`. Production migrations are applied by Sites. Local migrations use `npm run db:migrate` after a build, track applied filenames, and can be rerun safely.

Local `.wrangler/state` data is not uploaded. The local QA camera fixture and authentication simulation are not in the production client/Worker.

## Community moderation

Sign in with the configured moderator email, complete a profile, and open **Moderation** in the sidebar. Reports include the flagged post/reply, reason, optional context, and reporter handle. Actions:

- **Dismiss**: resolve the report without removing content.
- **Remove content**: hide a reported photo or delete a reported reply.
- **Suspend author**: stop future writes and hide that author's content.

There is no automatic content classifier. Monitor the queue regularly. Hidden photos stay in storage until their owner deletes the moment or account. Suspended members can still export/delete their own account through the API. A moderator should resolve suspension appeals through an appropriately private support channel; public GitHub issues should not contain personal details.

## Limits and maintenance

- JPEG: 10 MB maximum, 100–8192 pixels per dimension.
- Capture token: single-use, 10 minutes, 30 attempts/hour/account.
- Posts: 5/hour, 20/day/account; separate failed-attempt limits.
- Replies: 30/hour/account, 500 characters.
- Follows: 60/hour/account; report submissions: 10/hour/account.
- Feed: 12 posts/page with stable keyset pagination; replies: most recent 100.
- Activity: most recent 100 notifications, refreshed when opened; unread badge refreshes every 45 seconds while signed in.

Expired rate-limit and capture rows are cleaned opportunistically during write traffic. Firebase sends account verification and password-reset emails. There is no cron, marketing mail, paid AI model, or ongoing maintenance automation enabled.

The app is not yet capacity-tested for large-scale public traffic. Before expansion, add monitored quotas, abuse detection/CAPTCHA, support escalation, operational backups, and real-device camera coverage. These require a deliberate operational decision, not just a UI change.

## Recovery

A previous published Sites version can restore application code. Database migrations are not automatically reversed. Preserve the live database and bucket when changing the deployment. Account deletion removes live objects and rows; the app provides no trash/restore feature. Provider backup/log retention may differ from live data deletion.
