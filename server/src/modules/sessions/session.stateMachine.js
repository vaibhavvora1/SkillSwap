const TRANSITIONS = {
  requested: new Set(['scheduled', 'declined', 'expired', 'cancelled']),
  scheduled: new Set(['in_progress', 'completed', 'cancelled']),
  in_progress: new Set(['completed', 'disputed']),
  completed: new Set(['settled']),
  disputed: new Set(['settled']),
  settled: new Set(),
  declined: new Set(),
  expired: new Set(),
  cancelled: new Set(),
};

export function canTransition(fromStatus, toStatus) {
  return Boolean(TRANSITIONS[fromStatus]?.has(toStatus));
}
