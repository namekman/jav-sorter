import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from './ui/button'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'

const options = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] as const

export const ThemeToggle = () => {
  const { theme, setTheme } = useTheme()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative cursor-pointer text-white hover:bg-gray-700 hover:text-white"
          title={`Theme: ${theme ?? 'system'}`}
        >
          <Sun className="h-5 w-5 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute h-5 w-5 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-40 p-1">
        {options.map(({ value, label, Icon }) => (
          <Button
            key={value}
            type="button"
            variant={theme === value ? 'secondary' : 'ghost'}
            className="w-full cursor-pointer justify-start"
            onClick={() => setTheme(value)}
          >
            <Icon className="h-4 w-4" /> {label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
