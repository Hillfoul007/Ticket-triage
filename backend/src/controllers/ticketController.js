const ticketService = require('../services/ticketService');

class TicketController {
  analyzeTicket(req, res) {
    try {
      const { message } = req.body;

      if (!message || typeof message !== 'string') {
        return res.status(400).json({
          error: 'Validation Error',
          detail: 'Request body must contain a "message" field of type string.'
        });
      }

      const trimmed = message.trim();
      if (trimmed.length === 0) {
        return res.status(400).json({
          error: 'Validation Error',
          detail: 'Ticket message cannot be empty.'
        });
      }

      if (trimmed.length > 5000) {
        return res.status(400).json({
          error: 'Validation Error',
          detail: 'Ticket message cannot exceed 5000 characters.'
        });
      }

      const result = ticketService.analyzeAndSave(trimmed);
      return res.status(201).json(result);
    } catch (err) {
      console.error('Error analyzing ticket:', err);
      return res.status(500).json({
        error: 'Internal Server Error',
        detail: 'Failed to analyze ticket.'
      });
    }
  }

  listTickets(req, res) {
    try {
      const limit = Math.min(parseInt(req.query.limit) || 50, 200);
      const tickets = ticketService.getRecent(limit);
      return res.json({ tickets, count: tickets.length });
    } catch (err) {
      console.error('Error listing tickets:', err);
      return res.status(500).json({
        error: 'Internal Server Error',
        detail: 'Failed to list tickets.'
      });
    }
  }
}

module.exports = new TicketController();
