import express from 'express';
import cors from 'cors';
import db from './database.js';
import goalsRouter from './routes/goals.js';
import taskTemplatesRouter from './routes/taskTemplates.js';
import taskInstancesRouter from './routes/taskInstances.js';
import analyticsRouter from './routes/analytics.js';
import hourlyLogsRouter from './routes/hourlyLogs.js';
import cachedTasksRouter from './routes/cachedTasks.js';
import dailyMetricsRouter from './routes/dailyMetrics.js';
import prayerTimesRouter from './routes/prayerTimes.js';

const app = express();
const PORT = 8000;

app.use(cors({ origin: (origin, cb) => cb(null, true) }));
app.use(express.json());

app.use('/api/goals', goalsRouter);
app.use('/api/task-templates', taskTemplatesRouter);
app.use('/api/task-instances', taskInstancesRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/hourly-logs', hourlyLogsRouter);
app.use('/api/cached-tasks', cachedTasksRouter);
app.use('/api/daily-metrics', dailyMetricsRouter);
app.use('/api/prayer-times', prayerTimesRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`GoalGrid backend running on http://localhost:${PORT}`);
});
