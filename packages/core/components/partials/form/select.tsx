/* eslint-disable @typescript-eslint/no-explicit-any */
import { css } from 'twin.macro'
import { memo, useMemo, useState, useRef, useLayoutEffect, startTransition, Fragment, FocusEvent, ReactNode } from 'react'
import ReactSelect, { 
  components, ControlProps, createFilter, OptionProps, SingleValueProps, ClearIndicatorProps,
  DropdownIndicatorProps, MultiValueRemoveProps, MultiValueGenericProps, // ClassNamesConfig,
  ValueContainerProps,
  MenuProps,
  InputProps,
  FilterOptionOption,
} from 'react-select'
import { CheckCircleIcon } from '@heroicons/react/20/solid'
import { ChevronsUpDownIcon, SearchIcon, XIcon } from 'lucide-react'
import { isFieldCached } from 'nitro-web'
import { getErrorFromState, deepFind, twMerge } from 'nitro-web/util'
import { Errors } from 'nitro-web/types'

const filterFn = createFilter()

type GetSelectClassName = {
  name: string
  isFocused?: boolean
  isSelected?: boolean
  isDisabled?: boolean
  hasError?: boolean
  usePrefixes?: boolean
  classNames?: ClassNames
}

export type SelectOption = { 
  value: unknown, 
  label: string | React.ReactNode, 
  /** Plain-string label shown in the input when selected (needed when `label` is not a string) **/
  labelInput?: string,
  labelSearch?: string,
  noTruncate?: boolean,
  fixed?: boolean,
  IconLeft?: React.ReactNode,
  flag?: string | React.ReactNode,
  className?: string,
  data?: { [key: string]: unknown } 
}

export type SelectedOption = SelectOption | null

// Options/Control
// 1. Control value comes from value or state (so if its the option it will be the option.labe;)

/** Select (all other props are passed to react-select) **/
export type SelectProps<IsMulti extends boolean = false> = {
  /** field name or path on state (used to match errors), e.g. 'date', 'company.email' **/
  name: string
  /** inputId, the name is used if not provided **/
  id?: string
  /** 'container' id to pass to react-select **/
  containerId?: string
  /** The minimum width of the dropdown menu **/
  minMenuWidth?: number
  /** The prefix to add to the input, e.g. text or an icon **/
  prefix?: React.ReactNode
  /** Whether multiple values can be selected **/
  isMulti?: IsMulti
  /** The onChange handler (option should really ref options using ts generics) **/
  onChange?: (event: { target: { name: string, value: unknown } }, option: IsMulti extends true ? SelectOption[] : SelectedOption) => void
  /** The options to display in the dropdown, data is used to pass additional data to the option **/
  options: SelectOption[]
  /** The state object to get the value and check errors from **/
  state?: { errors?: Errors, [key: string]: any } // was unknown|unknown[]
  /** Select variations, combobox is a free text input with a suggestions dropdown, search is a combobox that
   * selects an option (the parent filters/fetches the options via `onSearch`) **/
  mode?: 'combobox' | 'search'
  /** Search only: the typed text, for the parent to filter/fetch `options` with **/
  onSearch?: (text: string) => void
  /** Search only: option used to render the value when its missing from `options` (e.g. a value loaded from the api) **/
  selectedOption?: SelectedOption
  /** Search only: always drop the typed text on blur (by default its kept until something is selected) **/
  clearSearch?: boolean
  /** Pass dependencies to break memoization, handy for onChange/onInputChange **/
  deps?: unknown[]
  /** title used to find related error messages */
  errorTitle?: string|RegExp
  /** Extend or override individual react-select part class names — merged with defaults via twMerge **/
  classNames?: ClassNames
  /** Show a search icon instead of the dropdown arrow **/
  showSearchIcon?: boolean
  /** Combobox only: min input length before the menu opens (0 = disabled) **/
  minLenForSearch?: number
  /** Combobox only: hide the menu when nothing matches instead of showing "No options" (default true) **/
  hideEmptyMenu?: boolean
  /** Hide the right dropdown icon + its padding (text-field look) **/
  hideDropdownIcon?: boolean
  /** Custom icon in place of the dropdown arrow **/
  dropdownIcon?: React.ReactNode
  /** Custom icon in place of the tick on the selected option **/
  selectedIcon?: React.ReactNode
  /** Multi-select only: max lines of chips to show in the control, extras are hidden behind a "+N" counter (default 2) **/
  maxLines?: number
  /** All other props are passed to react-select **/
  [key: string]: unknown
}

