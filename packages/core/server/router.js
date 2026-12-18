// @ts-nocheck
// renamed to app, similar to client/app.tsx
import fs from 'fs'
import path, { dirname } from 'path'
import http from 'http'
import { fileURLToPath } from 'url'
import compression from 'compression'
import expressFileUpload from 'express-fileupload'
import express from 'express'
import bodyParser from 'body-parser'
import sortRouteAddressesNodeps from 'sort-route-addresses-nodeps'
import { formatDuplicateKeyError } from 'monastery'
import { sendEmail, userFindFromProvider } from 'nitro-web/server'
import * as util from 'nitro-web/util'

/**
 * @typedef {express.Request & {
 *   version: string,
 *   user?: import('types').User,
 * }} Request
 * @typedef {express.Response & {
 *   error: (msg?: string | Error | Error[], detail?: string) => void,
 *   unauthorized: (msg?: string | Error | Error[]) => void,
 *   forbidden: (msg?: string | Error | Error[]) => void,
 *   notFound: (msg?: string | Error | Error[]) => void,
 *   serverError: (msg?: string | Error | Error[]) => void,
 * }} Response
 * @typedef {{ 
 *   order: string[], 
 *   [key: string]: ((req: Request, res: Response, next: Function) => void) | string[],
 * }} MiddlewareConfig
 */

let configLocal
const _dirname = dirname(fileURLToPath(import.meta.url)) + '/'

/** @returns {Promise<{ server: import('http').Server, expressApp: import('express').Application }>} */
export async function setupRouter (config) {
  configLocal = config
  const { env, middleware: configMiddleware, version, htmlMaxAge = 0 } = config
  const { componentsDir, distDir, emailTemplateDir } = util.getDirectories(path, config.pwd)
  const expressApp = express()
  const server = http.createServer(expressApp)
  const apiRoutes = {}
  const controllers = {} // { controllerName: { ...routes, ...helpers } }
  const allMiddleware = { ...middleware, ...(configMiddleware || {}) }
  const verbs = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'all']

  if (!env) {
    throw new Error('setupRouter: `config.env` missing')
  }

  // Extend request/response with our custom error responses
  setupErrorResponses(expressApp)

  // Extend request with version
  expressApp.use((req, res, next) => {
    req.version = version
    next()
  })

  // Load in API routes & controllers
  let filepaths = getFiles(componentsDir, /\.api\.js$/)
  // console.log(filepaths, componentsDir)
  for (let filepath of filepaths) {
    const file = await import(filepath)
    const routes = file.routes
    const name = filepath.replace(/^.*[\\\/]|\.api\.js$/g, '') // eslint-disable-line
    controllers[name] = routes // { ...routes, ...helpers }

    if (!routes) {
      console.warn(`API warning: no 'routes' export found on file ${filepath}`)
      continue
    }

    if (routes?.setup) routes.setup.call(routes, allMiddleware, config)
    if (routes) {
      util.each(routes, (_middleware, _key) => {
        if (!_key.match(/\s/)) return
        const key = _key.replace(/\s+/g, ' ')
        const match = key.match(new RegExp(`^(${verbs.join('|')})\\s+(.*)$`, 'i'))
        if (!match) throw new Error(`Invalid verb or path: ${key}`)
        apiRoutes[key] = {
          middleware: util.toArray(_middleware),
          filename: name,
          path: match[2],
          verb: match[1],
        }
      })
    }
  }

  // Register the base middleware
  for (let name of allMiddleware.order) {
    if (name == 'loadAssets') {
      expressApp.use('/favicon.png', express.static(distDir + 'favicon.png', { maxage: '7d' }))
      expressApp.use('/assets', compression()) // gzip
      expressApp.use('/assets', express.static(distDir + 'assets/', { maxage: '365d' }))
    } else if (!allMiddleware[name]) {
      console.error(`SetupRouter: Server middleware '${name}' not found`)
      continue
    } else {
      expressApp.use(allMiddleware[name])
    }
  }

  // Register the API routes
  expressApp.use('/api', compression()) // gzip
  for (let key of sortRouteAddressesNodeps(Object.keys(apiRoutes))) {
    let route = apiRoutes[key]
    if (!route.verb.match(/get|post|put|delete/)) throw Error(`The API route verb '${route.verb}' is invalid`)
    route.middleware = route.middleware
      .map((o, i) => resolveMiddleware(controllers, allMiddleware, route, o, i+1==route.middleware.length))
      .filter(o => o)
    // express uses path-to-regex for URL interpretation
    // console.log(route.verb, route.path, route.middleware)
    expressApp[route.verb](route.path, [ ...route.middleware])
  }

  // If the index file is missing that means webpack-dev-server is being used which
  // stores the bundled files in memory
  let indexExists = !!fs.existsSync(distDir + 'index.html')
  // Pages prerendered by the build, e.g. dist/pages/signin.html for /signin
  const pages = fs.existsSync(distDir + 'pages') ? fs.readdirSync(distDir + 'pages', { recursive: true }) : []
  // HTML pages are cached for config.htmlMaxAge seconds, no cache by default
  const htmlOptions = { maxAge: htmlMaxAge * 1000 }

  // Register email routes for development
  // E.g. http://localhost:3001/email/welcome Or
  // E.g. http://localhost:3000/email/welcome (with webpack-dev-server proxy)
  if (env == 'development') {
    expressApp.get('/email/partials/email.css', (req, res) => {
      // first check if there is a custom email.css in the emailTemplateDir
      // if not, return the default nitro email.css
      if (fs.existsSync(emailTemplateDir + 'partials/email.css')) res.sendFile(emailTemplateDir + 'partials/email.css')
      else res.sendFile(_dirname + 'email/partials/email.css')
    })
    expressApp.get('/email/:name', async (req, res) => {
      try {
        const html = await sendEmail({
          config: config,
          subject: 'Development email',
          template: req.params.name,
          test: true,
          skipCssInline: true,
          to: 'Ricky<test@gmail.com>',
          swigData: {},
        })
        res.send(html)
      } catch (e) {
        console.error(e)
        res.error(e.message)
      }
    })
  }

  // Ping, pong, useful for webpack
  expressApp.get('/ping', (req, res) => {
    res.send('pong')
  })

  // Catch all remaining routes, i.e 404
  expressApp.get('*', (req, res) => {
    const page = (req.path === '/' ? 'index' : req.path.slice(1)) + '.html'
    if (pages.includes(page)) res.sendFile(distDir + 'pages/' + page, htmlOptions)
    else if (indexExists) res.sendFile(distDir + 'index.html', htmlOptions)
    else { res.status(404); res.notFound() }
  })

  return { server, expressApp }
}

