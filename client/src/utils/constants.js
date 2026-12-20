// Mirrors server/src/utils/constants.js. Change both together.
export const ROLES = { DONOR: 'donor', RECEIVER: 'receiver' };

export const FOOD_CATEGORIES = [
  { value: 'produce', label: 'Produce' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'prepared_meal', label: 'Prepared meal' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'packaged', label: 'Packaged food' },
  { value: 'other', label: 'Other' },
];

export const DIETARY_TYPES = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'non_vegetarian', label: 'Non-vegetarian' },
  { value: 'gluten_free', label: 'Gluten-free' },
  { value: 'other', label: 'Other' },
];

export const QUANTITY_UNITS = [
  { value: 'servings', label: 'servings' },
  { value: 'kg', label: 'kg' },
  { value: 'items', label: 'items' },
];

export const labelOf = (list, value) => list.find((o) => o.value === value)?.label ?? value;

export const DEMO_PASSWORD = 'Demo@12345';
export const DEMO_DONOR_EMAIL = 'donor1@demo.platerelay.test';
export const DEMO_RECEIVER_EMAIL = 'receiver1@demo.platerelay.test';