export const Select = memo(SelectBase, (prev, next) => {
  return isFieldCached(prev, next)
}) as <IsMulti extends boolean = false>(props: SelectProps<IsMulti>) => React.ReactElement | null

function SelectBase<IsMulti extends boolean = false>({
  id, containerId, minMenuWidth, name, prefix='', onChange, onSearch, options, selectedOption, clearSearch, state, mode,
  errorTitle, classNames: classNamesProp, showSearchIcon, className, minLenForSearch = 0, hideEmptyMenu = true,
  hideDropdownIcon, dropdownIcon, selectedIcon, maxLines,
  ...props
}: SelectProps<IsMulti>) {
  let value: unknown|unknown[]
  const isCombobox = mode === 'combobox'
  const isSearch = mode === 'search'
  const isTextInput = isCombobox || isSearch // both render the value inside the text input
  const [typed, setTyped] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [pickedFromMenu, setPickedFromMenu] = useState(false) // keeps the menu closed after a selection until typing
  const picked = useRef<SelectedOption>(null) // last picked option, filtered options wont contain it
  const error = getErrorFromState(state, errorTitle || name)
  if (!name) throw new Error('Select component requires a `name` and `options` prop')

  // Multi-selects collapse tags to 2 lines by default, pass 0 (or null) to turn it off
  maxLines = maxLines === undefined ? (props.isMulti ? 2 : undefined) : maxLines

  // Get value from value or state
  if (typeof props.value !== 'undefined') value = props.value
  else if (typeof state == 'object') value = deepFind(state, name)
  const rawValue = value // Raw (unconverted) value, used as the combobox input text

  // Search: the value may sit outside the filtered options, so also look at the last pick/selectedOption
  const lookup = isSearch ? [...options, picked.current, selectedOption].filter(Boolean) as SelectOption[] : options

  // If multi-select, filter options by value
  if (Array.isArray(value)) value = lookup.filter(o => (value as unknown[]).includes(o.value))
  else value = lookup.find(o => value === o.value)

  // Input is always controlled if state is passed in
  if (typeof state == 'object' && typeof value == 'undefined') value = ''
  else if (typeof value == 'undefined') value = null // new

  const valueOption = typeof value == 'object' ? value as SelectOption | null : null
  const comboLabel = valueOption?.labelInput ?? (typeof valueOption?.label == 'string' ? valueOption.label : undefined)
  // Search shows the value as a normal chip, so the input only ever holds the typed text
  const comboInput = typed ?? (isSearch ? '' : comboLabel ?? String(rawValue ?? ''))

  // Search: with nothing typed the parent has no options, so fall back to the selection to open the menu on
  const showSelected = isSearch && !comboInput && !!valueOption && !options.length
  const menuOptions = showSelected ? [valueOption] : options

  // Open on focus, past minLenForSearch, and (unless hideEmptyMenu is off) only when something matches
  const comboMenuOpen = isTextInput && focused && !pickedFromMenu
    && (showSelected || comboInput.length >= minLenForSearch)
    && (isSearch ? menuOptions.length > 0 : !hideEmptyMenu || options.some((o) => {
      const label = typeof o.label == 'string' ? o.label : (o.labelSearch || o.labelInput || '')
      return filterFn({ label: label, value: String(o.value), data: o }, comboInput)
    }))

  // Merge class names (up to 1 level deep)
  const classNames = useMemo(() => {
    const merged = { ...selectClassNames }
    // Combobox/search: input spans full width + stretches to full control height (cancels the valueContainer's vertical
    // padding) so the whole field is an easy text target, and the text cursor sits on the input, not the control
    if (isTextInput) {
      const m = merged as ClassNames
      m.input = { ...m.input, base: twMerge(m.input?.base,
        'w-full ![grid-template-columns:0_1fr] cursor-text hover:cursor-text '
        + '(-my-input-y -my-[9px]) ([&>input]:!py-input-y [&>input]:!py-[9px])') }
    }
    for (const key in classNamesProp) {
      const value = classNamesProp[key as keyof ClassNames]
      if (typeof value == 'object') {
        // @ts-expect-error
        merged[key] = { ...merged[key] }
        for (const key2 in value) {
          const value2 = value[key2 as keyof typeof value]
          // Joined, not merged, so the default's "( ... )" fallback groups survive until getSelectClassName merges once
          // @ts-expect-error
          merged[key][key2] = [merged[key][key2], value2].filter(Boolean).join(' ')
        }
      } else {
        // @ts-expect-error
        merged[key] = twMerge(merged[key], value)
      }
    }
    return merged
  }, [classNamesProp, isTextInput])

  return (
    <div 
      css={style} 
      class={'mt-2.5 mb-6 min-w-0 contain-inline-size ' + twMerge(`mt-input-before mb-input-after nitro-select ${className || ''}`)}
      // Combobox/search: clicking the (already focused) control reopens the menu after a selection
      onMouseDown={isTextInput ? () => setPickedFromMenu(false) : undefined}>
      <ReactSelect
        /**
         * react-select prop quick reference (https://react-select.com/props#api):
         *   isDisabled={false}
         *   isMulti={false}
         *   isSearchable={true}
         *   options={[{ value: 'chocolate', label: 'Chocolate' }]}
         *   placeholder="Select a color"
         *   value={options.find(o => o.code == state.color)} // to clear you need to set to null, not undefined
         *   isClearable={false}
         *   menuIsOpen={false}
         */
        {...props}
        _nitro={{
          prefix: prefix, mode: mode, showSearchIcon: showSearchIcon ?? isTextInput, maxLines: maxLines, dropdownIcon: dropdownIcon,
          selectedIcon: selectedIcon,
        }}
        key={isTextInput ? name : value as string}
        unstyled={true}
        inputId={id || name}
        id={containerId}
        filterOption={filterOption}
        menuPlacement="auto"
        minMenuHeight={250}
        onChange={!onChange ? undefined : (o) => {
          if (isTextInput) {
            setPickedFromMenu(true) // close the menu after picking an option
            setTyped(null) // show the picked option's label, not the text that was typed to find it
          }
          // An array is returned for multi-select
          type OptionType = IsMulti extends true ? SelectOption[] : SelectedOption
          let value: unknown | unknown[] = []
          let optionCopy = [] as unknown as OptionType

          if (Array.isArray(o)) {
            for (const v of o) {
              const isObject = typeof v == 'object' && v !== null && 'value' in v;
              (optionCopy as OptionType[]).push(isObject ? { ...v } : v);
              (value as unknown[]).push(isObject ? v.value : v)
            }
          } else {
            const isObject = typeof o == 'object' && o !== null && 'value' in o
            value = isObject ? o.value : o
            optionCopy = (isObject ? { ...o } : o) as OptionType
          }

          // Search: remember the pick (the filtered options wont contain it) and reset the parent's search
          if (isSearch) {
            picked.current = Array.isArray(optionCopy) ? null : optionCopy as SelectedOption
            onSearch?.('')
          }

          return onChange(
            { target: { name: name, value: value }},
            optionCopy
          )
        }}
        options={menuOptions}
        // maxLines hides overflow chips, so keep selected options in the menu to make them easy to unselect
        {...(maxLines && !('hideSelectedOptions' in props) ? { hideSelectedOptions: false } : {})}
        value={isTextInput ? (typeof value == 'object' ? value : null) : value}
        // @ts-expect-error
        classNames={useMemo(() => ({
          // Input container
          control: (p) => getSelectClassName({ name: 'control', hasError: !!error, ...p, classNames: classNames }),
          // Clearable: zero right padding (X is padded itself). Dont twMerge: valueContainer keeps optional px-input-x.
          valueContainer: () => getSelectClassName({ name: 'valueContainer', classNames: classNames }),
          input: () => getSelectClassName({ name: 'input', hasError: !!error, classNames: classNames }),
          multiValue: () => getSelectClassName({ name: 'multiValue', classNames: classNames }),
          multiValueLabel: () => '',
          multiValueRemove: () => getSelectClassName({ name: 'multiValueRemove', classNames: classNames }),
          placeholder: () => getSelectClassName({ name: 'placeholder', classNames: classNames }),
          singleValue: (p) => getSelectClassName({ name: 'singleValue', hasError: !!error, isDisabled: p.isDisabled,
            classNames: classNames }),
          // Indicators
          clearIndicator: () => getSelectClassName({ name: 'clearIndicator', classNames: classNames }),
          dropdownIndicator: () => getSelectClassName({ name: 'dropdownIndicator', classNames: classNames }),
          indicatorsContainer: () => getSelectClassName({ name: 'indicatorsContainer', classNames: classNames }),
          indicatorSeparator: () => getSelectClassName({ name: 'indicatorSeparator', classNames: classNames }),
          // Dropmenu
          menu: () => getSelectClassName({ name: 'menu', classNames: classNames }),
          groupHeading: () => getSelectClassName({ name: 'groupHeading', classNames: classNames }),
          noOptionsMessage: () => getSelectClassName({ name: 'noOptionsMessage', classNames: classNames }),
          option: (p) => getSelectClassName({ name: 'option', ...p, classNames: classNames }),
          // Nitro specific
          flag: () => getSelectClassName({ name: 'flag', classNames: classNames }),
        }), [!!error, classNames, props.isClearable, props.isMulti])}
        components={{
          Control,
          SingleValue,
          Option,
          DropdownIndicator,
          ClearIndicator,
          MultiValueLabel,
          MultiValueRemove,
          ValueContainer,
          Menu,
          ...(isTextInput ? { Input: ComboboxInput } : {}),
          ...(hideDropdownIcon ? { IndicatorsContainer: () => null } : {}),
          ...props.components as object,
        }}
        // menuIsOpen={!search ? false : undefined}
        styles={useMemo(() => ({
          menu: (base) => ({
            ...base, 
            minWidth: minMenuWidth,
          }),
          // On mobile, the label will truncate automatically, so we want to
          // override that behaviour.
          multiValueLabel: (base) => ({
            ...base,
            whiteSpace: 'normal',
            overflow: 'visible',
          }),
          control: (base) => ({
            ...base,
            outline: undefined,
            transition: 'none',
          }),
          input: (base) => ({
            ...base,
            visibility: 'inherit', // RS hardcodes to visblr, inherit visibility from  ancestor
          }),
        }), [minMenuWidth])}
        // menuIsOpen={true}
        // isSearchable={false}
        // isClearable={true}
        // isMulti={true}
        // isDisabled={true}
        // maxMenuHeight={200}
        // Combobox: bind the input text to the value (typed text is the value), options are just suggestions
        // Search: the value renders as usual (react-select hides it while theres input text), typing filters via onSearch
        {...(isTextInput ? {
          inputValue: comboInput,
          controlShouldRenderValue: isSearch,
          // A menuIsOpen prop hard-overrides the gate above
          menuIsOpen: 'menuIsOpen' in props ? props.menuIsOpen as boolean | undefined : comboMenuOpen,
          ...(isSearch ? { filterOption: null } : {}), // the parent has already filtered
          onFocus: (e: FocusEvent<HTMLInputElement>) => {
            setFocused(true); setPickedFromMenu(false);
            (props.onFocus as ((e: FocusEvent<HTMLInputElement>) => void) | undefined)?.(e)
          },
          onBlur: (e: FocusEvent<HTMLInputElement>) => {
            setFocused(false)
            // Combobox state is authoritative once focus leaves, search keeps the typed text for the next focus
            if (isCombobox || clearSearch) { setTyped(null); if (isSearch) onSearch?.('') }
            const onBlur = props.onBlur as ((e: FocusEvent<HTMLInputElement>) => void) | undefined
            onBlur?.(e)
          },
          onInputChange: (v: string, meta: { action: string }) => {
            if (meta.action !== 'input-change') return
            setTyped(v) // urgent, so the character paints without waiting on the parent
            setPickedFromMenu(false) // typing re-opens the menu
            startTransition(() => isSearch
              ? onSearch?.(v)
              : onChange?.({ target: { name: name, value: v } }, null as never))
          },
        } : {})}
      />
      {error && <div class="mt-1.5 text-xs text-danger-foreground nitro-error">{error.detail}</div>}
    </div>
  )
}