function setupErrorResponses (expressApp) {
  /**
   * Extend the express response object with custom formatted error responses
   * @param {object} express - expressApp to extend
   */

  Object.assign(expressApp.response, {
    error: function(a, b) { error.call(this, a, b, 400) },
    unauthorized: function(a, b) { error.call(this, a, b, 401) },
    forbidden: function(a, b) { error.call(this, a, b, 403) },
    notFound: function(a, b) { error.call(this, a, b, 404) },
    serverError: function(a, b) { error.call(this, a, b, 500) },
  })

  function error(error, detail, status) {
    /**
     * Returns a formatted error
     * @this = res
     * @param {string | Error | Error[]} error - { code, title, detail }, or title
     * @param {string} detail - used when error is a string
     * @param {number} status
     */

    const res = this 
    const req = this.req
    let errors = []
    let _detail

    status = parseInt(error && error.status || status) // parseInt until monastery removes or udpates status?
    res.status(status)

    // Default detail
    if (status == 400) _detail = 'Bad request made.'
    else if (status == 401) _detail = 'You are unauthorised to make this request.'
    else if (status == 403) _detail = 'You are unauthorised to make this request.'
    else if (status == 404) _detail = 'Sorry, nothing found here.'
    else if (status == 500) _detail = 'Internal server error, please contact the admin.'

    // Single error string
    if (util.isString(error) || !error) {
      if (detail) errors = [{ title: error, detail: detail }]
      else errors = [{ detail: error || _detail }]

    // Mongo error
    } else if (util.isObject(error) && (error.name || '').match(/Mongo|BulkWriteError/)) {
      // Below is thrown by Monastery if a custom message is not used, e.g. `{ ..., messages : { email: { unique: '...' } } }`
      const formattedDuplicateKeyError = formatDuplicateKeyError(undefined, error)
      if (formattedDuplicateKeyError) {
        errors = formattedDuplicateKeyError
        const hasRawMessage = errors[0].detail.includes('E11000 duplicate key')
        // Add default messages if no custom message is used from definition.messages
        if (hasRawMessage && errors[0].title == 'email') errors[0].detail = 'That email is already linked to an account.'
        else if (hasRawMessage) errors[0].detail = `Cannot insert duplicate values for "${errors[0].title}".`
      } else {
        errors = [{ title: 'mongo', detail: error.message }]
      }

    // Stripe error object
    } else if (error instanceof Error && error.type?.match(/Stripe/)) {
      errors = [{ title: 'error', detail: 'Stripe: ' + error.message }]

    // Error object
    } else if (error instanceof Error) {
      if (error.response) console.log('Error:', error.response.data)
      else console.error(error) // and stack
      errors = [{ title: 'error', detail: error.message }]

    // Mutliple errors passed
    } else if (util.isObject(error) || util.isArray(error)) {
      errors = error.errors? error.errors : util.toArray(error)
      for (let o of errors) {
        // detail can be an error object
        if (o.detail instanceof Error) {
          console.error(o.detail) // and stack
          o.detail = o.detail.message
        }
        // Remove _ prefixed keys
        for (let key in o) {
          if (o.hasOwnProperty(key) && key.match(/^_/)) delete o[key]
        }
      }

    // Invalid data
    } else {
      console.error('Invalid data parsed into response()')
    }

    // Add status to all errors.
    for (let o of errors) {
      if (!o.status) o.status = status
    }

    // Log error
    let type = status == 500 ? 'error' : 'log'
    console[type]('Sending ' + status + ' response: \n', errors)

    // Display error json/html
    if (req.json) res.json({ errors: errors })
    else res.send('<p>' + errors.map(e => e.detail).join('<br>') + '</p>')
    return new Error({ errors: errors })
  }
}

