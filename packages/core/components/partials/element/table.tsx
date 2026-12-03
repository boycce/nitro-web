import { JSX, useState, useCallback, Fragment, useMemo, useEffect } from 'react'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { Checkbox, queryObject, queryString, Spinner, twMerge, LoadingWithDots, LoadingOverlay } from 'nitro-web'
import { useLocation, useNavigate, Link } from 'react-router-dom'

export type TableRowType = 'row' | 'loading' | 'empty' | 'thead'

export interface TableColumn {
  label: string
  value: string
  className?: string
  disableSort?: boolean
  innerClassName?: string
  minWidth?: number
  overflow?: boolean
  rowLinesMax?: number
  /** Use if the value is different from the sortBy */
  sortByValue?: string 
  align?: 'left' | 'center' | 'right'
  isHidden?: boolean 
}

export type TableRow = {
  _id?: string
}
export type TableProps<T> = {
  // todo: put the classnames into a single object
  columns: TableColumn[]
  generateTd: (col: TableColumn, row: T, i: number, isLast: boolean) => JSX.Element | null
  rows: T[]
  // Optional settings
  addOverflowScroll?: boolean
  generateCheckboxActions?: (selectedRowIds: string[], setSelectedRowIds: (selectedRowIds: string[]) => void) => JSX.Element | null
  headerHeightMin?: number
  rowHeightMin?: number
  rowContentHeightMax?: number
  rowLinesMax?: number
  rowSideColor?: (row: T|undefined, type: TableRowType) => { className: string, width: number }
  rowGap?: number
  rowOnClick?: (row: T, e: React.MouseEvent) => void // the event lets a caller tell a field click from a row click
  rowSelectable?: (row: T) => boolean // rows returning false get no checkbox and are skipped by select all
  rowLink?: (row: T) => string
  columnGap?: number
  columnPaddingX?: number
  checkboxSize?: number
  /** Column shown as sorted when the query has no sortBy, the page must sort its rows by it too **/
  defaultSortBy?: string
  /** Custom sort icon, sort is '1' or '-1' **/
  sortIcon?: (sort: string) => React.ReactNode
  // Class names
  className?: string
  scrollContainerClassName?: string
  tableClassName?: string
  rowClassName?: string
  rowClassNameFn?: (row: T, i: number) => string
  columnClassName?: string
  columnClassNameFn?: (col: TableColumn, row: T|undefined, i: number) => string
  columnSelectedClassName?: string
  columnHeaderClassName?: string
  checkboxClassName?: string
  loadingOverlayClassName?: string
  // Loading
  isLoading?:boolean
  loadingMessage?: string
  showLoadingInline?: boolean|JSX.Element
  showLoadingOverlay?: boolean|JSX.Element
}