function Menu(props: MenuProps) {
  return props.options.length === 0 ? null : <components.Menu {...props} />
}

// Combobox: keep the input visible after selecting (react-select hides it to show a value chip we don't render)
function ComboboxInput(props: InputProps) {
  return <components.Input {...props} isHidden={false} />
}

function Control({ children, ...props }: ControlProps) {
  // const selectedOption = props.getValue()[0]
  const _nitro = (props.selectProps as { _nitro?: { prefix?: React.ReactNode, mode?: 'combobox' } })?._nitro
  return (
    <components.Control {...props}>
      {_nitro?.prefix
        ? <Fragment><span class="relative right-[2px]">{_nitro.prefix}</span>{children}</Fragment>
        : children
      }
    </components.Control>
  )
}

function ValueContainer({ children, ...props}: ValueContainerProps) {
  const maxLines = (props.selectProps as { _nitro?: { maxLines?: number } })?._nitro?.maxLines
  const kids = Array.isArray(children) ? children : [children]
  const chips = kids[0] // array of chips for multi-select, else placeholder/single value

  // No limit (or nothing to limit) renders as normal
  if (!maxLines || !Array.isArray(chips)) {
    return <components.ValueContainer {...props}>{children}</components.ValueContainer>
  }
  return <LimitedValueContainer chips={chips} rest={kids.slice(1)} maxLines={maxLines} {...props} />
}

