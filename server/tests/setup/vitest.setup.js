/**
 * Global test bootstrap.
 *
 * Env vars must be set BEFORE any module reads config/env.js, so this file
 * runs as a Vitest setupFile (which is imported ahead of the test modules).
 *
 * The simulator is switched off by default: timer-driven background writes
 * would otherwise mutate orders mid-assertion and make the suite flaky. The
 * one test that cares about the simulator turns it on explicitly.
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.ORDER_SIMULATION_ENABLED = 'false';
process.env.CURRENCY = 'INR';
process.env.DELIVERY_FEE_MINOR = '4900';
process.env.FREE_DELIVERY_THRESHOLD_MINOR = '59900';
process.env.TAX_RATE = '0.05';
