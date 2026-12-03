import { css } from 'twin.macro'
import { forwardRef, cloneElement } from 'react'
import { getSelectClassName, twMerge } from 'nitro-web'
import { CheckCircleIcon } from '@heroicons/react/24/solid'

export type DropdownOption = { 
  label: string|React.ReactNode,
  onClick?: Function,
  isSelected?: boolean,
  icon?: React.ReactNode,
  iconLeft?: React.ReactNode,
  /** Prevent the dropdown from closing when the option is clicked */
  preventCloseOnClick?: boolean,
  className?: string 
}
export type DropdownProps = {
  allowOverflow?: boolean
  animate?: boolean
  children?: React.ReactNode
  className?: string
  css?: string
  /** The direction of the menu **/
  dir?: 'bottom-left'|'bottom-right'|'top-left'|'top-right'
  options?: DropdownOption[]
  /** Whether the dropdown is hoverable **/
  isHoverable?: boolean
  /** The content to render inside the top of the dropdown **/
  menuContent?: React.ReactNode
  menuClassName?: string
  menuOptionClassName?: string
  /** force open the menu */
  menuIsOpen?: boolean
  menuToggles?: boolean
  /** Custom icon in place of the tick on the selected option **/
  selectedIcon?: React.ReactNode
  /** The minimum width of the menu **/
  minWidth?: number | string
  maxHeight?: number | string
  toggleCallback?: (isActive: boolean) => void
  /** when keeping active when the children clicked **/
  preventCloseOnClickChild?: boolean
}

