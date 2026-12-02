import { useEffect, useRef } from 'react'
import { request, injectedConfig } from 'nitro-web'
import { Errors } from 'nitro-web/types'
import { Button } from '../partials/element/button'

type googleBtnProps = {
  children?: React.ReactNode
  className?: string
  data?: object // extra sign up fields sent with a first sign in, e.g. { company }
  separator?: boolean // adds an "or" line below
  onSignin: (data: { isNew?: boolean, [key: string]: unknown }) => void
  onError?: (errors: Errors) => void
}

declare global {
  interface Window { google?: { accounts: { id: { initialize: (o: object) => void, renderButton: (el: HTMLElement, o: object) => void } } } }
}

let onCredential = (_r: { credential?: string }) => {}
let googleReady: Promise<void> | null = null

function loadGoogle() {
  // Loads Google's sign in script and sets it up once, each button then just draws itself
  googleReady ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve()
    s.onerror = () => {
      googleReady = null
      reject(new Error('Google sign in couldn\'t load.'))
    }
    document.head.appendChild(s)
  }).then(() => {
    window.google!.accounts.id.initialize({
      client_id: injectedConfig.googleClientId,
      callback: (r: { credential?: string }) => onCredential(r),
      use_fedcm_for_button: true,
    })
  })
  return googleReady
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function GoogleBtn({ children, className, data, separator, onSignin, onError }: googleBtnProps) {
  // Google's sign in button sits invisibly over the children, and only shows when config.googleClientId is set
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(data)
  latest.current = data

  useEffect(() => {
    if (!injectedConfig.googleClientId) return
    onCredential = async (r) => {
      try {
        if (!r.credential) throw [{ title: 'error', detail: 'Google sign in was cancelled.' }]
        onSignin(await request('post /api/signin/google', { ...latest.current, credential: r.credential }) as { isNew?: boolean })
      } catch (err) {
        onError?.(err as Errors)
      }
    }
    let observer: ResizeObserver | undefined
    loadGoogle()
      .then(() => {
        const el = ref.current!
        window.google!.accounts.id.renderButton(el, { size: 'large', width: Math.min(400, el.offsetWidth) })
        // Google's button is 177 to 400px wide and 40px tall, so stretch it to cover ours, clipped to our button's edges
        const btn = el.firstElementChild as HTMLElement
        observer = new ResizeObserver(() => {
          el.style.transform = `scale(${el.offsetWidth / btn.offsetWidth}, ${el.offsetHeight / btn.offsetHeight})`
        })
        observer.observe(el)
        // Rescale once Google's button has its size, in case it renders late
        observer.observe(btn)
      })
      .catch((err: Error) => onError?.([{ title: 'error', detail: err.message }]))
    return () => observer?.disconnect()
  }, [])

  if (!injectedConfig.googleClientId) return null
  return (
    <div className={className}>
      <div className="group relative">
        {children || <Button color="white" className="w-full group-hover:bg-muted" IconLeft={<GoogleIcon />}>Continue with Google</Button>}
        <div className="absolute inset-0 overflow-hidden">
          <div ref={ref} className="absolute inset-0 flex items-center justify-center opacity-[0.01]" />
        </div>
      </div>
      {separator && (
        <div className="flex items-center gap-3 mt-6 text-sm text-muted-foreground">
          <span className="flex-1 h-px bg-border" />or<span className="flex-1 h-px bg-border" />
        </div>
      )}
    </div>
  )
}
