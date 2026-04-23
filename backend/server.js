const express = require('express');
const cors = require('cors');
const ticketRoutes = require('./src/routes/tickets');
const { initializeDatabase } = require('./src/database/db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10kb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', ticketRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', detail: `Route ${req.method} ${req.path} not found.` });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

initializeDatabase();
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ticket Triage API running on port ${PORT}`);
});

module.exports = app;
