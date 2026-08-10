import mongoose from 'mongoose';
import { ORDER_STATUS, ORDER_STATUSES } from '../constants/orderStatus.js';

const { Schema } = mongoose;

/**
 * Line item = an immutable snapshot of a menu item at the moment of purchase.
 * `menuItemId` is kept for analytics/re-order, but the name and price shown on
 * the receipt come from these frozen fields.
 */
const orderItemSchema = new Schema(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true, trim: true },
    imageUrl: { type: String, trim: true },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

/** Append-only audit trail: who/what moved the order, and when. */
const statusHistorySchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true, default: () => new Date() },
    note: { type: String, trim: true, maxlength: 200 },
    source: {
      type: String,
      enum: ['system', 'simulation', 'staff', 'customer'],
      default: 'system',
    },
  },
  { _id: false }
);

const deliveryDetailsSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, trim: true, maxlength: 80 },
    postalCode: { type: String, trim: true, maxlength: 12 },
    instructions: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

/** Server-computed money breakdown. The client never sends totals. */
const pricingSchema = new Schema(
  {
    subtotalMinor: { type: Number, required: true, min: 0 },
    deliveryFeeMinor: { type: Number, required: true, min: 0 },
    taxMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR' },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    // Short, human-quotable reference ("FD-7Q2K4M") for support conversations.
    // The Mongo _id stays the technical primary key.
    reference: { type: String, required: true, unique: true, index: true, uppercase: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'An order must contain at least one item',
      },
    },
    delivery: { type: deliveryDetailsSchema, required: true },
    pricing: { type: pricingSchema, required: true },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: ORDER_STATUS.RECEIVED,
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    estimatedDeliveryAt: { type: Date },
    placedAt: { type: Date, default: () => new Date(), index: true },
    completedAt: { type: Date },
    cancellationReason: { type: String, trim: true, maxlength: 200 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

// "Active orders, newest first" — the dashboard/list query.
orderSchema.index({ status: 1, placedAt: -1 });

orderSchema.virtual('itemCount').get(function itemCount() {
  return this.items.reduce((total, item) => total + item.quantity, 0);
});

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

export default Order;
