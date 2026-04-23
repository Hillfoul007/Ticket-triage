const { v4: uuidv4 } = require('uuid');
const TicketAnalyzer = require('../analyzer/ticketAnalyzer');
const { insertTicket, getRecentTickets } = require('../database/db');

const analyzer = new TicketAnalyzer();

class TicketService {
  analyzeAndSave(message) {
    const result = analyzer.analyze(message);

    const ticket = {
      id: uuidv4(),
      message: message.trim(),
      ...result
    };

    insertTicket(ticket);
    return ticket;
  }

  getRecent(limit = 50) {
    return getRecentTickets(limit);
  }
}

module.exports = new TicketService();
