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
        className={cn("w-full caption-bottom text-sm", className)}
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
      className={cn("[&_tr]:border-b", className)}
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
      className={cn("[&_tr:last-child]:border-0", className)}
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
      className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)}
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
        "border-b transition-all duration-200 hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:z-10 hover:relative has-aria-expanded:bg-purple-500/10 data-[state=selected]:bg-purple-500/15",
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
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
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
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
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
      className={cn("mt-4 text-sm text-muted-foreground", className)}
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
        className="inline-flex items-center gap-1.5 bg-transparent border-0 cursor-pointer text-inherit font-medium hover:text-[var(--text-primary)]"
      >
        {children}
        <Icon className={`h-3.5 w-3.5 ${isAsc || isDesc ? 'text-[var(--primary)]' : 'text-[var(--text-faint)] opacity-60'}`} />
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