// maxLines multi-select: fixed upper rows, scrolling last-row chips, "+N" for the rest
function LimitedValueContainer({ chips, rest, maxLines, ...props }:
  Omit<ValueContainerProps, 'children'> & { chips: ReactNode[], rest: ReactNode[], maxLines: number }) {
  const sentinel = useRef<HTMLSpanElement>(null)
  const lastRow = useRef<HTMLDivElement>(null)
  const widthRef = useRef(0)
  const [split, setSplit] = useState<{ upper: number, last: number } | null>(null)

  // Re-measure on width or chip-count changes
  useLayoutEffect(() => {
    const parent = sentinel.current?.parentElement
    if (!parent) return
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width
      if (Math.abs(w - widthRef.current) > 1) { widthRef.current = w; setSplit(null) }
    })
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => setSplit(null), [chips.length])

  // Measure the natural wrap of all tags, keep maxLines rows: rows above the last stay fixed, the last row
  // scrolls, and anything past maxLines rows becomes the "+N" count. Peel last-row chips so "+N" fits
  // (contentRect already excludes padding; clear/X shrinks this via the indicators column).
  useLayoutEffect(() => {
    if (split !== null) return
    const parent = sentinel.current?.parentElement
    if (!parent) return
    const nodes = Array.from(parent.children).slice(0, chips.length) as HTMLElement[]
    if (!nodes.length) return setSplit({ upper: 0, last: 0 })
    const tops = [...new Set(nodes.map((n) => Math.round(n.offsetTop)))].sort((a, b) => a - b)
    const lastTop = tops[Math.min(maxLines, tops.length) - 1] // top of the last visible row
    const upper = nodes.filter((n) => Math.round(n.offsetTop) < lastTop).length
    let last = nodes.filter((n) => Math.round(n.offsetTop) === lastTop).length
    const gap = 4 // gap-1
    const badgeW = 30 // "+N"
    const available = parent.clientWidth - parseFloat(getComputedStyle(parent).paddingLeft)
      - parseFloat(getComputedStyle(parent).paddingRight)
    while (last > 0 && nodes.length - upper - last > 0) {
      const chipsW = nodes.slice(upper, upper + last).reduce((s, n, i) => s + n.offsetWidth + (i ? gap : 0), 0)
      if (chipsW + gap + badgeW <= available) break
      last -= 1
    }
    setSplit({ upper, last })
  }, [split, chips.length, maxLines])

  // Scroll chips toward the input while typing
  useLayoutEffect(() => {
    const el = lastRow.current
    if (el) el.scrollLeft = el.querySelector('input')?.value ? el.scrollWidth : 0
  })

  // Measuring pass: render all tags flat so we can read their rows
  if (split === null) {
    return (
      <components.ValueContainer {...props}>
        {chips}{rest}<span ref={sentinel} style={{ display: 'none' }} />
      </components.ValueContainer>
    )
  }
  const hidden = chips.length - split.upper - split.last
  return (
    <components.ValueContainer {...props}>
      {chips.slice(0, split.upper)}
      <div ref={lastRow} class="w-full min-w-0 flex flex-nowrap items-center gap-1 overflow-hidden [&>*]:shrink-0">
        {chips.slice(split.upper, split.upper + split.last)}
        {hidden > 0 && (
          <span class="self-stretch flex items-center rounded bg-accent text-muted-foreground text-xs px-1.5 whitespace-nowrap">
            +{hidden}
          </span>
        )}
        {rest}
      </div>
      <span ref={sentinel} style={{ display: 'none' }} />
    </components.ValueContainer>
  )
}

