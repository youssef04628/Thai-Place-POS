// localDB.js - Replaces Base44 SDK with localStorage
const generateId = () => Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

function createCollection(name) {
  const getAll = () => {
    try {
      return JSON.parse(localStorage.getItem(name) || '[]');
    } catch { return []; }
  };

  const save = (data) => localStorage.setItem(name, JSON.stringify(data));

  const applyFilters = (items, filters) => {
    if (!filters) return items;
    // If filters is a function, use it directly
    if (typeof filters === 'function') return items.filter(filters);
    // If filters is an object, match all key/value pairs
    return items.filter(item =>
      Object.entries(filters).every(([key, value]) =>
        value === undefined || value === null || item[key] === value
      )
    );
  };

  return {
    list: (filters) => {
      const items = applyFilters(getAll(), filters);
      return Promise.resolve(items);
    },

    filter: (filters) => {
      const items = applyFilters(getAll(), filters);
      return Promise.resolve(items);
    },

    get: (id) => {
      const item = getAll().find(i => i.id === id);
      return Promise.resolve(item || null);
    },

    create: (data) => {
      const items = getAll();
      const newItem = {
        ...data,
        id: generateId(),
        created_date: new Date().toISOString(),
        updated_date: new Date().toISOString(),
      };
      items.push(newItem);
      save(items);
      return Promise.resolve(newItem);
    },

    update: (id, data) => {
      const items = getAll();
      const index = items.findIndex(i => i.id === id);
      if (index === -1) return Promise.reject(new Error('Not found'));
      items[index] = { ...items[index], ...data, updated_date: new Date().toISOString() };
      save(items);
      return Promise.resolve(items[index]);
    },

    delete: (id) => {
      const items = getAll();
      save(items.filter(i => i.id !== id));
      return Promise.resolve({ success: true });
    },
  };
}

export const Order = createCollection('thaiplace_orders');
export const Staff = createCollection('thaiplace_staff');
