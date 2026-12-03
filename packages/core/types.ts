/* eslint-disable @typescript-eslint/no-explicit-any */

type InjectedConfig = {
  awsUrl?: string
  baseUrl: string
  env: string
  googleClientId?: string // turns on Google sign in when set
  googleMapsApiKey?: string
  isDemo: boolean // implicitly defined by webpack
  isStatic: boolean // implicitly defined by webpack
  jwtName: string // implicitly defined by webpack
  themeName: string // implicitly defined by webpack
  name: string
  placeholderEmail?: string
  stripePublishableKey?: string
  theme?: 'light' | 'dark' | 'system' // default theme, users can override it via the ThemeToggle
  titleSeparator?: string
  version: string
}

export type Config = InjectedConfig & {
  // Non-injectable config on the client
  beforeApp?: (config: Config) => Promise<unknown>
  beforeStoreUpdate?: (prevStore: Store | null, newData: Store) => Store
  middleware?: {[key: string]: (route: any, store: any) => undefined | { redirect: string }}
  getSignoutStore?: (prev: any, initialStore: any) => any
}

export type User = {
  _id?: string
  email?: string
  firstName?: string
  lastName?: string
  name?: string
  avatar?: MonasteryFile
  isAdmin?: boolean
  companyRole?: 'owner' | 'manager' // role in the active company, set by getStore
}

// A collection cached on the store (see the example project's client/use-fetch.ts)
export type SharedCollection<T> = {
  rows: T[]
  total: number
  errors?: Errors
  isLoading?: boolean
  lastFetched?: number
}

/** Class names for parts of the auth pages: the name fields grid, the text above the button, and the links **/
export type AuthClassNames = { names?: string, note?: string, link?: string }
export type Error = { title: string, detail: string }
export type Errors = Error[]

export type MonasteryFile = {
  url: string
  filename: string
  path: string
  bucket: string
  date?: number
}

export type MessageObject = {
  text: string | React.ReactNode
  type?: 'error' | 'info' | 'success' | 'warning'
  timeout?: number
  _date?: number // internal usage only
}

export type Store = {
  apiAvailable?: boolean
  jwt?: string
  message?: MessageObject | string
  user: User,
  sharedCollections?: SharedCollections
}

// Collections cached on the store, fetched with useFetchSharedCol(). Extend this on your project's Store
export interface SharedCollections {} // eslint-disable-line @typescript-eslint/no-empty-object-type

// util.addressSchema
export type Address = {
  city?: string
  country?: string
  full?: string
  line1?: string
  line2?: string
  number?: string
  postcode?: string
  suburb?: string
  unit?: string
  area?: {
    bottomLeft?: [number, number]
    topRight?: [number, number]
  }
  location?: [number, number]
}

export type Svg = React.FC<React.SVGProps<SVGElement>>

/*
// Create an `axios` instance type that contains the `axios-retry` global declarations.
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import type { IAxiosRetryConfigExtended } from 'axios-retry'

// Extend the config to be used below
export interface AxiosRequestConfigWithRetry extends AxiosRequestConfig {
  'axios-retry'?: IAxiosRetryConfigExtended
}

// We only need to fix the `get` method, the rest of the methods inherit the new extended config...
export interface AxiosInstanceWithRetry extends Omit<AxiosInstance, 'get'> { // | 'patch' | 'post' | 'put' | 'delete' | 'request'
  get<T = any, R = AxiosResponse<T>, D = any>(url: string, config?: AxiosRequestConfigWithRetry): Promise<R>;
  // patch<T = any, R = AxiosResponse<T>, D = any>(url: string, data?: D, config?: AxiosRequestConfigWithRetry): Promise<R>;
  // post<T = any, R = AxiosResponse<T>, D = any>(url: string, data?: D, config?: AxiosRequestConfigWithRetry): Promise<R>;
  // put<T = any, R = AxiosResponse<T>, D = any>(url: string, data?: D, config?: AxiosRequestConfigWithRetry): Promise<R>;
  // delete<T = any, R = AxiosResponse<T>, D = any>(url: string, config?: AxiosRequestConfigWithRetry): Promise<R>;
  // request<T = any, R = AxiosResponse<T>, D = any>(config: AxiosRequestConfigWithRetry): Promise<R>;
}
*/