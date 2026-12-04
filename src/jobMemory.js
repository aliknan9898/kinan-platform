'use strict';

const { performance } = require('node:perf_hooks');
const { getHeapStatistics } = require('node:v8');

const MIB = 1024 ** 2;
const active = new Map();

function snapshot() {
  const { rss, heapUsed } = process.memoryUsage();
  return { rss_mib: Math.round(rss / MIB), heap_mib: Math.round(heapUsed / MIB) };
}

function activeJobs() {
  const now = performance.now();
  return [...active.values()].map(({ job, start }) => ({ job, elapsed_ms: Math.round(now - start) }));
}

function track(job, fn) {
  return async () => {
    const run = { job, start: performance.now() };
    const before = snapshot();
    active.set(run, run);
    console.info('[job-memory] start', { job, ...before });
    try {
      return await fn();
    } finally {
      active.delete(run);
      const after = snapshot();
      console.info('[job-memory] finish', {
        job, elapsed_ms: Math.round(performance.now() - run.start), ...after,
        heap_delta_mib: after.heap_mib - before.heap_mib
      });
    }
  };
}

function heapLimitMib() { return Math.round(getHeapStatistics().heap_size_limit / MIB); }

module.exports = { snapshot, activeJobs, track, heapLimitMib };
