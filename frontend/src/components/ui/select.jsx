import React from 'react';
import { cn } from '../../lib/utils';

const Select = React.forwardRef(({ className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('relative inline-flex w-full', className)}
    {...props}
  >
    {children}
  </div>
));
Select.displayName = 'Select';

const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:bg-gray-950 dark:ring-offset-gray-950 dark:focus:ring-primary-400',
      className
    )}
  >
    {children}
    <svg className="h-4 w-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
    </svg>
  </div>
));
SelectTrigger.displayName = 'SelectTrigger';

const SelectValue = ({ placeholder, ...props }) => (
  <span {...props}>{placeholder}</span>
);
SelectValue.displayName = 'SelectValue';

const SelectContent = ({ children, ...props }) => (
  <div
    className="absolute z-50 mt-1 w-full min-w-[8rem] rounded-md border border-gray-200 bg-white p-1 text-base shadow-lg animation-[draft_100ms_ease-out] dark:border-gray-600 dark:bg-gray-950"
    {...props}
  >
    {children}
  </div>
);
SelectContent.displayName = 'SelectContent';

const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'relative flex cursor-default select-none items-center rounded-sm py-1.5 px-2 text-sm outline-none transition-colors hover:bg-gray-100 focus:bg-gray-100 focus:text-gray-900 dark:hover:bg-gray-100 dark:focus:bg-gray-100 dark:focus:text-gray-900',
      className
    )}
    {...props}
  >
    {children}
  </div>
));
SelectItem.displayName = 'SelectItem';

const SelectGroup = ({ children, ...props }) => (
  <ul {...props}>{children}</ul>
);
SelectGroup.displayName = 'SelectGroup';

const SelectLabel = ({ children, ...props }) => (
  <div
    className="block px-2 py-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100"
    {...props}
  >
    {children}
  </div>
);
SelectLabel.displayName = 'SelectLabel';

const SelectSeparator = ({ className, ...props }) => (
  <div
    className={cn('-mx-1 my-1 h-px bg-gray-200 dark:bg-gray-600', className)}
    {...props}
  />
);
SelectSeparator.displayName = 'SelectSeparator';

const SelectRadio = ({ children, ...props }) => (
  <label className="flex items-center justify-between gap-2">
    {children}
  </label>
);
SelectRadio.displayName = 'SelectRadio';

export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
  SelectRadio,
};