/* eslint-disable @typescript-eslint/no-explicit-any */
import { format, isValid, parse } from 'date-fns'
import { formatCaption } from 'react-day-picker'
import { tz as _tz, TZDate } from '@date-fns/tz'
import { getPrefixWidth } from 'nitro-web/util'
import { Button, Calendar, Dropdown, DropdownProps, TimePicker } from 'nitro-web'
import { DayPickerProps } from '../element/calendar'

type Timestamp = null | number
type TimestampArray = null | Timestamp[]
type DropdownRef = {
  setIsActive: (value: boolean) => void
}

type PreFieldDateProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'defaultValue'> & {
  /** field name or path on state (used to match errors), e.g. 'date', 'company.email' **/
  name: string
  /** name is used as the id if not provided */
  id?: string
  /** mode of the date picker */
  mode: 'single' | 'multiple' | 'range' | 'time'
  /** show the time picker for single mode*/
  showTime?: boolean
  /** show separate from and to calendars for range mode, either side can be left empty, e.g. [from, null] */
  showFromTo?: boolean
  /** pattern to use for the date picker */
  pattern?: string
  /** prefix to add to the input */
  prefix?: string
  /** number of months to show in the dropdown */
  numberOfMonths?: number
  /** icon to show in the input */
  Icon?: React.ReactNode
  /** direction of the dropdown */
  dir?: 'bottom-left'|'bottom-right'|'top-left'|'top-right'
  /** Shows an x in place of the icon to clear the value, onChange is called with null */
  isClearable?: boolean
  /** Calendar props */
  DayPickerProps?: DayPickerProps
  /** Dropdown props */
  DropdownProps?: DropdownProps
  /** timezone to use for the date picker */
  tz?: string
  /** Reference timestamp to use for the time picker's date. Precedence order: `referenceTimestamp`, `value`, or today */
  referenceTimestamp?: Timestamp
}

// Discriminated union types based on mode
type FieldDatePropsSingle = PreFieldDateProps & {
  mode: 'single' | 'time'
  defaultValue?: Timestamp
  onChange?: (e: { target: { name: string, value: Timestamp } }) => void
  value?: Timestamp // gracefully handles falsey values
}

type FieldDatePropsMultiple = PreFieldDateProps & {
  mode: 'multiple' | 'range'
  defaultValue?: TimestampArray
  onChange?: (e: { target: { name: string, value: TimestampArray } }) => void
  value?: TimestampArray // gracefully handles falsey values
}

export type FieldDateProps = FieldDatePropsSingle | FieldDatePropsMultiple
const errors: string[] = []

