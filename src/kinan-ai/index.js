'use strict';

const { ProviderStore } = require('./providerStore');
const { createRouter } = require('./aiRouter');
const { createProductPipeline } = require('./productPipeline');
const { createQueueWorker, enqueue } = require('./queueWorker');
const { createAiDashboardRoutes } = require('./aiDashboardRoutes');
const { createSecretStore } = require('./secretStore');

function createKinanAi(options) {
  const { pool, authorize, origin, loadImage, getCategoryIds, verifyClaims, publishListing,
    masterKey, resolveDeploymentSecret, estimateImageTokens, concurrency, reportError } = options;
  for (const [name, value] of Object.entries({ authorize, loadImage, getCategoryIds })) {
    if (typeof value !== 'function') throw new TypeError(`Missing host adapter: ${name}`);
  }
  const secrets = masterKey ? createSecretStore(pool, masterKey) : undefined;
  const resolveSecret = async (ref) => {
    const stored = await secrets?.resolve(ref);
    return stored ?? resolveDeploymentSecret?.(ref);
  };
  const enrich = createRouter({ store: new ProviderStore(pool), resolveSecret, estimateImageTokens });
  const pipeline = createProductPipeline({ enrich, loadImage, getCategoryIds, verifyClaims });
  const worker = createQueueWorker({ pool, pipeline, concurrency, reportError });
  const dashboard = createAiDashboardRoutes({ pool, authorize, origin, secrets, publishListing });

  return { dashboard, worker, enqueue: (job) => enqueue(pool, job) };
}

module.exports = { createKinanAi };
