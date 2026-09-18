// Single source of truth for subscription plan limits/pricing (mirrors website pricing section).
// durationDays === null means the plan never expires (Enterprise).
// maxUsers/maxOrdersPerMonth === null means unlimited.
module.exports = {
  starter: {
    key: 'starter',
    label: 'Starter',
    price: 0,
    maxUsers: 1,
    maxOrdersPerMonth: 100,
    durationDays: 30
  },
  professional: {
    key: 'professional',
    label: 'Professional',
    price: 4999,
    maxUsers: 15,
    maxOrdersPerMonth: null,
    durationDays: 30
  },
  enterprise: {
    key: 'enterprise',
    label: 'Enterprise',
    price: null,
    maxUsers: null,
    maxOrdersPerMonth: null,
    durationDays: null
  }
};