function getFiles (dir, regexp) {
  /**
   * Recursivaly retreive all files
   * @param {string} dir - directory to search (IS NOW FULL PATH)
   * @return [path, ..]
   */
  let paths = []
  // let dirname = path.dirname(fileURLToPath(import.meta.url))
  // if (dir.match(/^\./)) dir = path.join(dirname, dir)

  for (let filename of fs.readdirSync(dir)) {
    let filepath = path.join(dir, '/', filename)
    let stat = fs.statSync(filepath)
    if (stat && stat.isDirectory()) {
      paths = paths.concat(getFiles(filepath, regexp))
    } else if (filepath.match(regexp)) {
      paths.push(filepath)
    }
  }
  return paths
}

function resolveMiddleware (controllers, middleware, route, item) {
  /**
   * Resolves a placeholder string into a function
   * @param {object} controllers - { controllerName: { routes, setup, ...other exported functions } }
   * @param {object} middleware
   * @param {object} route
   * @param {fn|string} item
   * @param {boolean} last - last item
   * @return function(req, res){..}
   */
  if (util.isFunction(item)) {
    return item.bind(controllers[route.filename])

  } else if (typeof item !== 'string') {
    console.error('Invalid middleware item on route:', route.path, item)
    return

  } else if (middleware[item]) {
    return middleware[item]

  } else {
    console.error(`The middleware '${item}' defined in '${route.filename}.api' doesn't exist.`)
    return
  }
}

