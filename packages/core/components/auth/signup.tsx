import {
  Button, Field, FormError, Topbar, request, injectedConfig, onChange, getSignoutStore, getInitialStore, GoogleBtn, twMerge,
} from 'nitro-web'
import { AuthClassNames, Config, Errors } from 'nitro-web/types'
import { Fragment } from 'react'

type signupProps = {
  className?: string,
  classNames?: AuthClassNames,
  elements?: { Button?: typeof Button, Header?: React.ReactNode },
  redirectTo?: string,
  config: Pick<Config, 'getSignoutStore'>
}

export function Signup({ className, classNames, elements, redirectTo, config }: signupProps) {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [, setStore] = useTracked()
  const getSignoutStoreFn = config.getSignoutStore || getSignoutStore
  const [state, setState] = useState({
    email: injectedConfig.env === 'development' ? (injectedConfig.placeholderEmail || '') : '',
    name: injectedConfig.env === 'development' ? 'Bruce Wayne' : '',
    company: { business: { name: injectedConfig.env === 'development' ? 'Wayne Enterprises' : '' } },
    password: injectedConfig.env === 'development' ? '' : '',
    errors: [] as Errors,
  })

  const Elements = {
    Button: elements?.Button || Button,
    Header: elements?.Header || null,
  }

  async function onSubmit (e: React.FormEvent<HTMLFormElement>) {
    try {
      if (isLoading) return
      const data = await request('post /api/signup', state, e, setIsLoading, setState)
      signedUp(data as object)
    } catch (e) {
      setState((prev) => ({ ...prev, errors: e as Errors }))
    }
  }
  
  function signedUp(data: object) {
    setStore((s) => ({ ...getSignoutStoreFn(s, getInitialStore()), ...data }))
    setTimeout(() => navigate(redirectTo || '/'), 10) // wait for setStore
  }

  return (
    <div className={className}>
      {Elements.Header || <Topbar title={<Fragment>Start your 21 day Free Trial</Fragment>} />}

      <GoogleBtn
        className="mb-6" separator data={{ company: state.company }}
        onSignin={signedUp} onError={(errors) => setState((s) => ({ ...s, errors: errors }))}
      />

      <form onSubmit={onSubmit} class="mb-0">
        <div class={twMerge('grid grid-cols-2 gap-6', classNames?.names)}>  
          <div>
            <label for="name">Your Name</label>
            <Field name="name" placeholder="E.g. Bruce Wayne" state={state} 
              onChange={(e) => onChange(e, setState)} 
              errorTitle={/^(name|firstName|lastName)$/} // if different from `name`
            />
          </div>
          <div>
            <label for="company.business.name">Company Name</label>
            <Field name="company.business.name" placeholder="E.g. Wayne Enterprises" state={state} 
              onChange={(e) => onChange(e, setState)}
              errorTitle={/business\.name/}
            />
          </div>
        </div>
        <div>
          <label for="email">Email Address</label>
          <Field name="email" type="email" state={state} onChange={(e) => onChange(e, setState)} placeholder="Your email address..." />
        </div>
        <div>
          <label for="password">Password</label>
          <Field name="password" type="password" state={state} onChange={(e) => onChange(e, setState)}/>
        </div>
        
        <div class={twMerge('mb-14', classNames?.note)}>
          Already have an account? You can <Link to="/signin" class={twMerge('underline2 is-active', classNames?.link)}>sign in here</Link>.
          <FormError state={state} className="pt-2" />
        </div>

        <Elements.Button class="w-full" isLoading={isLoading} type="submit">Create Account</Elements.Button>
      </form>
    </div>
  )
}
