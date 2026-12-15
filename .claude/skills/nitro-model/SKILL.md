---
name: nitro-model
description: For projects using nitro-web only. Adding or changing a monastery model, schema field, validation rule, or enum in a nitro-web app.
---

  - Models live in `server/models/` and are auto-loaded, the filename becomes `db.<name>`. These files start with `// @ts-nocheck`.
  - Changing the model schema fields may need a migration, see nitro-migration skill.

# Model shape

  - If several models share a field group, that's a good candidate for a shared fragment, export a function returning the fragment.
  - Default export with `fields`, optional `rules`, and lifecycle hooks.
  - Keep validation first in the fields, or if not, then in the beforeValidate hook, or then in the controller at worst.
  - A field missing from `fields` is stripped on validation.
  - End field names with a suffix that says the unit:
    - `*Amount`: money in cents, e.g. `totalAmount`
    - `*By`: a user ref, e.g. `preparedBy`
    - `*Percent`: a percentage, e.g. `marginPercent`
    - `*Date`: a timestamp, e.g. `expiryDate` (`*At` for system times, e.g. `createdAt`)
    - `*Days` / `*Ms`: a duration, e.g. `leadTimeDays`
    - `*Cache`: a snapshot of another document, e.g. `companyCache`
  - Below is just a basic overview, see https://boycce.github.io/monastery/definition/ for the full documentation if needed.

  ```js
  import { statusOptions } from '../constants.js'

  export default {
    fields: {
      company: { model: 'company', required: true },      // reference to another model
      number: { type: 'string', required: true, index: 'text' },
      status: { type: 'string', enum: statusOptions.map(o => o.value), default: 'draft' },
      total: { type: 'number', default: 0 },
      lines: [{                                            // array of subdocuments
        description: { type: 'string', required: true },
        amount: { type: 'number', required: true },
      }],
    },  

    rules: { ... },
  }
  ```

# Lifecycle hooks

  Data can arrive as an array on bulk inserts, so normalise before looping.

  ```js
  beforeValidate: [
    async function (data) {
      const rows = Array.isArray(data) ? data : [data]
      for (const row of rows) { ... }
    },
  ],
  ```

# Custom rules

  `this` is the document root, and `path` is the full dotted path, which is how you reach siblings in an
  array of subdocuments.

  Attach by naming the rule on the field: `code: { type: 'string', uniqueLineCode: true }`. Add
  `validateUndefined: true` if it should also run when the value is missing.

  ```js
  rules: {
    uniqueLineCode: {
      message: 'This code is already used on another line.',
      fn: function (value, _ruleArg, path) {          // path is e.g. lines.1.code
        const index = Number(path.split('.')[1])
        return !(this.lines || []).some((l, i) => i !== index && l.code === value)
      },
    },
  }
  ```

# Incrementing numbers

  For numbers a user sees and can edit, like quote numbers or customs references, e.g. `Q-000123`.

  - Store `{ full, count }`, not a plain string: `full` is what's shown, `count` is the trailing number to sort by.
  - Put the unique index on `full` with the company, and its message under the dotted path.
  - Parse it in `beforeValidate` with `parseNumber()`, so a typed `q-0123` saves as `Q-0123` with count 123.
  - Get the next one with `getNextNumber()` (crosby and tracform keep it in `components/quotes/helpers/quotes.helpers.js`):
    - the prefix comes from the last one made, so a user's own prefix carries on
    - the count is one more than the highest for that prefix, never a count of documents, so deletes never clash
    - `defaultPrefix` is only a starting suggestion for the first one
  - Serve it from a `get /api/<things>/next-number` route and fill it in on new pages only when the field is empty.

  ```js
  reference: {
    full: { type: 'string', required: true, index: { type: 'unique', key: { company: 1, 'reference.full': 1 } } },
    count: { type: 'number', required: true },
  },
  // messages: { 'reference.full': { index_unique: 'This reference is already used.' } }
  // beforeValidate: if ('reference' in row) row.reference = parseNumber((row.reference?.full || '').trim())
  // next: await getNextNumber(db, companyId, undefined, { model: 'declaration', field: 'reference', defaultPrefix: 'TF' })
  ```

  Changing an existing string field to `{ full, count }` needs a migration, and the old unique index dropped.
