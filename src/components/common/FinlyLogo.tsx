import { cn } from '@/lib/utils'

interface FinlyLogoProps {
  className?: string
  title?: string
}

/**
 * Official Finly brand mark (Fi + lime leaf) converted to vector SVG.
 */
export function FinlyLogo({ className, title = 'Finly' }: FinlyLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label={title}
      className={cn('shrink-0', className)}
    >
      <rect width="100" height="100" rx="23" fill="#02192B" />
      <path
        d="M25 29.5H56.5V38.5H35V47.5H54.5V56H35V72.5H25V29.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M66.2 41.5H73V68.3A4.2 4.2 0 0 1 68.8 72.5H62V45.7A4.2 4.2 0 0 1 66.2 41.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M61.5 37V31C61.5 25.5 66 22.5 72.5 22.5H77.5V27.5C77.5 33.5 73 37 67 37H61.5Z"
        fill="#B2FB38"
      />
    </svg>
  )
}
