interface PaginationResult<T> {
    result?: T[]
    records?: T[]
    list?: T[]
    rows?: T[]
    currentPage?: number | string
    currentSize?: number | string
    totalPage?: number
    totalSize?: number | string
    hasNext?: boolean
    total?: number | string
    totalNum?: number | string
    totalCount?: number
    pages?: number
    pageIndex?: number
    pageSize?: number
    extra?: ExtraInfo
  }


