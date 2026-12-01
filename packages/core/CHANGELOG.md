# Changelog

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
