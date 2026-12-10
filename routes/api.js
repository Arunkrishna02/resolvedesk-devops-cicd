const express = require('express');
const { validate, createTicket, findTicket, updateTicket, listTickets, statistics, ApiError } = require('../services/tickets');

module.exports = function api(store) {
  const router = express.Router();
  const body = (req, partial) => {
    if (!req.is('application/json')) throw new ApiError(415, 'Use Content-Type application/json.');
    return validate(req.body, partial);
  };

  router.get('/tickets', async (req, res) => res.json(await store.read(s => listTickets(s.tickets, req.query))));
  router.get('/tickets/:id', async (req, res) => res.json(await store.read(s => findTicket(s, req.params.id))));
  router.post('/tickets', async (req, res) => {
    const fields = body(req, false);
    const ticket = await store.change(s => createTicket(s, fields));
    res.location('/api/tickets/' + ticket.id).status(201).json(ticket);
  });
  router.patch('/tickets/:id', async (req, res) => {
    const fields = body(req, true);
    res.json(await store.change(s => updateTicket(findTicket(s, req.params.id), fields)));
  });
  router.delete('/tickets/:id', async (req, res) => {
    await store.change(s => {
      const ticket = findTicket(s, req.params.id);
      s.tickets.splice(s.tickets.indexOf(ticket), 1);
    });
    res.status(204).end();
  });
  router.get('/stats', async (req, res) => res.json(await store.read(s => statistics(s.tickets))));
  return router;
};
