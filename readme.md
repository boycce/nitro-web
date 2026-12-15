# Nitro

[![NPM](https://img.shields.io/npm/v/nitro-web.svg)](https://www.npmjs.com/package/nitro-web)

Nitro is a battle-tested, modular base project to turbocharge your projects, styled using Tailwind and Lucide icons 🚀

```bash
npm i nitro-web -D @nitro-web/webpack
```

### Install

1. Copy `./packages/example` into your project
2. Copy `.env.example` to `.env` and fill it in
3. Run `npm i`

Env vars load from `.env`, then `.env.local` is merged over the top (handy for local-only overrides). Both are gitignored.

### Usage

On the client, you can import components and page-components. See ./packages/example for further info.

```javascript
import { SigninPage, Field } from 'nitro-web'
```

On the server, you can import the express router, default models, and controllers. See ./packages/example.

```javascript
import { setupRouter } from 'nitro-web/server'
const server = await setupRouter(config)
server.listen(3001, '0.0.0.0')
```

On the client & server, you can import common utils.

```javascript
import { deepCopy } from 'nitro-web/util'
```

### Run

```bash
# Running in development (watching for changes)
npm run dev:server # run and watch the nodemon server
npm run dev:client # run and watch the webpack dev server
npm run dev # or run and watch both the server and client

# Building for production
npm run build
npm run start
```

In development, set `placeholderEmail` in `.env` to let the Claude browser auto-login as that user (skips the signin flow while testing).

### Transaction Mailgun Emails

The `sendEmail` utility compiles and sends Nunjuck templates with Mailgun.

1. Templates are placed in `/server/email/`, three are available by default: welcome, reset-instructions, invite-instructions
2. You can test the email templates at [http://localhost:3000/email/welcome](http://localhost:3000/email/welcome)
3. Update the `emailFrom`, `emailReplyTo`, `emailTestMode`, `mailgunKey`, `mailgunDomain` in the your .env once you are ready to send (or set `mailtrapKey` instead to send with Mailtrap, Mailgun is used when both are set)
4. Keep real inboxes out of development and staging: set `emailRedirectTo` and every email, including the password reset and invite emails nitro sends itself, goes to that address instead, with the intended recipients in the subject. Leave it unset in production.

```js
import config from './server/config.js'
import { sendEmail } from 'nitro-web/server'

const res = await sendEmail({
  config: config,
  data: { name: 'Test' },
  template: 'welcome',
  to: 'test@test.com',
})
console.log(res) // if config.emailTestMode=true, the template will be returned 
```

### Developing Nitro in a Custom Project

1. Git clone Nitro
1. Move your project into `./packages/MYPROJECT`
2. Delete the `./MYPROJECT/package-lock.json` file (if it exists), and add `package-lock=false` to `./MYPROJECT/.npmrc`. Workspaces only generate a single `package-lock.json` at the root, if this file exists locally, npm may install outdated dependencies for your team or in production.
3. Ensure the same versions of `nitro-web` and `nitro-web/webpack` are used, this is required for workspace linking to function correctly.

### Versions

- Express `^4.17`
- Monastery `^5.0` (file plugin: image/file fields are `type: 'file'`)
- Node `26` (`>=20.19 <=26.x` supported)
- React `^18.3`
- Tailwind `^3.4`
- Webpack `^5.92`

### Common packages

- `pdf-to-img`: also add `"canvas"` to your project's dependencies, at the exact version `pdf-to-img` asks for (e.g. `3.1.0`). `pdfjs-dist`, which it uses, only looks for `canvas` at the root of node_modules, so without it PDF images warn "Cannot polyfill DOMMatrix" and may render wrong.
- `pdfmake`
- `react-chartjs-2`
- `jest: ^29.7.0`
- `migrate-mongo: ^10.0.0`
- `eslint-plugin-jest: ^28.9.0`

### Skills
 
Run the following command to add nitro based development skills:

```bash
npx skills add boycce/nitro-web -a claude-code
```

As followed by [https://github.com/shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice/blob/main/reports/claude-skills-for-larger-mono-repos.md)

<!-- changelog -->
### Breaking changes

| Version | How to update |
| --- | --- |
| [0.5.0](packages/core/CHANGELOG.md#050-2026-12-04) | companyRole was removed from nitro's User type, add it to your project's own User type if you read it |
| [0.4.2](packages/core/CHANGELOG.md#042-2026-12-03) | a custom elements.Header now replaces the auth page title, so put the title in your Header if you still want it |
| [0.4.0](packages/core/CHANGELOG.md#040-2026-12-01) | use 'reset-instructions' and 'invite-instructions' instead of 'reset-password' and 'invite-user' if you call sendEmail with nitro's default templates |
| [0.3.34](packages/core/CHANGELOG.md#0334-2026-11-27) | hide the remove member action for the signed in user if your app shouldn't let people remove themselves |

### Recent changes

| Version | Changes |
| --- | --- |
| [0.5.1](packages/core/CHANGELOG.md#051-2026-12-15) | add a clear button to date fields |
| [0.5.0](packages/core/CHANGELOG.md#050-2026-12-04) | custom company roles, safer invites and bulk member removal; keep the default outline width when a project adds its own classes |
| [0.4.3](packages/core/CHANGELOG.md#043-2026-12-03) | hydrate prerendered pages instead of redrawing them |
| [0.4.2](packages/core/CHANGELOG.md#042-2026-12-03) | let password resets work without a first name; add class names and let a header replace the title; add an html cache time, off by default; prerender public pages with their own titles and descriptions; add custom select icons and input width theme keys; toggles can set a custom size and knob classes; add a default sort column and custom sort icon; let the master password sign in to accounts without a password; keep the hidden google button within the visible button at any size |
| [0.4.1](packages/core/CHANGELOG.md#041-2026-12-01) | add google sign in button for signin and signup |
<!-- /changelog -->

See the [changelog](packages/core/CHANGELOG.md) for everything.
