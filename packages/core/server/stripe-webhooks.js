#!/usr/bin/env node
// Forwards Stripe webhooks to the project's API, on the same port the server uses (config.portServer)
// Run from the project folder, extra args go to `stripe listen`, e.g. --events customer.subscription.updated
import { spawn } from 'child_process'
import { pathToFileURL } from 'url'

const { default: config } = await import(pathToFileURL(process.cwd() + '/server/config.js').href)
const url = `localhost:${config.portServer}/api/stripe/webhook`

console.log(`Forwarding Stripe webhooks to ${url}`)
spawn('stripe', ['listen', '--forward-to', url, ...process.argv.slice(2)], { stdio: 'inherit' })
  .on('error', () => console.error('Stripe CLI not found, install it with: brew install stripe/stripe-cli/stripe'))