export function Table<T extends TableRow>({ 
  columns: columnsProp, 
  generateTd,
  rows,
  // Optional settings
  addOverflowScroll,
  checkboxSize=16,
  columnGap=11,
  columnPaddingX=20,
  defaultSortBy='createdAt',
  sortIcon,
  generateCheckboxActions,
  headerHeightMin=40,
  rowContentHeightMax, 
  rowGap=0,
  rowHeightMin=48, 
  rowLinesMax, 
  rowLink,
  rowOnClick,
  rowSelectable,
  rowSideColor,
  // Class names
  className,
  scrollContainerClassName,
  tableClassName,
  rowClassName,
  rowClassNameFn,
  columnClassName,
  columnClassNameFn,
  columnSelectedClassName,
  columnHeaderClassName,
  checkboxClassName,
  loadingOverlayClassName,
  // Loading
  isLoading=false,
  loadingMessage,
  showLoadingInline=false,
  showLoadingOverlay=true,
}: TableProps<T>) {
  const location = useLocation()
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([])
  const _columnClassName = 'table-cell py-1 align-middle text-sm border-y border-border ' +
    'first:border-l last:border-r border-t-0 box-border'
  const [rand] = useState(() => new Date().getTime() + Math.random())

  const rowsToRender = useMemo(() => {
    // 1) Only show the first row when loading inline(content hidden), 2) an empty row when there are no records, or all rows
    return rows.length > 0 ? ((isLoading && showLoadingInline) ? rows.slice(0, 1) : rows) : [{ _id: '' }] as unknown as T[]
  }, [rows, isLoading, showLoadingInline])

  const columns = useMemo(() => {
    const checkboxCol: TableColumn = { value: 'checkbox', label: '', disableSort: true }
    const cols = (generateCheckboxActions ? [checkboxCol, ...columnsProp] : columnsProp).map((col, _i) => ({
      ...col,
      rowLinesMax: typeof col.rowLinesMax != 'undefined' ? col.rowLinesMax : rowLinesMax,
      sortByValue: col.sortByValue || col.value,
      align: col.align || 'left',
      isHidden: col.isHidden ?? false,
    }))
    return cols
  }, [columnsProp])

  const selectableRows = useMemo(() => (rows ?? []).filter(row => !rowSelectable || rowSelectable(row)), [rows, rowSelectable])

  const onSelect = useCallback((idOrAll: string, checked: boolean) => {
    setSelectedRowIds((o) => {
      if (idOrAll == 'all' && checked) return selectableRows.map(row => row._id || '')
      else if (idOrAll == 'all' && !checked) return []
      else if (o.includes(idOrAll) && !checked) return o.filter(id => id != idOrAll)
      else if (!o.includes(idOrAll) && checked) return [...o, idOrAll]
      else return o
    })
  }, [selectedRowIds, selectableRows])
  
  const getAlignClass = useCallback((align: TableColumn['align'], _returnJustify?: boolean) => {
    if (_returnJustify) return align == 'left' ? '' : align == 'center' ? 'justify-center' : 'justify-end'
    else return align == 'left' ? '' : align == 'center' ? 'text-center' : 'text-right'
  }, [])

  // Reset selected rows when the location changes, or the number of rows changed (e.g. when a row is removed)
  useEffect(() => setSelectedRowIds([]), [location.key, (rows ?? []).map(row => row._id || '').join(',')])

  // Drive the header checkbox's indeterminate state when some (but not all) rows are selected
  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>(`input[name="checkbox-all-${rand}"]`)
    if (input) input.indeterminate = selectedRowIds.length > 0 && selectedRowIds.length < selectableRows.length
  }, [selectedRowIds, selectableRows, rand])

  // --- Sorting ---

  const navigate = useNavigate()
  const query = useMemo(() => ({ ...queryObject(location.search) }), [location.search])
  const sortBy = useMemo(() => query.sortBy || defaultSortBy, [query.sortBy, defaultSortBy])
  const sort = useMemo(() => !query.sort && query.sortBy == 'createdAt' ? '-1' : (query.sort || '1'), [query.sort])

  const onSort = useCallback((item: TableColumn) => {
    const queryStr = queryString({ 
      ...query, 
      sort: sortBy == item.sortByValue ? (sort == '1' ? '-1' : '1') : '1',
      sortBy: item.sortByValue,
    })
    navigate(location.pathname + queryStr, { replace: true })
  }, [location.pathname, query, sort, sortBy])

  const getColumnPadding = useCallback((j: number, row: T|undefined, rowType: TableRowType) => {
    const sideColor = j == 0 && rowSideColor ? rowSideColor(row, rowType) : undefined
    // Checkboxes and actions sit tighter to the edge, a side color needs the full padding
    const pl = j == 0 && (columns[j].value != 'checkbox' || sideColor) ? columnPaddingX : columnGap
    const pr = j == columns.length - 1 && columns[j].value != 'actions' ? columnPaddingX : columnGap
    return { pl, pr, sideColor }
  }, [rowSideColor, columnPaddingX, columnGap, columns]) // columns recently added as a dependency, maybe keep an eye on this

  return (
    <div className={className}>
      <div 
        style={{ marginTop: -rowGap, marginBottom: -rowGap }} 
        className={twMerge(addOverflowScroll ? 'overflow-x-auto thin-scrollbar' : '', scrollContainerClassName)}
      >
        <div 
          style={{ borderSpacing: `0 ${rowGap}px` }}
          className={twMerge('table w-full border-separate', showLoadingOverlay ? 'relative' : '', tableClassName)}
        >
          {/* Thead row */}
          <div className="table-row relative">
            {
              columns.map((col, j) => {
                const disableSort = col.disableSort || selectedRowIds.length
                const { pl, pr } = getColumnPadding(j, undefined, 'thead')

                if (col.isHidden) return <Fragment key={j} />
                return (
                  <div
                    key={j}
                    onClick={disableSort ? undefined : () => onSort(col)}
                    style={{ height: headerHeightMin, minWidth: col.minWidth, paddingLeft: pl, paddingRight: pr }}
                    className={twMerge(
                      _columnClassName,
                      'h-auto text-sm font-medium border-t-1',
                      disableSort ? '' : 'cursor-pointer select-none',
                      getAlignClass(col.align),
                      columnClassName,
                      columnHeaderClassName,
                      columnClassNameFn ? columnClassNameFn(col, undefined, j) : '',
                      col.className
                    )}
                  >
                    <div
                      style={{ maxHeight: rowContentHeightMax }}
                      className={twMerge(
                        col.value == 'checkbox' ? 'relative' : getLineClampClassName(col.rowLinesMax),
                        rowContentHeightMax ? 'overflow-hidden' : '',
                        col.overflow ? 'overflow-visible' : '',
                        col.innerClassName
                      )}
                    > 
                      {
                        col.value == 'checkbox'
                          ? <Fragment>
                              <Checkbox 
                                size={checkboxSize}
                                name={`checkbox-all-${rand}`}
                                hitboxPadding={5}
                                checked={selectableRows.length > 0 && selectedRowIds.length === selectableRows.length}
                                className='!m-0 py-[5px]' // py-5 is required for hitbox (restricted to tabel cell height)
                                checkboxClassName={twMerge('border-foreground shadow-[0_1px_2px_0px_#0000001c]', checkboxClassName)}
                                onChange={(e) => onSelect('all', e.target.checked)}
                              />
                              <div 
                                className={`${selectedRowIds.length ? 'block' : 'hidden'} [&>*]:absolute [&>*]:inset-y-0 [&>*]:left-[35px] [&>*]:z-10 whitespace-nowrap`}
                              >
                                {generateCheckboxActions && generateCheckboxActions(selectedRowIds, setSelectedRowIds)}
                              </div>
                            </Fragment>
                          : <span className={twMerge(
                              'flex items-center gap-x-2 transition-opacity',
                              selectedRowIds.length ? 'opacity-0' : '',
                              getAlignClass(col.align, true)
                            )}>
                              <span>{col.label}</span>
                              {
                                (!col.disableSort && sortBy == col.sortByValue) 
                                  ? sortIcon ? sortIcon(sort as string) : (sort == '1' 
                                    ? <ChevronDownIcon class='shrink-0 size-[16px]' /> 
                                    : <ChevronUpIcon class='shrink-0 size-[16px]' />
                                  )
                                  : col.align == 'left' && <div class='size-[16px] shrink-0' /> // prevent layout shift on sort
                              }
                            </span>
                      }
                    </div>
                  </div>
                )
              })
            }
          </div>
          {/* Tbody rows */}
          {
            rowsToRender.map((row: T, i: number) => {
              const isSelected = selectedRowIds.includes(row._id || '')
              const Element = (rowLink ? Link : 'div') as React.ElementType
              const extraProps = rowLink
                ? { to: rowLink(row) }
                : { onClick: rowOnClick ? (e: React.MouseEvent) => rowOnClick(row, e) : undefined }
              return (
                <Element
                  {...extraProps}
                  key={`${row._id}-${i}`}
                  id={`row-${row._id}-${i}`}
                  className={twMerge(
                    `table-row relative ${(rowOnClick || rowLink) ? 'cursor-pointer' : ''} ${isSelected ? 'is-selected' : ''}`,
                    rowClassName,
                    rowClassNameFn ? rowClassNameFn(row, i) : ''
                  )}
                >
                  {columns.map((col, j) => {
                    const rowType = row._id ? 'row' : isLoading ? 'loading' : 'empty'
                    const { pl, pr, sideColor } = getColumnPadding(j, isLoading ? undefined : row, rowType)
                    if (col.isHidden) return <Fragment key={j} />
                    return (
                      <div
                        key={j}
                        style={{ height: rowHeightMin, paddingLeft: pl, paddingRight: pr }}
                        className={twMerge(
                          _columnClassName,
                          getAlignClass(col.align),
                          columnClassName,
                          columnClassNameFn ? columnClassNameFn(col, row, i) : '',
                          col.className,
                          isSelected ? `bg-muted ${columnSelectedClassName||''}` : ''
                        )}
                      >
                        <div 
                          // pl:sideColorPadding was originally here
                          style={{ maxHeight: rowContentHeightMax }} 
                          className={twMerge(
                            rowContentHeightMax ? 'overflow-hidden' : '',
                            col.value == 'checkbox' ? '' : getLineClampClassName(col.rowLinesMax), // clamping clips the checkbox hitbox
                            col.overflow ? 'overflow-visible' : '',
                            col.innerClassName
                          )}
                        >
                          {
                            // Side color
                            sideColor && 
                            <div 
                              className={`absolute top-0 left-0 h-full ${sideColor?.className||''}`} 
                              style={{ width: sideColor.width }}
                            />
                          }
                          {
                            // Rows (content hidden when loading inline)
                            row._id &&
                            <div className={isLoading && showLoadingInline ? 'opacity-0 pointer-events-none' : ''}>
                              {
                                col.value == 'checkbox'
                                  ? (!rowSelectable || rowSelectable(row)) && <Checkbox 
                                      size={checkboxSize} 
                                      name={`checkbox-${row._id}`} 
                                      onChange={(e) => onSelect(row?._id || '', e.target.checked)}
                                      checked={selectedRowIds.includes(row?._id || '')}
                                      onClick={(e) => e.stopPropagation()}
                                      hitboxPadding={5}
                                      className='!m-0 py-[5px]' // py-5 is required for hitbox (restricted to tabel cell height)
                                      checkboxClassName={twMerge('border-foreground shadow-[0_1px_2px_0px_#0000001c]', checkboxClassName)}
                                    />
                                  : generateTd(col, row, i, i == rows.length - 1)
                              }
                            </div>
                          }
                          {
                            // Show "no records" or "loading" text in the first column
                            j == 0 && (!row._id || isLoading) &&
                            <div className={'absolute top-0 h-full flex items-center justify-center gap-3 text-sm text-muted-foreground'}>
                              {
                                (!row._id && !isLoading) ? (
                                  'No records found.' 
                                ) : (!row._id && isLoading && showLoadingInline === true) ? (
                                  <Fragment>
                                    <Spinner className="border-muted-foreground" />
                                    <LoadingWithDots message={loadingMessage} />
                                  </Fragment>
                                ) : (!row._id && isLoading && showLoadingInline) ? (
                                  showLoadingInline
                                ) : null
                              }
                            </div>
                          }
                        </div>
                      </div>
                    )
                  })}
                </Element>
              )
            })
          }
          { 
            (isLoading && showLoadingOverlay === true) 
              ? <LoadingOverlay className={twMerge('m-[1px]', loadingOverlayClassName)} message={loadingMessage} /> 
              : (isLoading && showLoadingOverlay) ? showLoadingOverlay : null
          }
        </div>
      </div>
    </div>
  )
}

function getLineClampClassName(num?: number) {
  // Splayed out for tailwind to pick up we are using the classNames below
  if (num == 1) return 'line-clamp-1'
  else if (num == 2) return 'line-clamp-2'
  else if (num == 3) return 'line-clamp-3'
  else if (num == 4) return 'line-clamp-4'
  else if (num == 5) return 'line-clamp-5'
  else if (num == 6) return 'line-clamp-6'
}
