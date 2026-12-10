const { validate, createTicket } = require('./tickets');

// Fictional examples. Dates are relative to the day the store is first created.
module.exports = function seed(state) {
  const rows = [
    ['VPN disconnects after laptop sleep','Network','High','In Progress','Nina Shah','Sam Reed'],
    ['Provision build runner for staging','Cloud','Medium','Open','Leo Chen','Alex Park'],
    ['External display flickers over USB-C','Hardware','Medium','Open','Iris Bell',''],
    ['Rotate expiring service certificate','Security','Critical','In Progress','Mira Fox','Alex Park'],
    ['Restore write access to team share','Linux','High','Resolved','Kai Moss','Sam Reed'],
    ['Install design review software','Software','Low','Resolved','Ava Cole','Jo Lin'],
    ['Conference room audio drops out','Hardware','Medium','In Progress','Owen Hart','Jo Lin'],
    ['Update onboarding checklist','Other','Low','Resolved','Bea West',''],
    ['Recover archived project folder','Cloud','High','Open','Ravi Lake','Alex Park'],
    ['Replace worn keyboard','Hardware','Low','Resolved','Una Hall','Jo Lin']
  ];
  rows.forEach(([title, category, priority, status, requester, assignee], index) => {
    const at = new Date(Date.now() - (index * 19 + 1) * 3600000).toISOString();
    createTicket(state, validate({ title, category, priority, status, requester, assignee,
      description: 'Please investigate this request and coordinate the next steps with ' + requester + '.' }), at);
  });
};