export function FieldDate({
  dir = 'bottom-left',
  Icon,
  isClearable: _isClearable, // used by <Field>, kept off the input
  numberOfMonths,
  onChange: onChangeProp,
  pattern: patternProp,
  prefix = '',
  showFromTo,
  showTime,
  DayPickerProps,
  DropdownProps,
  tz,
  referenceTimestamp,
  ...props
}: FieldDateProps) {
  const [month, setMonth] = useState<number|undefined>()
  const [preventInputValueUpdates, setPreventInputValueUpdates] = useState(false)
  const [prefixWidth, setPrefixWidth] = useState(0)
  const dropdownRef = useRef<DropdownRef>(null)
  const id = props.id || props.name
  const pattern = patternProp || (
    props.mode == 'time' ? 'hh:mmaa' :  `d MMM yyyy${showTime && props.mode == 'single' ? ' hh:mmaa' : ''}`
  )

  // Since value and onChange are optional, we need need to create an internal value state
  const [internalValue, setInternalValue] = useState<Timestamp[]>(() => preInternalValue(props))
  const inputValue = useMemo(() => getInputValue(internalValue), [internalValue])
  const [inputValueSticky, setInputValueSticky] = useState(() => inputValue)
  
  // Update the internal value when the value changes outside of the component
  useEffect(() => {
    const newValue = preInternalValue(props)
    for (let i=0; i<Math.max(internalValue.length, newValue.length); i++) {
      if (internalValue[i] !== newValue[i]) {
        setInternalValue(newValue)
        break
      }
    }
  }, [props.value])
  
  // Only update the sticky input when the input is blurred
  useEffect(() => {
    if (!preventInputValueUpdates) setInputValueSticky(inputValue)
  }, [inputValue, preventInputValueUpdates])

  // Get the prefix content width
  useEffect(() => {
    setPrefixWidth(getPrefixWidth(prefix, 4))
  }, [prefix])

  function preInternalValue(props: FieldDateProps) {
    // Even though we are using types, the value may be different coming from the state, so lets sanitise/parse it.
    // We need to use props.* to get type narrowing.
    switch (props.mode) {
      case 'single':
      case 'time': {
        return [getStringValue(props.value, props.defaultValue)]
      }
      case 'multiple':
      case 'range': {
        const value = props.value ?? props?.defaultValue
        if (!value || !Array.isArray(value)) {
          const error = `FieldDate: ${props.name} value needs to be an array for mode 'multiple' or 'range', received`
          if (value && !errors.includes(error)) { errors.push(error); console.error(error, value) }
          return []
        } else {
          return value.map((timestamp) => {
            return timestamp && isValid(timestamp) ? new Date(timestamp).getTime() : null
          })
        }
      }
    }
  }

  function getStringValue(value?: Timestamp, defaultValue?: Timestamp) {
    const value2 = value ?? defaultValue
    return value2 && isValid(value2) ? new Date(value2).getTime() : null
  }

  function getInputValue(value: Timestamp[]) {
    return value.map(o => date(o, pattern, tz)).join(props.mode == 'range' ? ' - ' : ', ')
  }

  function onChange<T>(value: T) {
    if (props.mode == 'single' && !showTime) dropdownRef.current?.setIsActive(false) // Close the dropdown
    if (onChangeProp) onChangeProp({ target: { name: props.name, value: value as any } }) // type enforced in the parameter
    else setInternalValue(preInternalValue({ ...props, value: value } as FieldDateProps))
  }

  function onFromToChange(index: 0 | 1, value: Timestamp) {
    // Updates one side of the range, and moves the other side along if the dates are out of order
    const range = [internalValue[0] ?? null, internalValue[1] ?? null]
    range[index] = value
    if (range[0] && range[1] && range[0] > range[1]) range[index ? 0 : 1] = value
    onChange<TimestampArray>(range.some(Boolean) ? range : null)
  }

  function getCaptionFormatter(label: string): DayPickerProps['formatters'] {
    // Adds a label before the month, e.g. 'From: December 2026'
    const formatters = DayPickerProps?.formatters
    return {
      ...formatters,
      formatCaption: (...args) => `${label}: ${(formatters?.formatCaption ?? formatCaption)(...args)}`,
    }
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    // Calls onChange (should update state, thus updating the value) with "raw" values
    setInputValueSticky(e.target.value) // keep the sticky input value in sync
    setPreventInputValueUpdates(true)

    // Parse the datestring into timestamps
    let timestamps = e.target.value.split(/-|,/).map(o => {
      return parseDateString(o.trim(), pattern, tz, referenceTimestamp)
    })

    // For range mode we need limit the array to 2
    if (props.mode == 'range' && timestamps.length > 1) timestamps.length = 2

    // From and to always needs two values
    if (props.mode == 'range' && showFromTo) timestamps = [timestamps[0], timestamps[1] ?? null]

    // Swap range dates if needed, an empty to date is allowed for from and to
    const isOpenEnded = showFromTo && !timestamps[1]
    if (props.mode == 'range' && !isOpenEnded && (timestamps[0] || 0) > (timestamps[1] || 0)) timestamps = [timestamps[0], timestamps[0]]

    // Remove/nullify invalid dates
    if (props.mode == 'range') timestamps = timestamps.map(o => o ?? null)
    else if (props.mode == 'multiple') timestamps = timestamps.filter(o => o)

    // Set month for date mode
    if (props.mode != 'time') {
      for (let i=timestamps.length; i--;) {
        if (timestamps[i]) setMonth(timestamps[i] as number)
        break
      }
    }
    
    // Update the value
    if (props.mode == 'single' || props.mode == 'time') onChange(timestamps[0] ?? null)
    else onChange(showFromTo && !timestamps.some(Boolean) ? null : timestamps)
  }

  function onNowClick() {
    // Use the browser's local time and parse it into the timezone
    const [hours, minutes, seconds] = [new Date().getHours(), new Date().getMinutes(), new Date().getSeconds()]
    const nowInTz = parseDateString(`${hours}:${minutes}:${seconds}`, 'HH:mm:ss', tz)
    onChange(nowInTz)
  }
  
  // Common props for the Calendar component
  const commonCalendarProps = { 
    className: 'pt-1 pb-2 px-3', month: month, numberOfMonths: numberOfMonths, preserveTime: !!showTime, tz: tz, ...DayPickerProps,
  }
  
  return (
    <Dropdown
      ref={dropdownRef}
      menuToggles={false}
      // animate={false}
      // menuIsOpen={true}
      minWidth={0}
      dir={dir}
      menuContent={
        <div>
          <div className="flex">
            {
              props.mode == 'single' &&
              <Calendar {...commonCalendarProps} mode="single" value={internalValue[0]} onChange={onChange<Timestamp>} />
            }
            {
              props.mode == 'range' && showFromTo &&
              <div className="flex flex-col sm:flex-row">
                <div>
                  <Calendar {...commonCalendarProps} mode="single" month={internalValue[0] ?? internalValue[1] ?? undefined} 
                    formatters={getCaptionFormatter('From')} value={internalValue[0]} onChange={(value) => onFromToChange(0, value)} />
                </div>
                <div className="border-t sm:border-t-0 sm:border-l border-accent">
                  <Calendar {...commonCalendarProps} mode="single" month={internalValue[1] ?? internalValue[0] ?? undefined} 
                    formatters={getCaptionFormatter('To')} value={internalValue[1]} onChange={(value) => onFromToChange(1, value)} />
                </div>
              </div>
            }
            {
              ((props.mode == 'range' && !showFromTo) || props.mode == 'multiple') &&
              <Calendar {...commonCalendarProps} mode={props.mode} value={internalValue} onChange={onChange<TimestampArray>} />
            }
            {
              (props.mode == 'time' || (!!showTime && props.mode == 'single')) &&
              <TimePicker
                // The `value` needs to be updated before or at the same time as `referenceTimestamp`, otherwise the
                // useffect in the timepicker will use the previous `value`
                value={getStringValue(props.value, props.defaultValue)} 
                onChange={onChange<Timestamp>} 
                className={`border-l border-accent ${props.mode == 'single' ? 'min-h-[0]' : ''}`}
                referenceTimestamp={referenceTimestamp} 
                tz={tz}
                // _data={{ name: props.name }}
              />
            }
          </div>
          {
            props.mode == 'time' && 
            <div className="flex justify-between p-2 border-t border-accent">
              <Button color="secondary" size="xs" onClick={() => onNowClick()}>Now</Button>
              <Button color="primary" size="xs" onClick={() => dropdownRef.current?.setIsActive(false)}>Done</Button>
            </div>
          }
        </div>
      }
      {...DropdownProps}
    > 
      <div className="grid grid-cols-1">
        {Icon}
        {
          prefix && 
          // Similar classNames to the input.tsx:IconWrapper()
          <span className="z-[0] col-start-1 row-start-1 self-center select-none justify-self-start text-input-base ml-[12px] ml-input-x">
            {prefix}
          </span>
        }
        <input
          {...props}
          key={'k' + prefixWidth}
          id={id}
          autoComplete="off" 
          className={(props.className || '')}// + props.className?.includes('is-invalid') ? ' is-invalid' : ''} 
          onChange={onInputChange}
          onBlur={() => setPreventInputValueUpdates(false)}
          style={{ textIndent: prefixWidth + 'px' }}
          type="text"
          value={inputValueSticky} // allways controlled
          defaultValue={undefined}
        />
      </div>
    </Dropdown>
  )
}

/**
 * Parse a date string into a timestamp, optionally, from another timezone
 * @param value - date string to parse
 * @param pattern - date format pattern
 * @param [referenceDate] - required if value doesn't contain a date, e.g. for time only
 * @param [tz] - timezone
 */
function parseDateString(value: string, pattern: string, tz?: string, referenceTimestamp?: Timestamp) {
  const parsedDate = parse(value.trim(), pattern, referenceTimestamp ?? new Date(), tz ? { in: _tz(tz) } : undefined)
  if (!isValid(parsedDate)) return null
  else return parsedDate.getTime()
}

/**
 * Returns a formatted date string
 * @param [value] - timestamp or date
 * @param [format] - e.g. "dd mmmm yy" (https://date-fns.org/v4.1.0/docs/format#)
 * @param [tz] - display in this timezone
 */
export function date(value?: null|number|Date, pattern?: string, tz?: string) {
  if (!value || !isValid(value)) return ''
  return format((tz ? new TZDate(value as number, tz) : value), pattern ?? 'do MMMM')
}
