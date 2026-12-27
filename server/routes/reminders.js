import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { runReminderCheck } from '../jobs/reminderCron.js';

const router = express.Router();
router.use(requireAuth);

// POST /api/reminders/trigger-test
router.post('/trigger-test', async (req, res) => {
  try {
    const summary = await runReminderCheck({ userId: req.user.id });
    return res.json({
      message: 'Reminder check completed.',
      data: summary,
    });
  } catch (err) {
    console.error('[Reminders Route] trigger-test error:', err);
    return res.status(500).json({
      error: err.message || 'Failed to execute reminder check.',
    });
  }
});

export default router;
