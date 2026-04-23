// Keyword dictionaries for ticket classification.
// To add a new category or tweak detection, just edit these lists.

const CATEGORY_KEYWORDS = {
  // Custom rule: security-related tickets get auto-escalated to P0
  Security: [
    'security', 'breach', 'hack', 'hacked', 'vulnerability', 'exploit',
    'unauthorized', 'phishing', 'malware', 'ransomware', 'data leak',
    'compromised', 'intrusion', 'ddos', 'attack', 'ssl', 'certificate',
    'encryption', 'firewall', '2fa', 'mfa', 'authentication bypass',
    'injection', 'xss', 'csrf'
  ],
  Billing: [
    'billing', 'invoice', 'charge', 'payment', 'refund', 'subscription',
    'price', 'cost', 'fee', 'plan', 'upgrade', 'downgrade', 'credit card',
    'receipt', 'overcharged', 'double charged', 'prorate', 'discount',
    'coupon', 'trial', 'renewal', 'cancel subscription'
  ],
  Technical: [
    'bug', 'error', 'crash', 'slow', 'not working', 'broken', 'fix',
    'issue', 'glitch', 'freeze', 'timeout', 'loading', 'performance',
    'api', 'server', 'database', 'deploy', 'integration', 'latency',
    'downtime', '500', '404', '503', 'stack trace', 'exception',
    'memory leak', 'cpu', 'disk', 'network'
  ],
  Account: [
    'account', 'login', 'password', 'reset', 'access', 'permission',
    'role', 'profile', 'settings', 'email', 'username', 'locked out',
    'deactivate', 'delete account', 'sign up', 'register', 'verification',
    'two factor', 'sso', 'oauth'
  ],
  'Feature Request': [
    'feature', 'request', 'suggest', 'improve', 'enhancement', 'add',
    'would be nice', 'could you', 'wish', 'idea', 'proposal', 'roadmap',
    'new functionality', 'capability', 'integration request', 'support for',
    'please add', 'looking for', 'need ability'
  ]
};

const URGENCY_KEYWORDS = [
  'urgent', 'asap', 'immediately', 'critical', 'emergency', 'down',
  'outage', 'production down', 'blocking', 'showstopper', 'p0',
  'cannot work', 'business impact', 'revenue loss', 'deadline',
  'time sensitive', 'right now', 'help asap', 'need help now',
  'system down', 'site down', 'service unavailable'
];

const SEVERITY_SIGNALS = {
  critical: [
    'production down', 'system down', 'site down', 'complete outage',
    'data loss', 'security breach', 'all users affected', 'cannot access',
    'service unavailable', 'revenue loss', 'critical bug'
  ],
  high: [
    'major issue', 'many users', 'significant impact', 'workaround needed',
    'degraded', 'partially down', 'intermittent', 'failing', 'urgent fix',
    'blocking deployment', 'regression'
  ],
  medium: [
    'some users', 'minor issue', 'inconvenience', 'workaround available',
    'not ideal', 'occasional', 'sometimes', 'inconsistent'
  ],
  low: [
    'nice to have', 'cosmetic', 'minor', 'low priority', 'when possible',
    'no rush', 'future', 'eventually', 'suggestion', 'feedback'
  ]
};

module.exports = { CATEGORY_KEYWORDS, URGENCY_KEYWORDS, SEVERITY_SIGNALS };
