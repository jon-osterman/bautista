const express = require('express');
const dealsRouter = require('./routes/deals');
const webhookRouter = require('./routes/webhook');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/deals', dealsRouter);
app.use('/webhook', webhookRouter);

app.use((err, req, res, next) => {
  console.error('[app] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
