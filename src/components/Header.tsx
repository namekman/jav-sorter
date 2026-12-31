import { Link } from '@tanstack/react-router'

import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { ThemeToggle } from './ThemeToggle'

export default function Header() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <header className="p-4 flex items-center bg-gray-800 text-white shadow-lg">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          aria-label="Open menu"
        >
          <Menu size={24} />
        </button>
        <h1 className="ml-4 text-xl font-semibold">
          <Link to="/">JAV Sorter</Link>
        </h1>
        <div className="ml-auto relative">
          <ThemeToggle />
        </div>
      </header>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-gray-900 text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold">Navigation</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4 overflow-y-auto">
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-3 py-2 hover:bg-gray-800 transition-colors"
          >
            Sorter
          </Link>
          <Link
            to="/library"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-3 py-2 hover:bg-gray-800 transition-colors"
          >
            Sorted library
          </Link>
          <Link
            to="/queue"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-3 py-2 hover:bg-gray-800 transition-colors"
          >
            Queue & history
          </Link>
          <Link
            to="/health"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-3 py-2 hover:bg-gray-800 transition-colors"
          >
            Library health
          </Link>
          <Link
            to="/settings"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-3 py-2 hover:bg-gray-800 transition-colors"
          >
            Settings
          </Link>
        </nav>
      </aside>
    </>
  )
}
