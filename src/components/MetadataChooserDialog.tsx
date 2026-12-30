import { List } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog'
import { Button } from './ui/button'
import { ScrollArea } from './ui/scroll-area'
import type { Metadata } from '@/model/Metadata'
import type { ScanResult } from '@/lib/scanner'

// Records scanned before source tracking existed have no provider name;
// fall back to the host the metadata came from rather than showing ().
export const metadataSourceLabel = (entry: ScanResult['metadatas'][number]) => {
  if (entry.sourceProvider) {
    return entry.sourceProvider
  }
  try {
    return new URL(entry.metadata.url ?? '').hostname || 'unknown source'
  } catch {
    return 'unknown source'
  }
}

type FieldKey = keyof Metadata

const formatDate = (value: unknown) =>
  typeof value === 'number' && value > 0
    ? new Date(value).toISOString().slice(0, 10)
    : ''

const fields: {
  key: FieldKey
  label: string
  format: (metadata: Metadata) => string
}[] = [
  { key: 'title', label: 'Title', format: (m) => m.title ?? '' },
  {
    key: 'releaseDate',
    label: 'Release date',
    format: (m) => formatDate(m.releaseDate),
  },
  {
    key: 'runTime',
    label: 'Runtime (min)',
    format: (m) => (m.runTime ? `${m.runTime}` : ''),
  },
  { key: 'maker', label: 'Maker', format: (m) => m.maker ?? '' },
  { key: 'label', label: 'Label', format: (m) => m.label ?? '' },
  { key: 'series', label: 'Series', format: (m) => m.series ?? '' },
  { key: 'director', label: 'Director', format: (m) => m.director ?? '' },
  {
    key: 'genres',
    label: 'Genres',
    format: (m) => m.genres?.join(', ') ?? '',
  },
  {
    key: 'actors',
    label: 'Actors',
    format: (m) => m.actors?.map((a) => a.jpName).join(', ') ?? '',
  },
  {
    key: 'rating',
    label: 'Rating',
    format: (m) => (m.rating ? `${m.rating}` : ''),
  },
  {
    key: 'votes',
    label: 'Votes',
    format: (m) => (m.votes ? `${m.votes}` : ''),
  },
  { key: 'contentId', label: 'Content Id', format: (m) => m.contentId ?? '' },
  {
    key: 'description',
    label: 'Description',
    format: (m) => m.description?.slice(0, 120) ?? '',
  },
  { key: 'cover', label: 'Cover', format: (m) => m.cover ?? '' },
  {
    key: 'screenshots',
    label: 'Screenshots',
    format: (m) => (m.screenshots?.length ? `${m.screenshots.length}` : ''),
  },
  { key: 'trailer', label: 'Trailer', format: (m) => m.trailer ?? '' },
]

const sameValue = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export const MetadataChooserDialog = ({
  data,
  onSubmit,
}: {
  data: ScanResult
  onSubmit: (metadata: Metadata) => void
}) => {
  const sources = data.metadatas
  // Only offer fields at least one source (or the merged record) fills.
  const visibleFields = useMemo(
    () =>
      fields.filter(
        (field) =>
          sources.some((s) => field.format(s.metadata)) ||
          field.format(data.currentMetadata),
      ),
    [sources, data.currentMetadata],
  )
  // Start from the source each current value appears to have come from,
  // so opening the dialog shows the state the file is already in.
  const [picks, setPicks] = useState<Partial<Record<FieldKey, number>>>(() => {
    const initial: Partial<Record<FieldKey, number>> = {}
    for (const field of fields) {
      const match = sources.findIndex((s) =>
        sameValue(s.metadata[field.key], data.currentMetadata[field.key]),
      )
      initial[field.key] = match === -1 ? 0 : match
    }
    return initial
  })

  const pickAll = (sourceIdx: number) => {
    setPicks(Object.fromEntries(fields.map((field) => [field.key, sourceIdx])))
  }

  const assemble = () => {
    const assembled: Metadata = {}
    for (const field of fields) {
      const source = sources[picks[field.key] ?? 0] as
        | ScanResult['metadatas'][number]
        | undefined
      if (!source) {
        continue
      }
      const value = source.metadata[field.key]
      if (value !== undefined && value !== '') {
        ;(assembled as Record<string, unknown>)[field.key] = value
      }
    }
    return assembled
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <List />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Select Metadata by field</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] min-w-0">
          <table className="w-full table-fixed border-collapse text-sm">
            <colgroup>
              <col className="w-28" />
              {sources.map((_, idx) => (
                <col key={idx} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="border p-2 text-left align-bottom">Field</th>
                {sources.map((source, idx) => (
                  <th key={idx} className="border p-2 text-left align-bottom">
                    <div>{source.metadata.id}</div>
                    <div className="text-xs font-normal text-muted-foreground">
                      ({metadataSourceLabel(source)})
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="mt-1 h-6 cursor-pointer px-2 text-xs"
                      onClick={() => pickAll(idx)}
                    >
                      Use all
                    </Button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleFields.map((field) => (
                <tr key={field.key}>
                  <td className="border p-2 font-medium">{field.label}</td>
                  {sources.map((source, idx) => {
                    const value = field.format(source.metadata)
                    const picked = (picks[field.key] ?? 0) === idx
                    return (
                      <td
                        key={idx}
                        className={`border p-0 ${picked ? 'bg-primary/15' : ''}`}
                      >
                        <button
                          type="button"
                          disabled={!value}
                          className="block h-full w-full cursor-pointer px-2 py-2 text-left disabled:cursor-default disabled:opacity-40"
                          onClick={() =>
                            setPicks((current) => ({
                              ...current,
                              [field.key]: idx,
                            }))
                          }
                        >
                          {field.key === 'cover' && value ? (
                            <img
                              src={value}
                              alt=""
                              className="h-12 max-w-full object-contain"
                            />
                          ) : (
                            <span className="break-words [overflow-wrap:anywhere]">
                              {value || '—'}
                            </span>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button onClick={() => onSubmit(assemble())}>Save</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
