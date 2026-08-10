import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * A menu item is catalogue data. It is deliberately NOT embedded by reference
 * into an order — orders snapshot the name/price at purchase time so that a
 * later price change cannot rewrite the history of a completed order.
 */
const menuItemSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [400, 'Description cannot exceed 400 characters'],
    },
    // Integer minor units (paise). See utils/money.js for the rationale.
    priceMinor: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'priceMinor must be an integer amount in minor units',
      },
    },
    currency: { type: String, default: 'INR', uppercase: true, minlength: 3, maxlength: 3 },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    tags: { type: [String], default: [] },
    isVegetarian: { type: Boolean, default: false },
    spiceLevel: { type: Number, min: 0, max: 3, default: 0 },
    preparationMinutes: { type: Number, min: 1, max: 180, default: 20 },
    rating: { type: Number, min: 0, max: 5, default: 4.5 },
    // Soft availability flag — an unavailable item stays visible in past orders
    // and can be re-enabled without losing its id.
    isAvailable: { type: Boolean, default: true, index: true },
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

// Supports the "available items in a category, cheapest first" listing query.
menuItemSchema.index({ isAvailable: 1, category: 1, priceMinor: 1 });
// Powers ?search= without needing a separate search service.
menuItemSchema.index({ name: 'text', description: 'text', tags: 'text' });

menuItemSchema.virtual('price').get(function price() {
  return this.priceMinor / 100;
});

export const MenuItem = mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema);

export default MenuItem;
