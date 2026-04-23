const TicketAnalyzer = require('../src/analyzer/ticketAnalyzer');

describe('TicketAnalyzer', () => {
  let analyzer;

  beforeEach(() => {
    analyzer = new TicketAnalyzer();
  });

  describe('category classification', () => {
    test('billing ticket', () => {
      const result = analyzer._classifyCategory('i was overcharged on my invoice, need a refund please');
      expect(result.category).toBe('Billing');
      expect(result.matchCount).toBeGreaterThan(0);
    });

    test('technical ticket', () => {
      const result = analyzer._classifyCategory('the api is returning a 500 error and the server keeps crashing');
      expect(result.category).toBe('Technical');
    });

    test('account ticket', () => {
      const result = analyzer._classifyCategory('i cannot login, my password reset is not working');
      expect(result.category).toBe('Account');
    });

    test('feature request', () => {
      const result = analyzer._classifyCategory('it would be nice if you could add dark mode as a feature');
      expect(result.category).toBe('Feature Request');
    });

    test('security ticket (custom rule)', () => {
      const result = analyzer._classifyCategory('we detected a security breach and possible data leak');
      expect(result.category).toBe('Security');
    });

    test('falls back to Other for unrecognized messages', () => {
      const result = analyzer._classifyCategory('hello, I just wanted to say hi');
      expect(result.category).toBe('Other');
    });
  });

  describe('urgency detection', () => {
    test('picks up urgent keywords', () => {
      const result = analyzer._detectUrgency('this is urgent, our production is down asap');
      expect(result.isUrgent).toBe(true);
      expect(result.matched).toContain('urgent');
      expect(result.matched).toContain('asap');
    });

    test('not urgent for calm messages', () => {
      const result = analyzer._detectUrgency('just a small question about my plan');
      expect(result.isUrgent).toBe(false);
      expect(result.matched).toHaveLength(0);
    });
  });

  describe('priority assignment', () => {
    test('P0 for security tickets regardless of severity (custom rule)', () => {
      const cat = { category: 'Security', matchCount: 2, total: 20, score: 2.1 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'low', matched: [] };
      expect(analyzer._assignPriority(cat, urg, sev)).toBe('P0');
    });

    test('P0 for critical severity', () => {
      const cat = { category: 'Technical', matchCount: 2, total: 20, score: 2.1 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'critical', matched: [{ level: 'critical', signal: 'production down' }] };
      expect(analyzer._assignPriority(cat, urg, sev)).toBe('P0');
    });

    test('P1 for high severity', () => {
      const cat = { category: 'Billing', matchCount: 1, total: 20, score: 1.05 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'high', matched: [{ level: 'high', signal: 'major issue' }] };
      expect(analyzer._assignPriority(cat, urg, sev)).toBe('P1');
    });

    test('P1 for urgent + medium severity', () => {
      const cat = { category: 'Account', matchCount: 1, total: 15, score: 1.07 };
      const urg = { isUrgent: true, matched: ['urgent'] };
      const sev = { level: 'medium', matched: [] };
      expect(analyzer._assignPriority(cat, urg, sev)).toBe('P1');
    });

    test('P3 for low severity with no urgency', () => {
      const cat = { category: 'Feature Request', matchCount: 1, total: 15, score: 1.07 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'low', matched: [] };
      expect(analyzer._assignPriority(cat, urg, sev)).toBe('P3');
    });
  });

  describe('full analysis (integration)', () => {
    test('billing ticket end-to-end', () => {
      const result = analyzer.analyze('I was double charged on my last invoice. Please issue a refund immediately.');
      expect(result.category).toBe('Billing');
      expect(result.priority).toMatch(/P[0-3]/);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.keywords).toEqual(expect.arrayContaining(['invoice', 'refund']));
    });

    test('security ticket gets P0 and escalation flag', () => {
      const result = analyzer.analyze('We detected a security breach with unauthorized access to user data. Possible data leak.');
      expect(result.category).toBe('Security');
      expect(result.priority).toBe('P0');
      expect(result.isSecurityEscalation).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    test('urgent production issue gets P0', () => {
      const result = analyzer.analyze('URGENT: Production is completely down. All users affected. We need help asap!');
      expect(result.urgency).toBe(true);
      expect(result.priority).toBe('P0');
    });

    test('throws on empty message', () => {
      expect(() => analyzer.analyze('')).toThrow();
    });

    test('throws on null', () => {
      expect(() => analyzer.analyze(null)).toThrow();
    });

    test('confidence stays in 0-1 range', () => {
      const result = analyzer.analyze('My server has a performance issue and loading is slow.');
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    });
  });

  describe('confidence scoring', () => {
    test('low confidence when category is Other', () => {
      const cat = { category: 'Other', matchCount: 0, total: 0, score: 0 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'low', matched: [] };
      expect(analyzer._calcConfidence(cat, urg, sev)).toBeLessThanOrEqual(0.3);
    });

    test('more keyword matches = higher confidence', () => {
      const cat1 = { category: 'Technical', matchCount: 1, total: 20, score: 1 };
      const cat2 = { category: 'Technical', matchCount: 4, total: 20, score: 4 };
      const urg = { isUrgent: false, matched: [] };
      const sev = { level: 'low', matched: [] };

      expect(analyzer._calcConfidence(cat2, urg, sev)).toBeGreaterThan(
        analyzer._calcConfidence(cat1, urg, sev)
      );
    });
  });
});
