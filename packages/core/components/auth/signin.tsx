import { 
  Topbar, Field, Button, FormError, request, queryObject, injectedConfig, updateJwt, onChange, 
  getSignoutStore, getInitialStore, GoogleBtn, twMerge,
} from 'nitro-web'
import { AuthClassNames, Config, Errors } from 'nitro-web/types'
import { Fragment } from 'react'

type signinProps = {
  className?: string,
  classNames?: AuthClassNames,
  elements?: { Button?: typeof Button, Header?: React.ReactNode },
  redirectTo?: string,
  hideSignup?: boolean,
  config: Pick<Config, 'getSignoutStore'>
}

export function Signin({ className, classNames, elements, redirectTo, hideSignup, config }: signinProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const isSignout = location.pathname == '/signout'
  const getSignoutStoreFn = config.getSignoutStore || getSignoutStore
  const [isLoading, setIsLoading] = useState(isSignout)
  const [, setStore] = useTracked()
  const [state, setState] = useState({
    email: injectedConfig.env == 'development' ? (injectedConfig.placeholderEmail || '') : '',
    password: injectedConfig.env == 'development' ? '1234' : '',
    errors: [] as Errors,
  })
  
  const Elements = {
    Button: elements?.Button || Button,
    Header: elements?.Header || null,
  }

  useEffect(() => {
    // Autofill the email input from ?email=
    const query = queryObject(location.search, { emptyStringAsTrue: true })
    if (query.email) setState({ ...state, email: query.email as string })
  }, [location.search])


  useEffect(() => {
    if (isSignout) {
      // Reset the user to the initialStoreData user
      setStore((s) => getSignoutStoreFn(s, getInitialStore()))
      // util.axios().get('/api/signout')
      Promise.resolve()
        .then(() => setIsLoading(false))
        .then(() => updateJwt())
        // Wait for setStore, so route middleware like isGuest sees the signed out user
        .then(() => setTimeout(() => navigate({ pathname: '/signin', search: location.search }, { replace: true }), 10))
        .catch(err => (console.error(err), setIsLoading(false)))
    }
  }, [isSignout])

  async function onSubmit (e: React.FormEvent<HTMLFormElement>) {
    try {
      if (isLoading) return
      const data = await request('post /api/signin', state, e, setIsLoading, setState)
      signedIn(data as object)
    } catch (e) {
      return setState({ ...state, errors: e as Errors})
    }
  }

  function signedIn(data: object) {
    // Keep it loading until we navigate
    setIsLoading(true)
    setStore((s) => ({ ...getSignoutStoreFn(s, getInitialStore()), ...data }))
    setTimeout(() => { // wait for setStore
      if (location.search.includes('redirect')) navigate(location.search.replace('?redirect=', ''))
      else navigate(redirectTo || '/')
    }, 10)
  }

  return (
    <div className={className}>
      {Elements.Header || <Topbar title={<Fragment>Sign in to your Account</Fragment>} />}

      <GoogleBtn className="mb-6" separator onSignin={signedIn} onError={(errors) => setState((s) => ({ ...s, errors: errors }))} />

      <form onSubmit={onSubmit} class="mb-0">
        <div>
          <label for="email">Email Address</label>
          <Field name="email" type="email" state={state} onChange={(e) => onChange(e, setState)}
            placeholder="Your email address..." />
        </div>
        <div>
          <div class="flex justify-between"> 
            <label for="password">Password</label>
            <Link to="/reset" class={twMerge('label underline2', classNames?.link)}>Forgot?</Link>
          </div>
          <Field name="password" type="password" state={state} onChange={(e) => onChange(e, setState)}/>
        </div>
        
        <div class={twMerge('mb-14', classNames?.note)}>
          {!hideSignup && (
            <Fragment>
              Don&apos;t have an account? You can{' '}
              <Link to="/signup" class={twMerge('underline2 is-active', classNames?.link)}>sign up here</Link>.
            </Fragment>
          )}
          <FormError state={state} className="pt-2" />
        </div>

        <Elements.Button class="w-full" isLoading={isLoading} type="submit">Sign In</Elements.Button>
      </form>
    </div>
  )
}
