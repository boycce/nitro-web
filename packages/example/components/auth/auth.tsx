import { Signin, Signup, ResetInstructions, ResetPassword, InviteConfirm } from 'nitro-web'
import config from '../../client/config'

// Signin page
export const SigninPage = () => <Signin config={config} />
SigninPage.route = {
  '/signin': true,
  '/signout': true,
  'meta': { 'title': 'Sign In', description: 'Sign in to your account.', layout: 2, prerender: true },
}

// Signup page
export const SignupPage = () => <Signup config={config} />
SignupPage.route = {
  '/signup': true,
  'meta': { 'title': 'Sign Up', description: 'Create your account and start your free trial.', layout: 2, prerender: true },
}

// Reset instructions page
export const ResetInstructionsPage = () => <ResetInstructions />
ResetInstructionsPage.route = {
  '/reset': true,
  'meta': { 'title': 'Reset password', layout: 2, prerender: true },
}

// Reset password page
export const ResetPasswordPage = () => <ResetPassword config={config} />
ResetPasswordPage.route = {
  '/reset/:token': true,
  'meta': { 'title': 'Reset password', layout: 2 },
}

// Invite confirm page
export const InviteConfirmPage = () => <InviteConfirm config={config} />
InviteConfirmPage.route = {
  '/invite/:token': true,
  'meta': { 'title': 'Accept invite', layout: 2 },
}
