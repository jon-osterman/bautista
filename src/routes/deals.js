const express = require('express');
const dealModel = require('../models/deal');
const messageModel = require('../models/message');
const stageService = require('../services/stageService');

const router = express.Router();

// GET /deals — list all deals
router.get('/', async (req, res) => {
  try {
    const deals = await dealModel.listAll();
    res.json(deals);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /deals — create a deal
router.post('/', async (req, res) => {
  const { customer_name, customer_phone, account_manager_phone, sales_rep_phone, missing_documents, channel, current_stage } = req.body;

  if (!customer_name || !customer_phone || !account_manager_phone) {
    return res.status(400).json({ error: 'customer_name, customer_phone, and account_manager_phone are required' });
  }

  try {
    const deal = await dealModel.create({
      customer_name, customer_phone, account_manager_phone,
      sales_rep_phone, missing_documents, channel, current_stage,
    });
    res.status(201).json(deal);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /deals/:id — get deal details
router.get('/:id', async (req, res) => {
  try {
    const deal = await dealModel.findById(req.params.id);
    if (!deal) return res.status(404).json({ error: 'Deal not found' });
    res.json(deal);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /deals/:id — update deal fields (not stage)
router.patch('/:id', async (req, res) => {
  try {
    const deal = await dealModel.update(req.params.id, req.body);
    if (!deal) return res.status(404).json({ error: 'Deal not found' });
    res.json(deal);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /deals/:id/stage — transition to a new stage
router.put('/:id/stage', async (req, res) => {
  const { stage, changed_by } = req.body;
  if (!stage) return res.status(400).json({ error: 'stage is required' });

  if (!dealModel.STAGES.includes(stage)) {
    return res.status(400).json({ error: `Invalid stage. Valid stages: ${dealModel.STAGES.join(', ')}` });
  }

  try {
    const updated = await stageService.transitionStage(req.params.id, stage, changed_by || 'api');
    res.json(updated);
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// PUT /deals/:id/override — set human override flag
router.put('/:id/override', async (req, res) => {
  const { override } = req.body;
  if (typeof override !== 'boolean') {
    return res.status(400).json({ error: 'override must be a boolean' });
  }

  try {
    const updated = await dealModel.setHumanOverride(req.params.id, override);
    if (!updated) return res.status(404).json({ error: 'Deal not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /deals/:id/messages — get message log for a deal
router.get('/:id/messages', async (req, res) => {
  try {
    const deal = await dealModel.findById(req.params.id);
    if (!deal) return res.status(404).json({ error: 'Deal not found' });

    const messages = await messageModel.findByDeal(req.params.id, req.query.limit || 50);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
