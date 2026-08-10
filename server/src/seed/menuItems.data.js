/**
 * Seed catalogue.
 *
 * Prices are in minor units (paise): 24900 === ₹249.00. Images are stable
 * Unsplash URLs; the UI degrades to a styled placeholder if one fails to load,
 * so the demo never shows a broken image.
 */
export const menuItems = [
  // ---------------------------------------------------------------- pizza --
  {
    name: 'Margherita Classica',
    slug: 'margherita-classica',
    description:
      'Slow-proved 48-hour dough, San Marzano tomato, torn fior di latte and fresh basil.',
    priceMinor: 32900,
    imageUrl:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80&auto=format&fit=crop',
    category: 'pizza',
    tags: ['bestseller', 'classic'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 18,
    rating: 4.7,
  },
  {
    name: 'Diavola Piccante',
    slug: 'diavola-piccante',
    description: 'Spicy salami, roasted chilli, smoked mozzarella and a drizzle of hot honey.',
    priceMinor: 44900,
    imageUrl:
      'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&q=80&auto=format&fit=crop',
    category: 'pizza',
    tags: ['spicy'],
    isVegetarian: false,
    spiceLevel: 3,
    preparationMinutes: 20,
    rating: 4.6,
  },
  {
    name: 'Truffle Mushroom Pizza',
    slug: 'truffle-mushroom-pizza',
    description: 'Wild mushroom medley, truffle cream, aged parmesan and thyme on a white base.',
    priceMinor: 49900,
    imageUrl:
      'https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?w=800&q=80&auto=format&fit=crop',
    category: 'pizza',
    tags: ['premium', 'chef-special'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 22,
    rating: 4.8,
  },

  // -------------------------------------------------------------- burgers --
  {
    name: 'Smash Double Cheeseburger',
    slug: 'smash-double-cheeseburger',
    description:
      'Two smashed patties, molten cheddar, house burger sauce and pickles in a toasted brioche bun.',
    priceMinor: 34900,
    imageUrl:
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80&auto=format&fit=crop',
    category: 'burgers',
    tags: ['bestseller'],
    isVegetarian: false,
    spiceLevel: 1,
    preparationMinutes: 15,
    rating: 4.9,
  },
  {
    name: 'Nashville Hot Chicken Burger',
    slug: 'nashville-hot-chicken-burger',
    description: 'Buttermilk-brined thigh, cayenne butter glaze, slaw and dill pickles.',
    priceMinor: 36900,
    imageUrl:
      'https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=800&q=80&auto=format&fit=crop',
    category: 'burgers',
    tags: ['spicy'],
    isVegetarian: false,
    spiceLevel: 3,
    preparationMinutes: 16,
    rating: 4.5,
  },
  {
    name: 'Beetroot & Halloumi Burger',
    slug: 'beetroot-halloumi-burger',
    description: 'Char-grilled halloumi, beetroot patty, harissa mayo and rocket.',
    priceMinor: 31900,
    imageUrl:
      'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=800&q=80&auto=format&fit=crop',
    category: 'burgers',
    tags: ['vegetarian'],
    isVegetarian: true,
    spiceLevel: 1,
    preparationMinutes: 14,
    rating: 4.3,
  },

  // --------------------------------------------------------------- indian --
  {
    name: 'Hyderabadi Dum Biryani',
    slug: 'hyderabadi-dum-biryani',
    description: 'Long-grain basmati layered with saffron, fried onion and slow-cooked masala.',
    priceMinor: 42900,
    imageUrl:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&q=80&auto=format&fit=crop',
    category: 'indian',
    tags: ['bestseller', 'signature'],
    isVegetarian: false,
    spiceLevel: 2,
    preparationMinutes: 28,
    rating: 4.8,
  },
  {
    name: 'Paneer Butter Masala',
    slug: 'paneer-butter-masala',
    description: 'Cottage cheese in a silky tomato-cashew gravy, finished with cream and kasuri methi.',
    priceMinor: 32900,
    imageUrl:
      'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&q=80&auto=format&fit=crop',
    category: 'indian',
    tags: ['vegetarian', 'creamy'],
    isVegetarian: true,
    spiceLevel: 1,
    preparationMinutes: 20,
    rating: 4.6,
  },
  {
    name: 'Butter Garlic Naan Basket',
    slug: 'butter-garlic-naan-basket',
    description: 'Four tandoor-fresh naans brushed with garlic butter and coriander.',
    priceMinor: 14900,
    imageUrl:
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&q=80&auto=format&fit=crop',
    category: 'indian',
    tags: ['vegetarian', 'sharing'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 10,
    rating: 4.4,
  },

  // ---------------------------------------------------------------- sides --
  {
    name: 'Truffle Parmesan Fries',
    slug: 'truffle-parmesan-fries',
    description: 'Triple-cooked fries tossed in truffle oil, parmesan and parsley.',
    priceMinor: 18900,
    imageUrl:
      'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&q=80&auto=format&fit=crop',
    category: 'sides',
    tags: ['vegetarian', 'popular'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 12,
    rating: 4.7,
  },
  {
    name: 'Korean Glazed Wings',
    slug: 'korean-glazed-wings',
    description: 'Six double-fried wings in gochujang glaze with sesame and spring onion.',
    priceMinor: 27900,
    imageUrl:
      'https://images.unsplash.com/photo-1608039755401-742074f0548d?w=800&q=80&auto=format&fit=crop',
    category: 'sides',
    tags: ['spicy', 'sharing'],
    isVegetarian: false,
    spiceLevel: 2,
    preparationMinutes: 18,
    rating: 4.6,
  },
  {
    name: 'Garden Caesar Salad',
    slug: 'garden-caesar-salad',
    description: 'Baby gem, sourdough croutons, shaved parmesan and a classic Caesar dressing.',
    priceMinor: 24900,
    imageUrl:
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80&auto=format&fit=crop',
    category: 'sides',
    tags: ['vegetarian', 'light'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 8,
    rating: 4.2,
  },

  // ------------------------------------------------------------- desserts --
  {
    name: 'Molten Chocolate Lava Cake',
    slug: 'molten-chocolate-lava-cake',
    description: '70% dark chocolate pudding with a liquid centre and vanilla bean ice cream.',
    priceMinor: 21900,
    imageUrl:
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&q=80&auto=format&fit=crop',
    category: 'desserts',
    tags: ['vegetarian', 'bestseller'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 12,
    rating: 4.9,
  },
  {
    name: 'New York Baked Cheesecake',
    slug: 'new-york-baked-cheesecake',
    description: 'Dense vanilla cheesecake on a butter-biscuit base with berry compote.',
    priceMinor: 23900,
    imageUrl:
      'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=800&q=80&auto=format&fit=crop',
    category: 'desserts',
    tags: ['vegetarian'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 6,
    rating: 4.5,
  },

  // ------------------------------------------------------------ beverages --
  {
    name: 'Salted Caramel Cold Brew',
    slug: 'salted-caramel-cold-brew',
    description: '18-hour cold brew over ice with salted caramel and oat milk.',
    priceMinor: 17900,
    imageUrl:
      'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&q=80&auto=format&fit=crop',
    category: 'beverages',
    tags: ['vegetarian', 'cold'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 5,
    rating: 4.4,
  },
  {
    name: 'Belgian Chocolate Shake',
    slug: 'belgian-chocolate-shake',
    description: 'Thick shake blended with Belgian chocolate, topped with whipped cream.',
    priceMinor: 19900,
    imageUrl:
      'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&q=80&auto=format&fit=crop',
    category: 'beverages',
    tags: ['vegetarian', 'indulgent'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 7,
    rating: 4.6,
  },
  {
    name: 'Fresh Lime & Mint Cooler',
    slug: 'fresh-lime-mint-cooler',
    description: 'Hand-pressed lime, muddled mint and sparkling water over crushed ice.',
    priceMinor: 12900,
    imageUrl:
      'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&q=80&auto=format&fit=crop',
    category: 'beverages',
    tags: ['vegetarian', 'refreshing'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 4,
    rating: 4.3,
  },
  {
    name: 'Seasonal Mango Sticky Rice',
    slug: 'seasonal-mango-sticky-rice',
    description: 'Coconut sticky rice with Alphonso mango — available only in season.',
    priceMinor: 25900,
    imageUrl:
      'https://images.unsplash.com/photo-1621293954908-907159247fc8?w=800&q=80&auto=format&fit=crop',
    category: 'desserts',
    tags: ['vegetarian', 'seasonal'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 10,
    rating: 4.5,
    // Intentionally unavailable: exercises the "sold out" path in the UI and
    // the 422 rejection in the order service.
    isAvailable: false,
  },
];

export default menuItems;
