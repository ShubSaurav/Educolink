/**
 * Subscription & Validity helper for EducoLink
 */

export function getSubscriptionValidity(user) {
  if (!user) {
    return {
      isPremium: false,
      tier: 'free',
      status: 'guest',
      label: 'Free Plan',
      badgeText: 'Free',
      daysLeft: 0,
      hoursLeft: 0,
      validUntil: null,
      validUntilFormatted: null,
      isExpired: false,
      validityText: 'Free Plan',
    };
  }

  const sub = user.subscription || {};
  const isPremium = Boolean(user.isPremium);
  const currentPeriodEnd = sub.currentPeriodEnd;

  if (!isPremium || !currentPeriodEnd) {
    return {
      isPremium,
      tier: sub.tier || 'free',
      status: sub.status || 'free',
      label: isPremium ? (sub.planLabel || 'Premium Pass') : 'Free Plan',
      badgeText: isPremium ? 'PRO' : 'Free',
      daysLeft: 0,
      hoursLeft: 0,
      validUntil: null,
      validUntilFormatted: null,
      isExpired: sub.status === 'expired',
      validityText: isPremium ? 'Active' : 'Free Plan',
    };
  }

  const now = Date.now();
  const end = new Date(currentPeriodEnd).getTime();
  const diffMs = end - now;

  if (diffMs <= 0) {
    return {
      isPremium: false,
      tier: sub.tier || 'free',
      status: 'expired',
      label: 'Plan Expired',
      badgeText: 'Expired',
      daysLeft: 0,
      hoursLeft: 0,
      validUntil: currentPeriodEnd,
      validUntilFormatted: new Date(currentPeriodEnd).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
      isExpired: true,
      validityText: 'Expired',
    };
  }

  const daysLeft = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hoursLeft = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  let validityText = '';
  if (daysLeft > 1) {
    validityText = `${daysLeft} days left`;
  } else if (daysLeft === 1) {
    validityText = `1 day left`;
  } else if (hoursLeft > 0) {
    validityText = `${hoursLeft}h left`;
  } else {
    validityText = `Expiring soon`;
  }

  const validUntilFormatted = new Date(currentPeriodEnd).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return {
    isPremium: true,
    tier: sub.tier || 'premium',
    status: sub.status || 'active',
    label: sub.planLabel || (sub.interval === 'year' ? 'Premium Yearly' : 'Premium Monthly'),
    badgeText: `PRO • ${daysLeft > 0 ? `${daysLeft}d` : `${hoursLeft}h`}`,
    daysLeft,
    hoursLeft,
    validUntil: currentPeriodEnd,
    validUntilFormatted,
    isExpired: false,
    validityText,
  };
}

