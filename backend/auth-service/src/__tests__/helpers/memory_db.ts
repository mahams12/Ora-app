/**
 * Multi-collection in-memory Firestore stand-in for unit/integration tests.
 *
 * Transactions are globally serialized (mutex). Concurrent Promise.all callers
 * still exercise domain gates: the loser observes committed state and receives
 * ALREADY_ASSIGNED / STATE_CONFLICT. This proves assignment exclusivity of the
 * service logic; it is not a substitute for a live Firestore emulator race.
 *
 * Query support includes equality/`in` filters, orderBy, startAfter, and limit
 * for Phase 2I ride list keyset pagination (not a full Firestore emulator).
 */
export function memoryDb() {
  /** key = `${collection}/${id}` */
  const store = new Map<string, Record<string, unknown>>();
  let txnChain: Promise<unknown> = Promise.resolve();
  let autoIdCounter = 0;

  type CollectionRef = {
    doc: (id?: string) => DocRef;
    add: (value: Record<string, unknown>) => Promise<DocRef>;
    where: (field: string, op: string, value: unknown) => Query;
    orderBy: (field: string, direction?: 'asc' | 'desc') => Query;
    limit: (n: number) => Query;
    count: () => {
      get: () => Promise<{ data: () => { count: number } }>;
    };
  };

  type DocRef = {
    id: string;
    path: string;
    collectionName: string;
    get: () => Promise<{
      exists: boolean;
      id: string;
      data: () => Record<string, unknown> | undefined;
      ref: DocRef;
    }>;
    set: (
      value: Record<string, unknown>,
      options?: { merge?: boolean },
    ) => Promise<void>;
    update: (value: Record<string, unknown>) => Promise<void>;
    delete: () => Promise<void>;
    collection: (name: string) => CollectionRef;
  };

  /**
   * Models FieldValue.delete(). The Admin SDK exposes the marker via the
   * `methodName` getter (DeleteTransform); older fakes used `_methodName`.
   */
  function isDeleteSentinel(v: unknown): boolean {
    if (typeof v !== 'object' || v === null) return false;
    const rec = v as { methodName?: string; _methodName?: string };
    return (
      rec.methodName === 'FieldValue.delete' ||
      rec._methodName === 'FieldValue.delete'
    );
  }

  function applyDeletes(data: Record<string, unknown>) {
    for (const [k, v] of Object.entries(data)) {
      if (isDeleteSentinel(v)) delete data[k];
    }
    return data;
  }

  function incrementOperand(v: unknown): number | null {
    if (typeof v !== 'object' || v === null) return null;
    const rec = v as {
      methodName?: string;
      _methodName?: string;
      operand?: unknown;
      _operand?: unknown;
      elements?: unknown[];
      _elements?: unknown[];
    };
    if (
      rec.methodName !== 'FieldValue.increment' &&
      rec._methodName !== 'FieldValue.increment'
    ) {
      return null;
    }
    const op =
      rec.operand ?? rec._operand ?? rec.elements?.[0] ?? rec._elements?.[0];
    return typeof op === 'number' ? op : 0;
  }

  /**
   * Resolves delete + increment sentinels against the pre-merge base so
   * transactions/batches apply FieldValue semantics like the real SDK.
   */
  function applySentinels(
    base: Record<string, unknown>,
    merged: Record<string, unknown>,
  ) {
    for (const [k, v] of Object.entries(merged)) {
      if (isDeleteSentinel(v)) {
        delete merged[k];
        continue;
      }
      const inc = incrementOperand(v);
      if (inc != null) {
        const cur = base[k];
        merged[k] = (typeof cur === 'number' ? cur : 0) + inc;
      }
    }
    return merged;
  }

  /**
   * Resolves Firestore dot-path update keys (`a.b.c`) into a nested merge —
   * matches server SDK semantics so tests see the same doc shape production
   * writes produce.
   */
  function mergeWithDotPaths(
    base: Record<string, unknown>,
    patch: Record<string, unknown>,
  ): Record<string, unknown> {
    const out: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(patch)) {
      if (!key.includes('.')) {
        out[key] = value;
        continue;
      }
      const parts = key.split('.');
      let cursor = out;
      for (let i = 0; i < parts.length - 1; i += 1) {
        const next = cursor[parts[i]];
        if (next == null || typeof next !== 'object' || Array.isArray(next)) {
          cursor[parts[i]] = {};
        } else {
          cursor[parts[i]] = { ...(next as Record<string, unknown>) };
        }
        cursor = cursor[parts[i]] as Record<string, unknown>;
      }
      cursor[parts[parts.length - 1]] = value;
    }
    return out;
  }

  function makeDoc(collection: string, id: string): DocRef {
    const path = `${collection}/${id}`;
    const ref: DocRef = {
      id,
      path,
      collectionName: collection,
      async get() {
        const data = store.get(path);
        return {
          exists: data != null,
          id,
          data: () => data,
          ref,
        };
      },
      async set(
        value: Record<string, unknown>,
        options?: { merge?: boolean },
      ) {
        const base = options?.merge ? (store.get(path) ?? {}) : {};
        store.set(path, applySentinels(base, { ...base, ...value }));
      },
      async update(value: Record<string, unknown>) {
        const existing = store.get(path);
        if (!existing) throw new Error('NOT_FOUND');
        store.set(
          path,
          applySentinels(existing, mergeWithDotPaths(existing, value)),
        );
      },
      async delete() {
        store.delete(path);
      },
      collection(name: string) {
        const subPath = `${path}/${name}`;
        return {
          doc: (id?: string) =>
            makeDoc(subPath, id ?? `auto_${++autoIdCounter}`),
          add: async (value: Record<string, unknown>) => {
            const ref = makeDoc(subPath, `auto_${++autoIdCounter}`);
            await ref.set(value);
            return ref;
          },
          where: (field: string, op: string, value: unknown) =>
            makeQuery(subPath).where(field, op, value),
          orderBy: (field: string, direction?: 'asc' | 'desc') =>
            makeQuery(subPath).orderBy(field, direction),
          limit: (n: number) => makeQuery(subPath).limit(n),
          count: () => ({
            async get() {
              return {
                data: () => ({ count: evalRows(makeQuery(subPath)).length }),
              };
            },
          }),
        };
      },
    };
    return ref;
  }

  type OrderBy = { field: string; direction: 'asc' | 'desc' };

  type Query = {
    _collection: string;
    _filters: Array<{ field: string; op: string; value: unknown }>;
    _orderBy: OrderBy[];
    _startAfter: unknown[] | null;
    _limit: number | null;
    where: (field: string, op: string, value: unknown) => Query;
    orderBy: (field: string, direction?: 'asc' | 'desc') => Query;
    startAfter: (...values: unknown[]) => Query;
    limit: (n: number) => Query;
    count: () => {
      get: () => Promise<{ data: () => { count: number } }>;
    };
    get: () => Promise<{
      docs: Array<{
        id: string;
        exists: boolean;
        data: () => Record<string, unknown>;
        ref: DocRef;
      }>;
      empty: boolean;
    }>;
  };

  function matchesFilters(
    data: Record<string, unknown>,
    filters: Query['_filters'],
  ): boolean {
    for (const f of filters) {
      if (f.op === '==') {
        if (data[f.field] !== f.value) return false;
      } else if (f.op === 'in') {
        if (!Array.isArray(f.value) || !f.value.includes(data[f.field])) {
          return false;
        }
      } else if (f.op === '<=') {
        if (compareValues(data[f.field], f.value) > 0) return false;
      } else if (f.op === '>=') {
        if (compareValues(data[f.field], f.value) < 0) return false;
      } else if (f.op === '<') {
        if (compareValues(data[f.field], f.value) >= 0) return false;
      } else if (f.op === '>') {
        if (compareValues(data[f.field], f.value) <= 0) return false;
      } else if (f.op === 'array-contains') {
        const arr = data[f.field];
        if (!Array.isArray(arr) || !arr.includes(f.value)) return false;
      } else {
        return false;
      }
    }
    return true;
  }

  function compareValues(a: unknown, b: unknown): number {
    if (a === b) return 0;
    if (a == null) return -1;
    if (b == null) return 1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    const as = String(a);
    const bs = String(b);
    if (as < bs) return -1;
    if (as > bs) return 1;
    return 0;
  }

  function sortRows(
    rows: Array<{ id: string; data: Record<string, unknown> }>,
    orderBy: OrderBy[],
  ): void {
    if (orderBy.length === 0) return;
    rows.sort((ra, rb) => {
      for (const ob of orderBy) {
        let cmp = compareValues(ra.data[ob.field], rb.data[ob.field]);
        if (ob.direction === 'desc') cmp = -cmp;
        if (cmp !== 0) return cmp;
      }
      return 0;
    });
  }

  /** Positive if row is strictly after cursor in ordered result sequence. */
  function compareToCursor(
    row: { data: Record<string, unknown> },
    cursorValues: unknown[],
    orderBy: OrderBy[],
  ): number {
    for (let i = 0; i < orderBy.length; i++) {
      const ob = orderBy[i]!;
      let cmp = compareValues(row.data[ob.field], cursorValues[i]);
      if (ob.direction === 'desc') cmp = -cmp;
      if (cmp !== 0) return cmp;
    }
    return 0;
  }

  function cloneQuery(base: Query): Query {
    const next = makeQuery(base._collection);
    next._filters = [...base._filters];
    next._orderBy = [...base._orderBy];
    next._startAfter = base._startAfter ? [...base._startAfter] : null;
    next._limit = base._limit;
    return next;
  }

  function makeQuery(collection: string): Query {
    const q: Query = {
      _collection: collection,
      _filters: [],
      _orderBy: [],
      _startAfter: null,
      _limit: null,
      where(field, op, value) {
        const next = cloneQuery(q);
        next._filters.push({ field, op, value });
        return next;
      },
      orderBy(field, direction = 'asc') {
        const next = cloneQuery(q);
        next._orderBy.push({
          field,
          direction: direction === 'desc' ? 'desc' : 'asc',
        });
        return next;
      },
      startAfter(...values) {
        const next = cloneQuery(q);
        next._startAfter = values;
        return next;
      },
      limit(n) {
        const next = cloneQuery(q);
        next._limit = n;
        return next;
      },
      count() {
        return {
          async get() {
            return { data: () => ({ count: evalRows(q).length }) };
          },
        };
      },
      async get() {
        const rows = evalRows(q);
        return {
          docs: rows.map((row) => ({
            id: row.id,
            exists: true,
            data: () => row.data,
            ref: makeDoc(collection, row.id),
          })),
          empty: rows.length === 0,
          size: rows.length,
        };
      },
    };
    return q;
  }

  /**
   * Collection-scope row evaluation: only direct children (no subcollection
   * descendants) — matches Firestore collection query semantics.
   */
  function evalRows(q: Query) {
    const prefix = `${q._collection}/`;
    let rows: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const [path, data] of store.entries()) {
      if (!path.startsWith(prefix)) continue;
      const id = path.slice(prefix.length);
      if (id.includes('/')) continue;
      if (matchesFilters(data, q._filters)) rows.push({ id, data });
    }
    sortRows(rows, q._orderBy);
    if (q._startAfter != null && q._orderBy.length > 0) {
      rows = rows.filter(
        (row) => compareToCursor(row, q._startAfter!, q._orderBy) > 0,
      );
    }
    if (q._limit != null) rows = rows.slice(0, q._limit);
    return rows;
  }

  return {
    store,
    async getAll(...refs: DocRef[]) {
      return Promise.all(refs.map((ref) => ref.get()));
    },
    seed(collection: string, id: string, value: Record<string, unknown>) {
      store.set(`${collection}/${id}`, { ...value });
    },
    getDoc(collection: string, id: string) {
      return store.get(`${collection}/${id}`);
    },
    collection(name: string) {
      return {
        doc: (id?: string) => makeDoc(name, id ?? `auto_${++autoIdCounter}`),
        add: async (value: Record<string, unknown>) => {
          const ref = makeDoc(name, `auto_${++autoIdCounter}`);
          await ref.set(value);
          return ref;
        },
        where: (field: string, op: string, value: unknown) =>
          makeQuery(name).where(field, op, value),
        orderBy: (field: string, direction?: 'asc' | 'desc') =>
          makeQuery(name).orderBy(field, direction),
        limit: (n: number) => makeQuery(name).limit(n),
        count: () => ({
          async get() {
            return {
              data: () => ({ count: evalRows(makeQuery(name)).length }),
            };
          },
        }),
      };
    },
    batch() {
      const ops: Array<{
        type: 'set' | 'update' | 'delete';
        ref: DocRef;
        value?: Record<string, unknown>;
        options?: { merge?: boolean };
      }> = [];
      return {
        set(
          ref: DocRef,
          value: Record<string, unknown>,
          options?: { merge?: boolean },
        ) {
          ops.push({ type: 'set', ref, value, options });
        },
        update(ref: DocRef, value: Record<string, unknown>) {
          ops.push({ type: 'update', ref, value });
        },
        delete(ref: DocRef) {
          ops.push({ type: 'delete', ref });
        },
        async commit() {
          for (const op of ops) {
            if (op.type === 'set') await op.ref.set(op.value!, op.options);
            else if (op.type === 'update') await op.ref.update(op.value!);
            else await op.ref.delete();
          }
        },
      };
    },
    async runTransaction<T>(
      fn: (tx: {
        get: (
          refOrQuery: DocRef | Query,
        ) => Promise<
          | {
              exists: boolean;
              id?: string;
              data: () => Record<string, unknown> | undefined;
              ref?: DocRef;
            }
          | {
              docs: Array<{
                id: string;
                data: () => Record<string, unknown>;
                ref: DocRef;
              }>;
            }
        >;
        set: (ref: DocRef, value: Record<string, unknown>) => void;
        update: (ref: DocRef, value: Record<string, unknown>) => void;
        delete: (ref: DocRef) => void;
      }) => Promise<T>,
    ): Promise<T> {
      const run = async (): Promise<T> => {
        const pending = new Map<string, Record<string, unknown> | null>();
        const tx = {
          async get(refOrQuery: DocRef | Query) {
            if ('_filters' in refOrQuery) {
              const q = refOrQuery as Query;
              const prefix = `${q._collection}/`;
              const docs: Array<{
                id: string;
                data: () => Record<string, unknown>;
                ref: DocRef;
              }> = [];
              const seen = new Set<string>();
              const consider = (
                id: string,
                data: Record<string, unknown> | null | undefined,
              ) => {
                if (!data || seen.has(id)) return;
                if (!matchesFilters(data, q._filters)) return;
                seen.add(id);
                docs.push({
                  id,
                  data: () => data,
                  ref: makeDoc(q._collection, id),
                });
              };
              for (const [path, data] of store.entries()) {
                if (!path.startsWith(prefix)) continue;
                const id = path.slice(prefix.length);
                if (id.includes('/')) continue;
                if (pending.has(path)) {
                  consider(id, pending.get(path) ?? undefined);
                } else {
                  consider(id, data);
                }
              }
              for (const [path, data] of pending.entries()) {
                if (!path.startsWith(prefix) || data == null) continue;
                const id = path.slice(prefix.length);
                if (id.includes('/')) continue;
                consider(id, data);
              }
              let rows = docs.map((d) => ({
                id: d.id,
                data: d.data(),
                ref: d.ref,
              }));
              sortRows(rows, q._orderBy);
              if (q._startAfter != null && q._orderBy.length > 0) {
                rows = rows.filter(
                  (row) =>
                    compareToCursor(row, q._startAfter!, q._orderBy) > 0,
                );
              }
              const limited =
                q._limit != null ? rows.slice(0, q._limit) : rows;
              return {
                docs: limited.map((row) => ({
                  id: row.id,
                  data: () => row.data,
                  ref: row.ref,
                })),
                empty: limited.length === 0,
                size: limited.length,
              };
            }
            const ref = refOrQuery as DocRef;
            if (pending.has(ref.path)) {
              const data = pending.get(ref.path);
              return {
                exists: data != null,
                id: ref.id,
                data: () => data ?? undefined,
                ref,
              };
            }
            return ref.get();
          },
          set(
            ref: DocRef,
            value: Record<string, unknown>,
            options?: { merge?: boolean },
          ) {
            const base = options?.merge
              ? (pending.get(ref.path) ?? store.get(ref.path) ?? {})
              : {};
            pending.set(ref.path, applySentinels(base, { ...base, ...value }));
          },
          update(ref: DocRef, value: Record<string, unknown>) {
            const base = pending.has(ref.path)
              ? pending.get(ref.path)
              : store.get(ref.path);
            if (!base) throw new Error('NOT_FOUND');
            pending.set(
              ref.path,
              applySentinels(base, mergeWithDotPaths(base, value)),
            );
          },
          delete(ref: DocRef) {
            pending.set(ref.path, null);
          },
        };
        const result = await fn(tx as never);
        for (const [path, value] of pending.entries()) {
          if (value == null) store.delete(path);
          else store.set(path, value);
        }
        return result;
      };

      const next = txnChain.then(run, run);
      txnChain = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    },
  };
}

export function throwingDb(message = 'FIRESTORE_UNAVAILABLE') {
  return {
    store: new Map<string, Record<string, unknown>>(),
    collection() {
      return {
        doc() {
          return {
            async get() {
              throw new Error(message);
            },
          };
        },
        where() {
          return {
            where() {
              return this;
            },
            orderBy() {
              return this;
            },
            startAfter() {
              return this;
            },
            limit() {
              return this;
            },
            async get() {
              throw new Error(message);
            },
          };
        },
      };
    },
    async runTransaction() {
      throw new Error(message);
    },
  };
}
