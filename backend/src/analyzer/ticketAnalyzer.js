const { CATEGORY_KEYWORDS, URGENCY_KEYWORDS, SEVERITY_SIGNALS } = require('../config/keywords');

class TicketAnalyzer {
  analyze(message) {
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      throw new Error('Ticket message is required and must be a non-empty string.');
    }

    const text = message.toLowerCase().trim();

    const categoryResult = this._classifyCategory(text);
    const urgency = this._detectUrgency(text);
    const severitySignals = this._detectSeverity(text);
    const keywords = this._extractKeywords(text);
    const priority = this._assignPriority(categoryResult, urgency, severitySignals);
    const confidence = this._calcConfidence(categoryResult, urgency, severitySignals);

    return {
      category: categoryResult.category,
      priority,
      urgency: urgency.isUrgent,
      urgencyKeywords: urgency.matched,
      confidence: Math.round(confidence * 100) / 100,
      keywords,
      severitySignals: severitySignals.matched,
      isSecurityEscalation: categoryResult.category === 'Security'
    };
  }

  // Scores each category by how many keywords matched, picks the best one.
  _classifyCategory(text) {
    let best = { category: 'Other', matchCount: 0, total: 0, score: 0 };

    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      let matchCount = 0;
      for (const kw of keywords) {
        if (text.includes(kw)) matchCount++;
      }

      // weighted score: raw matches + ratio bonus
      const score = matchCount > 0 ? matchCount + (matchCount / keywords.length) : 0;

      if (score > best.score) {
        best = { category, matchCount, total: keywords.length, score };
      }
    }

    return best;
  }

  _detectUrgency(text) {
    const matched = URGENCY_KEYWORDS.filter(kw => text.includes(kw));
    return { isUrgent: matched.length > 0, matched };
  }

  _detectSeverity(text) {
    const matched = [];
    let level = 'low';

    for (const sev of ['critical', 'high', 'medium', 'low']) {
      for (const signal of SEVERITY_SIGNALS[sev]) {
        if (text.includes(signal)) {
          matched.push({ level: sev, signal });
          // bubble up to the highest severity we find
          if (level === 'low' ||
            (level === 'medium' && (sev === 'high' || sev === 'critical')) ||
            (level === 'high' && sev === 'critical')) {
            level = sev;
          }
        }
      }
    }

    return { level, matched };
  }

  _extractKeywords(text) {
    const found = new Set();

    for (const keywords of Object.values(CATEGORY_KEYWORDS)) {
      for (const kw of keywords) {
        if (text.includes(kw)) found.add(kw);
      }
    }
    for (const kw of URGENCY_KEYWORDS) {
      if (text.includes(kw)) found.add(kw);
    }

    return Array.from(found);
  }

  // Security tickets always get P0 — that's the custom rule.
  _assignPriority(categoryResult, urgency, severity) {
    if (categoryResult.category === 'Security') return 'P0';

    if (severity.level === 'critical' || (urgency.isUrgent && severity.level === 'high')) {
      return 'P0';
    }
    if (severity.level === 'high' || (urgency.isUrgent && severity.level === 'medium')) {
      return 'P1';
    }
    if (severity.level === 'medium' || urgency.isUrgent) {
      return 'P2';
    }
    return 'P3';
  }

  _calcConfidence(categoryResult, urgency, severity) {
    if (categoryResult.category === 'Other') {
      return Math.min(0.3, urgency.matched.length * 0.1);
    }

    let confidence;
    if (categoryResult.matchCount >= 4) confidence = 0.9;
    else if (categoryResult.matchCount >= 3) confidence = 0.8;
    else if (categoryResult.matchCount >= 2) confidence = 0.7;
    else confidence = 0.5;

    // small bumps for urgency and severity signals
    if (urgency.isUrgent) {
      confidence = Math.min(1.0, confidence + 0.05 * urgency.matched.length);
    }
    confidence = Math.min(1.0, confidence + 0.03 * severity.matched.length);

    return confidence;
  }
}

module.exports = TicketAnalyzer;
