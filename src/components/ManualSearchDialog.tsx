import { useState } from 'react'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Spinner } from './ui/spinner'
import type { Metadata } from '@/model/Metadata'
import { searchByIdFn } from '@/server/manual-search'

type Candidate = { sourceProvider: string; metadata: Metadata }

/**
 * Manual provider search: enter a product code and see what every
 * provider knows about it, without scanning a file first. To attach a
 * result to a file, open that file's scan and re-search with the code.
 */
export const ManualSearchDialog = () => {
  const [id, setId] = useState('')
  const [results, setResults] = useState<Candidate[] | undefined>(undefined)
  const [searching, setSearching] = useState(false)

  const runSearch = async () => {
    const query = id.trim()
    if (!query) {
      return
    }
    setSearching(true)
    setResults(undefined)
    try {
      const found = (await searchByIdFn({ data: query })) as Candidate[]
      setResults(found)
      if (!found.length) {
        toast.info(`No provider returned metadata for ${query}`)
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Manual search failed',
      )
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="cursor-pointer">
          <Search />
          <span className="hidden min-[480px]:inline">Manual search</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col">
        <DialogHeader>
          <DialogTitle>Search providers by product code</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            className="flex-1"
            placeholder="e.g. ABC-123 or 230ORECZ-501"
            value={id}
            onChange={(e) => setId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void runSearch()
              }
            }}
          />
          <Button
            className="cursor-pointer"
            disabled={searching || !id.trim()}
            onClick={() => void runSearch()}
          >
            {searching ? 'Searching…' : 'Search'}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {searching && <Spinner />}
          {results !== undefined && !searching && (
            <ul className="divide-y">
              {results.map((candidate, idx) => (
                <li key={idx} className="flex gap-3 py-2">
                  {candidate.metadata.cover ? (
                    <img
                      src={candidate.metadata.cover}
                      alt=""
                      className="h-20 w-14 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-14 shrink-0 items-center justify-center rounded bg-muted text-[10px] text-muted-foreground">
                      no cover
                    </div>
                  )}
                  <div className="min-w-0 text-sm">
                    <div className="truncate font-medium">
                      {candidate.metadata.title || '(no title)'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {candidate.sourceProvider}
                      {candidate.metadata.id
                        ? ` · ${candidate.metadata.id}`
                        : ''}
                      {candidate.metadata.releaseDate
                        ? ` · ${candidate.metadata.releaseDate}`
                        : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {results !== undefined && !searching && !results.length && (
            <p className="text-sm text-muted-foreground">
              No results. Check the code and try again.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