function SingleValue({ children, ...props }: SingleValueProps) {
  const selectedOption = props.getValue()[0] as SelectOption
  // @ts-expect-error 
  const flagClassName = props.getClassNames('flag')

  return (  
    <components.SingleValue {...props}>
      { 
        selectedOption?.labelInput
          ? <Fragment>{selectedOption.labelInput}</Fragment>
          : <Fragment>
              {selectedOption?.flag && <span className={flagClassName}>{selectedOption.flag}</span>}
              {selectedOption?.IconLeft}
              {selectedOption?.noTruncate 
                ? children
                : <span class="overflow-hidden text-ellipsis whitespace-nowrap">{children}</span>
              }
            </Fragment>
      }
    </components.SingleValue>
  )
}

function Option(props: OptionProps) {
  const data = props.data as SelectOption
  const _nitro = (props.selectProps as { _nitro?: { selectedIcon?: React.ReactNode } })?._nitro
  // @ts-expect-error
  const flagClassName = props.getClassNames('flag')
  return (
    <components.Option className={data.className} {...props}>
      <span class="flex-auto min-w-0">{data.flag && <span className={flagClassName}>{data.flag}</span>}{data.IconLeft}{props.label}</span>
      {props.isSelected && (
        _nitro?.selectedIcon || <CheckCircleIcon className="flex-shrink-0 size-[22px] text-primary-text -my-1 -mx-0.5" />
      )}
    </components.Option>
  )
}

