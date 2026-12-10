import React from 'react';
import { cn } from '../../lib/utils';

const RadioGroup = React.forwardRef(({ className, value, onValueChange, children, ...props }, ref) => (
  <RadioGroupContext.Provider value={{ value, onValueChange }}>
    <div
      ref={ref}
      className={cn('grid gap-2', className)}
      {...props}
    >
      {children}
    </div>
  </RadioGroupContext.Provider>
));
RadioGroup.displayName = 'RadioGroup';

const RadioGroupContext = React.createContext({ value: '', onValueChange: () => {} });

const RadioItem = React.forwardRef(({ className, value, ...props }, ref) => {
  const { value: groupValue, onValueChange } = React.useContext(RadioGroupContext);
  const checked = value === groupValue;

  return (
    <label
      ref={ref}
      className={cn(
        'flex items-center space-x-3 rounded-full border border-gray-300 px-3 py-2 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-100',
        checked && 'border-primary-600 bg-primary-50',
        className
      )}
      {...props}
    >
      <input
        type="radio"
        name="radio-group"
        checked={checked}
        onChange={() => onValueChange(value)}
        className="h-4 w-4"
      />
      <span className="text-sm text-gray-900 dark:text-gray-100">{value}</span>
    </label>
  );
});
RadioItem.displayName = 'RadioItem';

export { RadioGroup, RadioItem };