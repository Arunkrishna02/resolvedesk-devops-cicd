const statuses = ['Open', 'In Progress', 'Resolved'];
const priorities = ['Low', 'Medium', 'High', 'Critical'];
const categories = ['Hardware', 'Software', 'Network', 'Linux', 'Cloud', 'Security', 'Other'];
const choices = { status: statuses, priority: priorities, category: categories };
const lengths = { requester: 100, title: 160, description: 4000, assignee: 100 };
const defaults = { priority: 'Medium', status: 'Open', category: 'Other', assignee: '' };

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function validate(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length) {
    throw new ApiError(400, 'Send a nonempty JSON object.');
  }
  const clean = partial ? {} : { ...defaults };
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(choices, key) && !Object.hasOwn(lengths, key)) {
      throw new ApiError(400, 'Unknown ticket field.');
    }
    if (typeof value !== 'string') throw new ApiError(400, key + ' must be text.');
    const trimmed = value.trim();
    if (Object.hasOwn(choices, key) && !choices[key].includes(trimmed)) {
      throw new ApiError(400, 'Invalid ' + key + '. Choose ' + choices[key].join(', ') + '.');
    }
    if (Object.hasOwn(lengths, key) && (trimmed.length > lengths[key] || (!trimmed && key !== 'assignee'))) {
      throw new ApiError(400, 'Invalid ' + key + ' (maximum ' + lengths[key] + ' characters).');
    }
    clean[key] = trimmed;
  }
  if (!partial && ['requester', 'title', 'description'].some(key => !clean[key])) {
    throw new ApiError(400, 'Requester, title and description are required.');
  }
  return clean;
}

function createTicket(state, fields, now = new Date().toISOString()) {
  const id = 'RD-' + String(state.nextId++).padStart(5, '0');
  const ticket = { ...fields, id, createdAt: now, updatedAt: now, history: [{ at: now, message: 'Ticket created.' }] };
  state.tickets.push(ticket);
  return ticket;
}

function findTicket(state, id) {
  const ticket = state.tickets.find(item => item.id === id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');
  return ticket;
}

function updateTicket(ticket, values) {
  const now = new Date().toISOString();
  for (const [key, value] of Object.entries(values)) {
    if (ticket[key] === value) continue;
    const detail = ['status', 'assignee', 'priority', 'category'].includes(key)
      ? ': ' + (ticket[key] || 'Unassigned') + ' → ' + (value || 'Unassigned') : '';
    ticket.history.push({ at: now, message: 'Updated ' + key + detail + '.' });
    ticket[key] = value;
    ticket.updatedAt = now;
  }
  return ticket;
}

function listTickets(tickets, query) {
  const { q = '', status, priority, category, assignee, sort = 'updatedAt', order = 'desc' } = query;
  if (Object.values(query).some(value => typeof value !== 'string') ||
      !['updatedAt', 'createdAt', 'priority', 'title'].includes(sort) || !['desc', 'asc'].includes(order)) {
    throw new ApiError(400, 'Invalid list query or sort order.');
  }
  for (const [key, value] of Object.entries({status, priority, category})) {
    if (value && !choices[key].includes(value)) throw new ApiError(400, 'Invalid ' + key + ' filter.');
  }
  const filters = { status, priority, category, assignee };
  const search = q.trim().toLowerCase();
  const rows = tickets.filter(t =>
    Object.entries(filters).every(([k, v]) => v === undefined || t[k] === v) &&
    [t.id, t.title, t.requester, t.assignee, t.description].some(v => v.toLowerCase().includes(search)));
  return rows.sort((a,b) => {
    const cmp = sort === 'priority' ? priorities.indexOf(a.priority) - priorities.indexOf(b.priority)
      : a[sort].localeCompare(b[sort]);
    return (order === 'asc' ? cmp : -cmp) || a.id.localeCompare(b.id);
  });
}

function statistics(tickets) {
  const count = (key, labels) => Object.fromEntries(labels.map(v => [v, tickets.filter(t => t[key] === v).length]));
  const byStatus = count('status', statuses);
  const total = tickets.length;
  return { total, byStatus, byPriority: count('priority', priorities), byCategory: count('category', categories),
    resolutionRate: total ? Math.round(1000 * byStatus.Resolved / total) / 10 : 0 };
}
module.exports = { ApiError, validate, createTicket, findTicket, updateTicket, listTickets, statistics };