const DropdownIndicator = (props: DropdownIndicatorProps) => {
  const _nitro = (props.selectProps as { _nitro?: { showSearchIcon?: boolean, dropdownIcon?: React.ReactNode } })?._nitro
  const isSearch = _nitro?.showSearchIcon
  const Icon = isSearch ? SearchIcon : ChevronsUpDownIcon
  return (
    <components.DropdownIndicator {...props}>
      {_nitro?.dropdownIcon || <Icon size={isSearch ? 13 : 15} strokeWidth={isSearch ? 2.4 : undefined} 
        className="text-[#b6b8be] text-input-icon -my-0.5 -mx-[1px]" />}
    </components.DropdownIndicator>
  )
}

const ClearIndicator = (props: ClearIndicatorProps) => {
  return (
    <components.ClearIndicator {...props}>
      <XIcon size={14} />
    </components.ClearIndicator>
  )
}

const MultiValueLabel = (props: MultiValueGenericProps) => {
  const data = props.data as SelectOption
  return <components.MultiValueLabel {...props}>{data.labelInput ?? props.children}</components.MultiValueLabel>
}

const MultiValueRemove = (props: MultiValueRemoveProps) => {
  return (
    <components.MultiValueRemove {...props}>
      <XIcon className="size-[1em] p-[1px]" />
    </components.MultiValueRemove>
  )
}

const filterOption = (option: FilterOptionOption<unknown>, searchText: string) => {
  // Match on labelSearch/labelInput when the label isn't plain text, fixed options always show
  if ((option.data as {fixed?: boolean}).fixed) return true
  const o = option.data as SelectOption
  const labelSearch = o.labelSearch || o.labelInput
  return filterFn(labelSearch ? { ...option, label: labelSearch } : option, searchText)
}

