import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none tracking-[0.01em] transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-secondary-foreground',
        success:
          'border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-300',
        warning:
          'border-amber-600/25 bg-amber-500/10 text-amber-800 dark:border-amber-500/30 dark:text-amber-300',
        danger:
          'border-red-600/25 bg-red-500/10 text-red-700 dark:border-red-500/30 dark:text-red-300',
        info:
          'border-emerald-700/25 bg-emerald-600/10 text-emerald-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300',
        muted: 'border-border bg-muted text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
