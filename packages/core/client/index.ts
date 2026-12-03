// const pi = parseFloat(3.142)
import '../types/globals.d.ts'

// Utility functions (since this file is an export, use export path for js declarations to work in host projects)
export * from 'nitro-web/util'
export * as util from 'nitro-web/util'
export { currencies, countries } from 'nitro-web/constants'

// Main types (since this file is an export, this needs to be a relative path, we cant use tsconfig path aliases)
export * from '../types'

// Main app functions
export { setupApp, updateJwt, middleware } from './app'
export { createStore, exposedStoreData, preloadedStoreData, setStoreWrapper, getSignoutStore, getInitialStore } from './store'
export { useFetchDoc, useFetchCol, useFetchSharedCol, clearCache } from './use-fetch'

// Component Pages
export { Signin } from '../components/auth/signin'
export { GoogleBtn, GoogleIcon } from '../components/auth/google-btn'
export { Signup } from '../components/auth/signup'
export { ResetInstructions, ResetPassword } from '../components/auth/reset'
export { InviteConfirm } from '../components/auth/inviteConfirm'
export { Dashboard } from '../components/dashboard/dashboard'
export { NotFound } from '../components/partials/not-found'
export { Styleguide } from '../components/partials/styleguide'

// Component Elements
export { Accordion } from '../components/partials/element/accordion'
export { Avatar } from '../components/partials/element/avatar'
export { Button, Spinner } from '../components/partials/element/button'
export { Calendar, type CalendarProps } from '../components/partials/element/calendar'
export { ContentWrapper, ErrorBanner, LoadingBanner } from '../components/partials/element/content-wrapper'
export { Dropdown, type DropdownProps, type DropdownOption } from '../components/partials/element/dropdown'
export { Filters, type FilterType, usePushChangesToPath } from '../components/partials/element/filters'
export { FormModal, ConfirmModal } from '../components/partials/element/form-modal'
export { GithubLink } from '../components/partials/element/github-link'
export { ImageDrop } from '../components/partials/element/image-drop'
export { Initials, getColorByLetter } from '../components/partials/element/initials'
export { Message, type MessageIcons } from '../components/partials/element/message'
export { Modal } from '../components/partials/element/modal'
export { Pagination, type PaginationProps } from '../components/partials/element/pagination'
export { Sidebar, getIsActive, type SidebarProps } from '../components/partials/element/sidebar'
export { TimePicker, type TimePickerProps } from '../components/partials/element/timepicker'
export { ThemeToggle, useTheme, getTheme, applyTheme, type Theme } from '../components/partials/element/theme-toggle'
export { Tooltip, type TooltipProps } from '../components/partials/element/tooltip'
export { Topbar } from '../components/partials/element/topbar'
export { Table, type TableColumn, type TableProps, type TableRow, type TableRowType } from '../components/partials/element/table'
export { LoadingWithDots, LoadingOverlay } from '../components/partials/element/loading'

// Component Form Elements
export { Checkbox, type CheckboxProps } from '../components/partials/form/checkbox'
export { Drop } from '../components/partials/form/drop'
export { DropHandler } from '../components/partials/form/drop-handler'
export { FormError } from '../components/partials/form/form-error'
export { Field, isFieldCached, type FieldProps } from '../components/partials/form/field'
export { type FieldColorProps } from '../components/partials/form/field-color'
export { type FieldCurrencyProps } from '../components/partials/form/field-currency'
export { type FieldDateProps } from '../components/partials/form/field-date'
export { Location } from '../components/partials/form/location'
export { Select, getSelectClassName, type SelectProps, type SelectOption, type SelectedOption } from '../components/partials/form/select'

// Component Other Components
export { IsFirstRender } from '../components/partials/is-first-render'

// Expose the injected config
export const injectedConfig = { ...INJECTED_CONFIG } as import('types').Config
