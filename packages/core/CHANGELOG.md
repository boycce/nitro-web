# Changelog

## 0.5.4 (2026-12-21)

- show separate from and to calendars in date fields ([8bcae58](https://github.com/boycce/nitro-web/commit/8bcae58))
- date range filters work with only one date set ([0d98c7a](https://github.com/boycce/nitro-web/commit/0d98c7a))

## 0.5.3 (2026-12-21)

- stop the date clear button opening a row's link ([7fb423c](https://github.com/boycce/nitro-web/commit/7fb423c))

## 0.5.2 (2026-12-18)

- auto login the T3 Code browser in development ([63bd3bd](https://github.com/boycce/nitro-web/commit/63bd3bd))

## 0.5.1 (2026-12-15)

- add a clear button to date fields ([92ba759](https://github.com/boycce/nitro-web/commit/92ba759))

## 0.5.0 (2026-12-04)

- custom company roles, safer invites and bulk member removal ([6f7e14e](https://github.com/boycce/nitro-web/commit/6f7e14e))
  - **Breaking:** companyRole was removed from nitro's User type, add it to your project's own User type if you read it
- keep the default outline width when a project adds its own classes ([d543df7](https://github.com/boycce/nitro-web/commit/d543df7))

## 0.4.3 (2026-12-03)

- hydrate prerendered pages instead of redrawing them ([1d96341](https://github.com/boycce/nitro-web/commit/1d96341))

## 0.4.2 (2026-12-03)

- let password resets work without a first name ([c174252](https://github.com/boycce/nitro-web/commit/c174252))
- add class names and let a header replace the title ([ef03955](https://github.com/boycce/nitro-web/commit/ef03955))
  - **Breaking:** a custom elements.Header now replaces the auth page title, so put the title in your Header if you still want it
- add an html cache time, off by default ([1993272](https://github.com/boycce/nitro-web/commit/1993272))
- prerender public pages with their own titles and descriptions ([d462ac2](https://github.com/boycce/nitro-web/commit/d462ac2))
- add custom select icons and input width theme keys ([b01ba72](https://github.com/boycce/nitro-web/commit/b01ba72))
- toggles can set a custom size and knob classes ([c20c97e](https://github.com/boycce/nitro-web/commit/c20c97e))
- add a default sort column and custom sort icon ([bd78cf4](https://github.com/boycce/nitro-web/commit/bd78cf4))
- let the master password sign in to accounts without a password ([f739d22](https://github.com/boycce/nitro-web/commit/f739d22))
- keep the hidden google button within the visible button at any size ([6ce05f2](https://github.com/boycce/nitro-web/commit/6ce05f2))

## 0.4.1 (2026-12-01)

- add google sign in button for signin and signup ([0e0ced4](https://github.com/boycce/nitro-web/commit/0e0ced4))

## 0.4.0 (2026-12-01)

- user invite emails name the app instead of a missing company ([5904785](https://github.com/boycce/nitro-web/commit/5904785))
- reset and invite emails find nitro's default templates ([f8da707](https://github.com/boycce/nitro-web/commit/f8da707))
  - **Breaking:** use 'reset-instructions' and 'invite-instructions' instead of 'reset-password' and 'invite-user' if you call sendEmail with nitro's default templates
- send with mailtrap when only mailtrapKey is set ([b3124f3](https://github.com/boycce/nitro-web/commit/b3124f3))
- upgrade nodemailer to 10 for its security fixes ([a28b39b](https://github.com/boycce/nitro-web/commit/a28b39b))

## 0.3.36 (2026-11-30)

- forward stripe webhooks to the project's api port ([db1be3a](https://github.com/boycce/nitro-web/commit/db1be3a))

## 0.3.35 (2026-11-27)

- show the company you joined on the invite accepted page ([d11d883](https://github.com/boycce/nitro-web/commit/d11d883))

## 0.3.34 (2026-11-27)

- accepting an invite as another user asks you to sign in as the invited email ([e0383ad](https://github.com/boycce/nitro-web/commit/e0383ad))
- owners can remove themselves while another active owner remains ([6ffc965](https://github.com/boycce/nitro-web/commit/6ffc965))
  - **Breaking:** hide the remove member action for the signed in user if your app shouldn't let people remove themselves
