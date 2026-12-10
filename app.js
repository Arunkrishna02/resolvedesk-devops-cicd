const express = require('express');
const path = require('node:path');
const createStore = require('./services/store');
const { ApiError } = require('./services/tickets');
const api = require('./routes/api');

module.exports = function createApp({ dataDir = process.env.DATA_DIR || path.join(__dirname, 'data'),
  seedDemo = process.env.SEED_DEMO === 'true' } = {}) {
  const app = express();
  const store = createStore(path.resolve(dataDir), seedDemo);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    next();
  });
  app.get('/health', async (req, res) => {
    try { await store.read(() => true); }
    catch { return res.status(503).json({ status: 'unavailable' }); }
    res.json({ status: 'ok' });
  });
  app.use('/api', (req,res,next) => { res.set('Cache-Control','no-store'); next(); },
    express.json({ limit: '40kb' }), api(store));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use((req, res, next) => next(new ApiError(404, 'Resource not found.')));
  // Express 5 forwards rejected async handlers to this four-argument middleware.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Invalid request.' });
    console.error('ResolveDesk request failed:', err.code || err.name);
    res.status(500).json({ error: 'Unable to read or save tickets.' });
  });
  return app;
};
