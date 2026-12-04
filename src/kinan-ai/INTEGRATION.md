# KINAN AI Product Processor — Parts 5–6

This package includes the original provider router and database foundation, plus the processing pipeline, worker, dashboard and encrypted credential rotation.

## Files

| File | Purpose |
| --- | --- |
| kinan-ai/index.js | Host composition, enqueue entry point and dashboard handler |
| kinan-ai/productPipeline.js | Source validation, local filtering, WebP conversion, enrichment, quality score and approval |
| kinan-ai/queueWorker.js | Persistent PostgreSQL queue, lease fencing, retries and bounded concurrency |
| kinan-ai/aiDashboardRoutes.js | Authenticated API, admin assets, revision-checked review and publication |
| kinan-ai/secretStore.js | AES-256-GCM encrypted credential storage |
| kinan-ai/ui/ | Responsive Arabic dashboard with five screens |
| kinan-ai/db/002_worker_dashboard.sql | Review revisions, processed images, encrypted secrets and admin audit |

## Setup

1. Use Node.js 22, KINAN's PostgreSQL pool and the existing sharp dependency.
2. On a staging database, apply schema.sql followed by 002_worker_dashboard.sql using the project's migration runner. If the first migration already exists, apply only the second.
3. Configure verified free-only quota scopes and key aliases. See README.md for provider quotas and restrictions. For dashboard rotation, supply a deployment-held 32-byte master key. All worker replicas must share this key. Keep it separate from PostgreSQL, back it up in the deployment secret manager, and plan re-encryption before changing the master key.
4. Instantiate createKinanAi with the host adapters below. Mount dashboard before the host's fallback handler. Start worker.run(signal) in the dedicated worker process and abort it on shutdown. An expired lease can be reclaimed after shutdown, even if the previous holder did not complete.
5. Call enqueue({ batchId, productId, raw }) from the supplier intake path before enabling any customer-facing availability. The dashboard path is /api/admin/kinan-ai/control.

```js
const { createKinanAi } = require('./kinan-ai');

function installProductProcessor(adapters, signal) {
  const ai = createKinanAi(adapters);
  return {
    onRequest: ai.dashboard,
    onSupplierProduct: ai.enqueue,
    worker: () => ai.worker.run(signal)
  };
}

module.exports = { installProductProcessor };
```

## Host adapter contracts

| Adapter | Contract |
| --- | --- |
| pool | Existing pg Pool configured with statement, connection and lock timeouts |
| origin | Canonical HTTPS admin origin used for same-origin writes |
| authorize(req, capability) | Verify the existing KINAN session. Return { id } for authorized users or null. Map ai:read, ai:review, ai:manage and ai:publish to explicit permissions |
| loadImage({ productId, imageId, signal, maxBytes }) | Return a Buffer for a product-owned asset from trusted storage. Enforce maxBytes during reads and abort on signal. Use asset IDs from intake |
| getCategoryIds(job) | Return the relevant stable IDs from KINAN's allowed category tree, up to 120 per classification request |
| verifyClaims({ output, evidence, skus }) | Synchronous deterministic verifier for both languages, categories, keywords, specifications and SKU translations. Return true only if all claims are verified. With no verifier, a human must review the draft |
| estimateImageTokens(image, model) | Return a positive conservative token reservation for the normalized image. Omit to use text-only enrichment |
| publishListing(client, { job, payload, actor }) | Use the supplied SQL client and lock the current listing. Recheck source fingerprint, market eligibility, the KINAN publication policy and actor authorization before writing. Return true only when the change is part of the same transaction. Use an outbox for external effects if your catalog implementation requires them |
| masterKey | Optional 32-byte Buffer for admin credential rotation |
| resolveDeploymentSecret(ref) | Optional resolver for approved KINAN secret aliases. A key rotated in the dashboard takes precedence |
| concurrency | Number of concurrent jobs per worker process, default 2, max 8 |
| reportError(code) | Non-throwing callback for sanitized worker operational alerts |

The artifact targets a standalone handoff. The repository-specific adapters still require wiring in KINAN. Publication starts disabled and only the deployment operator can enable it in the active rules. A pipeline approval moves the draft to approved. Publishing is an explicit action and also requires a transactional host publisher. Keep product status pending in the existing catalog until the host publisher succeeds.

## Supplier payload

```json
{
  "title": "可调光台灯 包邮",
  "description": "三档调光",
  "facts": ["暖白光", "可折叠灯臂"],
  "price_minor": 1999,
  "currency": "EUR",
  "image_ids": ["cover", "detail"],
  "skus": [{ "id": "vendor-sku-42", "options": ["暖白色"] }]
}
```

Use a UUID batchId and stable KINAN productId. Send supplier product fields and omit customer data, credentials and provider headers. Optional source attributes can remain in raw for comparison. The pipeline sends only selected evidence and approved images to the model. Money remains in minor units. Raw options keep their supplier SKU IDs. If the source must be corrected, enqueue the corrected raw payload with a new fingerprint. A dashboard reprocess preserves the original raw payload and pinned rules version.

The local pre-check flags restricted product terms and unusable input before AI or image reads. Sharp accepts single-frame JPEG, PNG and WebP, limits input pixels and bytes, and outputs metadata-free WebP. The first four successfully normalized images are eligible for optional vision. The original assets are preserved. Scores are deterministic, with an approval threshold of at least 85 in the dashboard. Warnings lead to review. Critical flags prevent manual approval until the source is corrected. Unit tests use a verifier fixture. A deployment needs a real verifier to auto-approve.

## REST API

Every path below is relative to /api/admin/kinan-ai. POST requests require JSON, the configured same-origin Origin header and an authorized KINAN session. Job actions require a revision string obtained from the detail response.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /control | Arabic dashboard |
| GET | /overview | Queue counters, latency, quota and metrics |
| GET | /batches | Recent batches and completion tallies |
| POST | /batches/:id/pause | Stop new claims; in-flight work can finish |
| POST | /batches/:id/resume | Allow new claims |
| POST | /batches/:id/retry | Requeue failed jobs |
| GET | /jobs?status=needs_review | Recent jobs and status filter |
| GET | /jobs/:id | Raw input and output with revision and image IDs |
| GET | /jobs/:id/images/:imageId | Authenticated WebP preview |
| POST | /jobs/:id/edit | Edit both titles and descriptions |
| POST | /jobs/:id/reprocess | Reset draft and requeue |
| POST | /jobs/:id/approve | Approve a reviewable draft |
| POST | /jobs/:id/publish | Publish with separate permission and host checks |
| GET | /audit?kind=suspected_counterfeit | Recent audit actions and filtered warnings |
| GET, POST | /rules | Read or replace the active rules version |
| GET | /keys | Provider aliases and cooldown status |
| POST | /keys/rotate | Replace a registered alias value without disclosing it |

The overview polls every 10 seconds while visible. Lists display recent bounded results. Set log retention and image quotas for the target database. Disable request-body logging for the rotation endpoint. Use database roles and backup settings appropriate for catalog and encrypted-secret access.

## Verification

Run `node --test kinan-ai/test/*.test.js`. Tests exercise provider routing with mock responses, local input filtering, actual Sharp conversion, the review gate, dashboard authorization and encrypted key rotation. JavaScript syntax checks cover the queue, routes and frontend. Staging acceptance still requires both SQL migrations on the real database, simultaneous worker claims, pause/retry behavior, a genuine free-tier call, host permissions and an end-to-end publication transaction.