export const Dropdown = forwardRef(function Dropdown({
  allowOverflow=false,
  animate=true,
  children, 
  className,
  dir='bottom-left', 
  options, 
  isHoverable,
  menuClassName,
  menuOptionClassName,
  menuContent, 
  menuIsOpen, 
  menuToggles=true,
  selectedIcon,
  minWidth,
  maxHeight,
  toggleCallback,
  preventCloseOnClickChild,
}: DropdownProps, ref) {
  // https://letsbuildui.dev/articles/building-a-dropdown-menu-component-with-react-hooks
  isHoverable = isHoverable && !menuIsOpen
  const dropdownRef = useRef<HTMLDivElement|null>(null)
  const [isActive, setIsActive] = useState(!!menuIsOpen)
  const menuStyle = getSelectClassName({ name: 'menu' })
  const [direction, setDirection] = useState<null | 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'>(null)
  const [ready, setReady] = useState(false)

  // Expose the setIsActive function to the parent component
  useImperativeHandle(ref, () => ({ setIsActive }))

  useEffect(() => {
    const pageClick = (event: MouseEvent | FocusEvent) => {
      try {
        // If the active element exists and is clicked outside of the dropdown, toggle the dropdown
        if (dropdownRef.current !== null && !dropdownRef.current.contains(event.target as Node)) {
          setIsActive(!isActive)
        }
      } catch (_e) {
        // Errors throw for contains() when the user clicks off the webpage when open
        setIsActive(!isActive)
      }
    }
    if (isActive && !menuIsOpen) {
      // Wait for the next event loop in the case of mousedown'ing the dropdown, while loosing click focus from a checkbox  
      setTimeout(() => {
        window.addEventListener('mousedown', pageClick)
        window.addEventListener('focus', pageClick, true) // true needed to capture focus events
      }, 0)
    }
    return () => {
      window.removeEventListener('mousedown', pageClick)
      window.removeEventListener('focus', pageClick, true) // true needed to capture focus events
    }
  }, [isActive, dropdownRef])

  useEffect(() => {
    if (toggleCallback) toggleCallback(isActive)
  }, [isActive])

  useEffect(() => {
    setReady(false)
    if (!isActive || !dropdownRef.current) return
    
    const ul = dropdownRef.current.querySelector('ul') as HTMLElement
    if (!ul) return
  
    // Temporarily show the ul for measurement
    const originalMaxHeight = ul.style.maxHeight
    const originalVisibility = ul.style.visibility
    const originalOpacity = ul.style.opacity
    const originalPointerEvents = ul.style.pointerEvents
  
    ul.style.maxHeight = 'none'
    ul.style.visibility = 'hidden'
    ul.style.opacity = '0'
    ul.style.pointerEvents = 'none'
  
    const dropdownHeight = ul.getBoundingClientRect().height
  
    // Revert styles
    ul.style.maxHeight = originalMaxHeight
    ul.style.visibility = originalVisibility
    ul.style.opacity = originalOpacity
    ul.style.pointerEvents = originalPointerEvents
  
    const rect = dropdownRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
  
    const side = dir.endsWith('right') ? 'right' : 'left'
  
    const newDirection = dir.startsWith('bottom')
      ? `${spaceBelow < dropdownHeight && spaceAbove > dropdownHeight ? 'top' : 'bottom'}-${side}`
      : `${spaceAbove < dropdownHeight && spaceBelow > dropdownHeight ? 'bottom' : 'top'}-${side}`
  
    setDirection(newDirection as 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right')
  
    requestAnimationFrame(() => {
      setReady(true)
    })
  }, [isActive, dir])

  function onMouseDown(e: { key: string, preventDefault: Function, target: EventTarget | null }) {
    if (e.key && e.key != 'Enter') return
    if (e.key) e.preventDefault() // Enter on a <button> also fires a native click, cancel to avoid toggling twice

    if (!isHoverable && !menuIsOpen && ((menuToggles || e.key) || !isActive)) {
      if (isActive && preventCloseOnClickChild && dropdownRef.current?.contains(e.target as Node)) return // keep active
      setIsActive(!isActive)
    }
  }

  function onClick(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
  }

  function onItemClick(option: { onClick?: Function, preventCloseOnClick?: boolean }, e: React.MouseEvent) {
    if (option.onClick) option.onClick(e, option)
    if (!menuIsOpen && !option?.preventCloseOnClick) setIsActive(!isActive)
  }

  return (
    <div
      ref={dropdownRef} 
      css={style}
      class={
        `relative is-${direction || dir}` + // until hovered, show the original direction to prevent scrollbars
        (isHoverable ? ' is-hoverable' : '') +
        (isActive ? ' is-active' : '') +
        (!animate ? ' no-animation' : '') +
        (allowOverflow ? ' is-allowOverflow' : '') +
        ' nitro-dropdown' +
        (className ? ` ${className}` : '')
      }
    >
      {
        (Array.isArray(children) ? children : [children]).map((el, key) => {
          const onKeyDown = onMouseDown 
          if (!el.type) throw new Error('Dropdown component requires a valid child element')
          return cloneElement(el, { key, onMouseDown, onKeyDown, onClick })
        })
      }
      <ul
        // Mousedown on non-focusable menu content now focuses the ul instead of escaping to parent link row,
        // so the window 'focus' listener doesn't close the menu early
        tabIndex={-1}
        // Keep mousedown from bubbling to parent row handlers (focus containment is handled by tabIndex above)
        onMouseDown={(e: React.MouseEvent) => e.stopPropagation()}
        onClick={(e: React.MouseEvent) => {
          // Keep menu clicks from reaching parent row click handlers
          e.stopPropagation()
          // Cancel parent <a> row navigation, unless a link INSIDE the menu was clicked
          // (closest() doesn't stop at the ul, so check the matched link is contained within it)
          // Only when there is a parent link, and never for form controls, whose default click toggles e.g. a checkbox
          const target = e.target as HTMLElement
          const link = target.closest('a[href]')
          const hasParentLink = !!e.currentTarget.parentElement?.closest('a[href]')
          const isControl = !!target.closest('input, label, select, textarea')
          if (hasParentLink && !isControl && (!link || !e.currentTarget.contains(link))) e.preventDefault()
        }}
        style={{
          minWidth: minWidth,
          maxHeight: maxHeight,
          ...(maxHeight ? { overflow: 'auto' } : {}),
        }}
        class={twMerge(
          // cursor-default: the menu shouldn't inherit the pointer from a clickable row it happens to sit in
          `${menuStyle} ${ready ? 'is-ready' : ''} absolute invisible opacity-0 select-none outline-none cursor-default `
          + `min-w-full z-[1] ${menuClassName||''}`
        )}
      >
        {menuContent}
        {
          options && options.map((option, i) => {
            const optionStyle = getSelectClassName({ name: 'option', usePrefixes: true, isSelected: option.isSelected })
            return (
              <li 
                key={i} 
                className={twMerge(`${optionStyle} ${option.className} ${menuOptionClassName}`)}
                onClick={(e: React.MouseEvent) => onItemClick(option, e)}
              >
                { !!option.iconLeft && option.iconLeft }
                <span class="flex-auto">{option.label}</span>
                { !!option.icon && option.icon }
                { option.isSelected && (selectedIcon || <CheckCircleIcon className="size-[22px] text-primary-text -my-1 -mx-0.5" />) }
              </li>
            )
          })
        }
      </ul>
    </div>
  )
})

const style = css`
  &>ul {
    transition: transform 0.15s ease, opacity 0.15s ease, visibility 0s 0.15s ease, max-width 0s 0.15s ease, max-height 0s 0.15s ease;
    max-width: 0; // handy if the dropdown ul exceeds the viewport width
    max-height: 0; // handy if the dropdown ul exceeds the viewport height
    pointer-events: none;
  }
  &.is-bottom-right,
  &.is-top-right {
    ul {
      left: auto;
      right: 0;
    }
  }
  &.is-bottom-left,
  &.is-bottom-right {
    &>ul {
      top: 100%;
      transform: translateY(6px);
    }
  }
  &.is-top-left,
  &.is-top-right {
    &>ul {
      bottom: 100%;
      transform: translateY(-10px);
    }
  }
  // active submenu
  &.is-hoverable:hover,
  &:focus,
  &.is-active,
  &>ul>li:hover,
  &>ul>li:focus,
  &>ul>li.is-active {
    &>ul.is-ready {
      opacity: 1;
      visibility: visible;
      transition: transform 0.15s ease, opacity 0.15s ease;
      max-width: 1000px;
      max-height: 1000px;
      pointer-events: auto;
    }
    &.is-allowOverflow > ul {
      overflow: visible;
    }
    &.is-bottom-left > ul,
    &.is-bottom-right > ul {
      transform: translateY(3px) !important;
    }
    &.is-top-left > ul,
    &.is-top-right > ul {
      transform: translateY(-7px) !important;
    }
  }
  // no animation
  &.no-animation {
    &>ul {
      transition: none;
    }
  }
`


