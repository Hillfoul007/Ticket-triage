const express = require('express');
const router = express.Router();
const controller = require('../controllers/ticketController');

router.post('/tickets/analyze', (req, res) => controller.analyzeTicket(req, res));
router.get('/tickets', (req, res) => controller.listTickets(req, res));

module.exports = router;
