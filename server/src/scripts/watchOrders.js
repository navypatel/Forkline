import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Order from '../models/Order.js';
import { ORDER_STATUS_LABELS } from '../constants/orderStatus.js';
import { toMajor } from '../utils/money.js';

/**
 * Prints live order state to the terminal, so you can watch the database change
 * while the UI updates beside it. For demos and manual verification only.
 *
 *   npm run watch:orders              # the 10 most recent orders, one line each
 *   npm run watch:orders FD-LNEYM4    # one order in full, including its history
 *
 * Change streams would be the natural tool here, but they require a replica set
 * and the docker-compose Mongo is a standalone — so this polls instead, and only
 * redraws when something actually changed.
 */

const POLL_MS = 1000;
const reference = process.argv[2]?.toUpperCase();

const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;

const STATUS_COLOUR = {
  ORDER_RECEIVED: (s) => `\x1b[33m${s}\x1b[0m`,
  PREPARING: (s) => `\x1b[33m${s}\x1b[0m`,
  OUT_FOR_DELIVERY: (s) => `\x1b[34m${s}\x1b[0m`,
  DELIVERED: (s) => `\x1b[32m${s}\x1b[0m`,
  CANCELLED: (s) => `\x1b[31m${s}\x1b[0m`,
};

const label = (status) => ORDER_STATUS_LABELS[status] ?? status;
const paint = (status) => (STATUS_COLOUR[status] ?? ((s) => s))(label(status));
const clock = (value) => new Date(value).toISOString().slice(11, 19);
const money = (minor) => `₹${toMajor(minor)}`;

/**
 * Pads to a visible width, ignoring ANSI colour codes — `padEnd` counts the
 * escape sequences as characters and misaligns every coloured column.
 */
function pad(text, width) {
  const visible = text.replace(/\x1b\[[0-9;]*m/g, '').length;
  return text + ' '.repeat(Math.max(0, width - visible));
}

/** One line per order. */
function renderList(orders) {
  if (orders.length === 0) return dim('  no orders yet — place one in the browser');

  return orders
    .map((order) => {
      // `.lean()` strips virtuals, so itemCount is derived here rather than read.
      const units = order.items.reduce((total, item) => total + item.quantity, 0);

      return [
        '  ',
        pad(bold(order.reference), 12),
        pad(paint(order.status), 22),
        money(order.pricing.totalMinor).padStart(9),
        dim(`  ${units} item${units === 1 ? '' : 's'}`),
        dim(`  ${order.delivery.name}`),
      ].join('');
    })
    .join('\n');
}

/** Full detail for one order, including the status audit trail. */
function renderDetail(order) {
  const { pricing } = order;

  return [
    `  ${bold(order.reference)}   ${paint(order.status)}`,
    '',
    dim('  items'),
    ...order.items.map(
      (item) =>
        `    ${item.quantity} × ${pad(item.name, 30)}` +
        `${money(item.unitPriceMinor).padStart(9)} each  →${money(item.lineTotalMinor).padStart(10)}`
    ),
    '',
    dim('  pricing'),
    `    subtotal   ${money(pricing.subtotalMinor).padStart(10)}`,
    `    delivery   ${(pricing.deliveryFeeMinor === 0 ? 'free' : money(pricing.deliveryFeeMinor)).padStart(10)}`,
    `    tax        ${money(pricing.taxMinor).padStart(10)}`,
    `    ${bold('total')}      ${bold(money(pricing.totalMinor).padStart(10))}`,
    '',
    dim('  status history'),
    ...order.statusHistory.map(
      (entry) => `    ${dim(clock(entry.at))}  ${pad(paint(entry.status), 22)}${dim(entry.source)}`
    ),
    '',
    dim(`  ${order.delivery.name} — ${order.delivery.address}`),
  ].join('\n');
}

async function main() {
  await connectDatabase();

  process.stdout.write(
    `\nWatching ${reference ? `order ${bold(reference)}` : `the ${bold('10')} most recent orders`}. Ctrl+C to stop.\n`
  );

  let previous = '';

  const tick = async () => {
    const orders = reference
      ? await Order.find({ reference }).lean()
      : await Order.find().sort({ createdAt: -1 }).limit(10).lean();

    const body = reference
      ? orders[0]
        ? renderDetail(orders[0])
        : dim(`  no order found with reference ${reference}`)
      : renderList(orders);

    // Only redraw on a real change, so the terminal stays readable on video
    // instead of flickering once a second.
    if (body === previous) return;
    previous = body;

    process.stdout.write(`\n${dim(`── ${clock(Date.now())} ${'─'.repeat(46)}`)}\n${body}\n`);
  };

  await tick();
  const timer = setInterval(() => {
    tick().catch((error) => process.stderr.write(`poll failed: ${error.message}\n`));
  }, POLL_MS);

  const stop = async () => {
    clearInterval(timer);
    await disconnectDatabase();
    process.stdout.write('\nStopped watching.\n');
    process.exit(0);
  };

  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch(async (error) => {
  process.stderr.write(`Failed to start watcher: ${error.message}\n`);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
