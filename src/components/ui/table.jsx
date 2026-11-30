import * as React from "react"

import { cn } from "@/lib/utils"
import { ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react"

function Table({
  className,
  ...props
}) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full caption-bottom border-separate border-spacing-0 text-[13.5px] text-sy-text", className)}
        {...props} />
    </div>
  );
}

function TableHeader({
  className,
  ...props
}) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_th]:border-b [&_th]:border-sy-line", className)}
      {...props} />
  );
}

function TableBody({
  className,
  ...props
}) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child>td]:border-b-0", className)}
      {...props} />
  );
}

function TableFooter({
  className,
  ...props
}) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("font-semibold [&_td]:border-t [&_td]:border-sy-line", className)}
      {...props} />
  );
}

function TableRow({
  className,
  ...props
}) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "transition-colors duration-150 hover:bg-sy-well has-aria-expanded:bg-sy-well data-[state=selected]:bg-sy-well",
        className
      )}
      {...props} />
  );
}

function TableHead({
  className,
  ...props
}) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-3 py-2.5 text-start align-middle text-[12px] [html[lang=ar]_&]:text-[14px] font-semibold whitespace-nowrap text-sy-muted [&:has([role=checkbox])]:pe-0",
        className
      )}
      {...props} />
  );
}

function TableCell({
  className,
  ...props
}) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "border-b border-sy-line p-3 align-middle whitespace-nowrap [&:has([role=checkbox])]:pe-0",
        className
      )}
      {...props} />
  );
}

function TableCaption({
  className,
  ...props
}) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-muted", className)}
      {...props} />
  );
}

/**
 * A clickable table header that drives a single sort value.
 * Clicking cycles: (not this col) -> ascValue -> descValue -> ascValue ...
 */
// eslint-disable-next-line no-unused-vars
function SortableTableHead({ children, sortKey, currentSort, ascValue, descValue, onSort, className, ...props }) {
  const isAsc = currentSort === ascValue;
  const isDesc = currentSort === descValue;
  const next = isAsc ? descValue : ascValue;
  const Icon = isAsc ? ArrowUp : isDesc ? ArrowDown : ChevronsUpDown;
  return (
    <TableHead className={className} {...props}>
      <button
        type="button"
        onClick={() => onSort(next)}
        className={`inline-flex items-center gap-1.5 bg-transparent border-0 cursor-pointer font-semibold hover:text-sy-text ${isAsc || isDesc ? 'text-sy-text' : 'text-inherit'}`}
      >
        {children}
        <Icon className={`h-3.5 w-3.5 ${isAsc || isDesc ? 'text-sy-text' : 'text-sy-muted'}`} />
      </button>
    </TableHead>
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  SortableTableHead,
  TableRow,
  TableCell,
  TableCaption,
}
