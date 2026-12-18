// localDB.js - Replaces Base44 SDK with localStorage
const generateId = () => Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

/** @param {string} name */
function createCollection(name) {
  const getAll = () => {
    try {
      return JSON.parse(localStorage.getItem(name) || '[]');
    } catch { return []; }
  };

  /** @param {Array<Record<string, any>>} data */
  const save = (data) => localStorage.setItem(name, JSON.stringify(data));

  /**
   * @param {Array<Record<string, any>>} items
   * @param {Record<string, any> | ((item: Record<string, any>) => boolean) | undefined} filters
   */
  const applyFilters = (items, filters) => {
    if (!filters) return items;
    // If filters is a function, use it directly
    if (typeof filters === 'function') {
      // Cast to proper predicate type for TypeScript/JSdoc compatibility
      return items.filter(/** @type {(item: Record<string, any>) => boolean} */ (filters));
    }
    // If filters is an object, match all key/value pairs
    return items.filter(
      /** @param {Record<string, any>} item */
      item =>
        Object.entries(filters).every(([key, value]) =>
          value === undefined || value === null || item[key] === value
        )
    );
  };

  return {
    /**
     * @param {Record<string, any> | ((item: Record<string, any>) => boolean) | undefined} filters
     */
    list: (filters) => {
      const items = applyFilters(getAll(), filters);
      return Promise.resolve(items);
    },

    /**
     * @param {Record<string, any> | ((item: Record<string, any>) => boolean) | undefined} filters
     */
    filter: (filters) => {
      const items = applyFilters(getAll(), filters);
      return Promise.resolve(items);
    },

    /** @param {string} id */
    get: (id) => {
      const item = getAll().find(
        /** @param {Record<string, any>} i */
        (i) => i.id === id
      );
      return Promise.resolve(item || null);
    },

    /**
     * @param {Record<string, any>} data
     */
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

    /**
     * @param {string} id
     * @param {Record<string, any>} data
     */
    update: (id, data) => {
      const items = getAll();
      const index = items.findIndex(
        /** @param {Record<string, any>} i */
        (i) => i.id === id
      );
      if (index === -1) return Promise.reject(new Error('Not found'));
      items[index] = { ...items[index], ...data, updated_date: new Date().toISOString() };
      save(items);
      return Promise.resolve(items[index]);
    },

    /** @param {string} id */
    delete: (id) => {
      const items = getAll();
      save(items.filter(
        /** @param {Record<string, any>} i */
        (i) => i.id !== id
      ));
      return Promise.resolve({ success: true });
    },
  };
}

export const Order = createCollection('thaiplace_orders');
export const Staff = createCollection('thaiplace_staff');