const selectClassNames = {
  // Based off https://www.jussivirtanen.fi/writing/styling-react-select-with-tailwind
  // Input container
  control: {
    base: 'rounded-md bg-input-bg hover:cursor-pointer text-input-base outline (outline-1 outline-input-w) '
      + '(-outline-offset-1 -outline-offset-input-w) !min-h-0 outline-input-border',
    focus: 'outline-2 -outline-offset-2 outline-input-border-focus',
    error: 'outline-danger',
    disabled: 'cursor-not-allowed bg-input-disabled-bg',
  },
  valueContainer: 'gap-1 (py-[9px] px-[12px] py-input-y px-input-x)', // dont twMerge (input-x is optional)
  // Input container objects
  input: {
    base: 'text-input',
    error: 'text-danger-foreground',
  },
  multiValue: 'bg-primary text-white rounded items-center pl-2 pr-1.5 gap-1.5',
  multiValueLabel: 'text-xs',
  multiValueRemove: 'border border-black/10 bg-clip-content bg-white rounded-md text-black hover:bg-red-50', // fixed colours, sits on the primary chip
  placeholder: 'text-input-placeholder truncate',
  singleValue: {
    base: 'text-input !overflow-visible min-w-0 flex items-center',
    error: 'text-danger-foreground',
    disabled: 'text-input-disabled',
  },
  // Icon indicators
  clearIndicator: 'text-muted-foreground p-1 rounded-md hover:bg-danger/10 hover:text-danger-foreground ml-[-0.8em]',
  dropdownIndicator: 'p-1 hover:bg-accent text-muted-foreground rounded-md hover:text-foreground',
  indicatorsContainer: 'p-1 pl-0 pr-2 gap-1 relative', // relative so the hitbox goes over the control
  indicatorSeparator: 'py-0.5 before:content-[""] before:block before:bg-input-separator before:w-px before:h-full',
  // Dropdown menu
  menu: 'mt-1.5 border border-dropdown-ul-border bg-surface rounded-md text-input-base overflow-hidden shadow-dropdown-ul',
  groupHeading: 'ml-3 mt-2 mb-1 text-muted-foreground text-input-base',
  noOptionsMessage: 'm-1 text-muted-foreground p-2 bg-muted border border-dashed border-border rounded-sm',
  option: {
    base: 'relative px-3 py-2 !flex items-center gap-2 cursor-default',
    hover: 'bg-muted',
    selected: '!bg-accent text-dropdown-selected-foreground',
  },
  // Nitro specific
  flag: 'align-middle text-[1.2em] leading-[1em] mr-1.5 flex-shrink-0',
} as const

type ClassNames = {
  // Input container
  control?: { base?: string, focus?: string, error?: string, disabled?: string }
  valueContainer?: string
  // Input container objects
  input?: { base?: string, error?: string, disabled?: string }
  multiValue?: string
  multiValueLabel?: string
  multiValueRemove?: string
  placeholder?: string
  singleValue?: { base?: string, error?: string, disabled?: string }
  // Icon indicators
  clearIndicator?: string
  dropdownIndicator?: string
  indicatorsContainer?: string
  indicatorSeparator?: string
  // Dropdown menu
  menu?: string
  groupHeading?: string
  noOptionsMessage?: string
  option?: { base?: string, hover?: string, selected?: string }
  // Nitro specific
  flag?: string
}

export function getSelectClassName({ 
  name, isFocused, isSelected, isDisabled, hasError, usePrefixes, classNames, 
}: GetSelectClassName) {
  // Returns a class list that conditionally includes hover/focus modifier classes, or uses CSS modifiers, e.g. hover:, focus:
  // @ts-expect-error
  const obj = classNames?.[name] || selectClassNames[name]
  let output = obj?.base
  
  if (typeof obj == 'string' && obj.includes('(')) return obj.replaceAll(/\(|\)/g, '') // no modifiers & still has group wrappers
  else if (typeof obj == 'string') return obj // no modifiers

  if (usePrefixes) {
    if (obj.focus) output += ' ' + obj.focus.split(' ').map((part: string) => `focus:${part}`).join(' ')
    if (obj.hover) output += ' ' + obj.hover.split(' ').map((part: string) => `hover:${part}`).join(' ')
  } else {
    if (obj.focus && isFocused) output += ` ${obj.focus}`
    if (obj.hover && isFocused) output += ` ${obj.hover}`
  }
  if (obj.error && hasError) output += ` ${obj.error}`
  if (obj.selected && isSelected) output += ` ${obj.selected}`
  if (obj.disabled && isDisabled) output += ` ${obj.disabled}`

  return twMerge(output)
}

const style = css`
  /*
  todo: add these as tailwind classes

  &.rs-medium {
    .rs__control {
      padding: 9px 13px;
      font-size: 13px;
      font-weight: 400;
      min-height: 0;
    }
    .rs__menu {
      .rs__option {
        font-size: 0.85rem;
      }
    }
  }
  &.rs-small {
    .rs__control {
      padding: 5px 13px;
      font-size: 12.5px;
      font-weight: 400;
      min-height: 0;
    }
    .rs__menu {
      .rs__option {
        font-size: 0.8rem;
      }
    }
  } */

`