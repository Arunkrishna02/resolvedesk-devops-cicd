const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const seed = require('./demo');

module.exports = function createStore(directory, seedDemo = false) {
  const file = path.join(directory, 'tickets.json');
  let queue = Promise.resolve();

  async function save(state) {
    const temp = path.join(directory, '.' + randomUUID() + '.tmp');
    try {
      // Flush a complete sibling file, then atomically replace the old snapshot.
      await fs.writeFile(temp, JSON.stringify(state, null, 2), { flag: 'wx', mode: 0o600, flush: true });
      await fs.rename(temp, file);
    } finally {
      await fs.rm(temp, { force: true });
    }
  }

  async function read() {
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    let raw;
    try {
      raw = await fs.readFile(file, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const state = { nextId: 1, tickets: [] };
      if (seedDemo) seed(state);
      await save(state);
      return state;
    }
    // Parse errors propagate; a damaged file must never be replaced by an empty one.
    const state = JSON.parse(raw);
    if (!Array.isArray(state.tickets) || !Number.isSafeInteger(state.nextId) || state.nextId < 1) {
      throw new Error('Invalid ticket store');
    }
    return state;
  }

  // Serialize read-modify-write within this Node process. A failed request must
  // not poison the queue for later requests.
  function run(action, write = false) {
    const result = queue.then(async () => {
      const state = await read();
      const value = action(state);
      if (write) await save(state);
      return value;
    });
    queue = result.catch(() => {});
    return result;
  }
  return { read: action => run(action), change: action => run(action, true) };
};