/** @type {MiddlewareConfig} */
export const middleware = {
  // Default middleware called before all /api/* routes
  order: [
    'loadAssets',
    'modifyRequest',
    'parseUrlEncoded',
    'parseJson',
    'parseFile',
    'beforeAPIRoute',
    'claudeDevAuth',
  ],

  // --- Default middleware ---------------------

  modifyRequest: (req, res, next) => {
    // Handy boolean denoting that the request wants JSON returned
    req.json = req.xhr || req.accepts(['html', 'json']) == 'json'
    // Dynamic baseUrl from the request headers, may require app.set('trust proxy', 1) in the server setup for heroku proxying
    req.requestOrigin = req.protocol + '://' + req.headers.host
    // log the headers if the config.logHeaders is true
    if (configLocal.logHeaders) {
      console.info('Headers:', req.headers)
    }
    next()
  },

  // parse application/x-www-form-urlencoded (rawbody for stripe webhooks)
  parseUrlEncoded: bodyParser.urlencoded({ extended: false, verify: (req, res, buf, encoding) => {
    if (!buf || !buf.length) return
    req.rawHeaders = req.headers
    req.rawBody = buf.toString(encoding || 'utf8')
  }}),

  // parse application/json
  parseJson: bodyParser.json({
    verify: (req, res, buf, encoding) => {
      if (!buf || !buf.length) return
      req.rawHeaders = req.headers
      req.rawBody = buf.toString(encoding || 'utf8')
    },
    limit: '40mb',
  }),

  // parse multipart/form-data
  parseFile: (req, res, next) => {
    req.files = {} // always ensure req.files is defined
    // console.time('upload middleware')
    expressFileUpload({
      limits: { fileSize: 1000 * 1000 * 90, files: 10 }, // 90mb
    })(req, res, () => { /*console.timeEnd('upload middleware'); */next() })
  },

  beforeAPIRoute: (req, res, next) => {
    res.set('version', req.version)
    next()
  },

  // --- Custom middleware ----------------------

  claudeDevAuth: async (req, res, next) => {
    // Auto-login the Claude or T3 browser as a dev user so it skips the signin flow when testing the app. Opt in by
    // setting config.placeholderEmail; only ever runs in development and only for those browsers.
    try {
      if (configLocal.env !== 'development' || !configLocal.placeholderEmail) return next()
      if (req.user) return next() // a real JWT already resolved a user, don't override
      // T3's browser sends only the Chromium brand, Chrome and Edge add their own
      const ch = req.headers['sec-ch-ua'] || ''
      const isT3 = ch.includes('Chromium') && !ch.split(',').some(b => !/Chromium|Brand/.test(b))
      if (!(req.headers['user-agent'] || '').includes('Claude/') && !isT3) return next()
      req.user = await userFindFromProvider({ email: configLocal.placeholderEmail })
      next()
    } catch (err) {
      console.error('claudeDevAuth error:', err)
      next()
    }
  },

  isAdmin: (req, res, next) => {
    if (!isValidUserOrRespond(req, res)) return
    else if (!isAdminUser(req)) res.unauthorized('You are not authorised to make this request.')
    else next()
  },
  isUser: (req, res, next) => {
    if (!isValidUserOrRespond(req, res)) return 
    else next()
  },
  isParamUser: (req, res, next) => {
    const isParamUser = req.user?._id?.toString() == req.params.uid
    if (!isValidUserOrRespond(req, res)) return
    else if (!isParamUser && !isAdminUser(req)) res.unauthorized('You are not authorised to make this request.')
    else next() 
  },
  isDevelopment: (req, res, next) => {
    if (configLocal.env !== 'development') res.error('This API endpoint is only available in development')
    else next()
  },
  isCompanyUser: (req, res, next) => {
    if (!isValidParamCompanyUserOrRespond(req, res)) return
    else next()
  },
  isCompanyOwner: (req, res, next) => {
    if (!isValidParamCompanyUserOrRespond(req, res, true)) return
    else next()
  },
}

export function isAdminUser(req) {
  return req.user?.isAdmin ? true : false
}

export function isValidUserOrRespond(req, res) {
  // Check if the user is logged in, and that the requesting user is the same as the user, the requesting user might be outdated.
  // E.g. new tab > signout > signin to a different user, now old tab needs to refresh.
  if (!req.user) {
    res.unauthorized('Please sign in first.')
    return false
  } else if (req.headers.requestingUserId && req.user._id?.toString() != req.headers.requestingUserId) {
    res.unauthorized('Invalid session, please refresh your browser.')
    return false
  } else {
    return true
  }
}

function isValidParamCompanyUserOrRespond(req, res, checkIsOwner = false) {
  const _company = req.user?.company?._id?.toString() == req.params.cid ? req.user.company : false
  const company = _company || req.user?.companies?.find((o) => o._id.toString() == req.params.cid)
  const isCompanyOwner = company?.users?.find((o) => o._id.toString() == req.user?._id?.toString() && o.role === 'owner')
  if (!isValidUserOrRespond(req, res)) return
  else if (!isAdminUser(req) && configLocal.isNotMultiTenant) res.unauthorized('Only admins can make this request.')
  else if (!isAdminUser(req) && !company) res.unauthorized('Only company users can make this request.')
  else if (!isAdminUser(req) && checkIsOwner && !isCompanyOwner) res.unauthorized('Only company owners can make this request.')
  else return true
}
