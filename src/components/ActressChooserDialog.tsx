import { RefreshCw, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { queryOptions, useQuery } from '@tanstack/react-query'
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
import { Label } from './ui/label'
import { Combobox } from './ComboBox'
import type { Actor } from '@/model/Actor'
import { fetchActressFn, refreshActressImageFn } from '@/server/actress'

const actressQuery = (query: string) =>
  queryOptions({
    queryKey: ['actresses', query],
    queryFn: ({ queryKey }) => fetchActressFn({ data: queryKey[1] }),
  })

export const ActressChooserDialog = ({
  onSubmit,
}: {
  onSubmit: (actress: Actor) => void
}) => {
  const [selected, setSelected] = useState<Actor>()
  const [refreshing, setRefreshing] = useState(false)
  const [state, setState] = useState('')
  const { data } = useQuery(actressQuery(state))
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="cursor-pointer" type="button" variant="ghost">
          <Search />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-full w-fit sm:min-w-2xl">
        <DialogHeader>
          <DialogTitle>Select Actress</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <Label>Actress</Label>
          <Combobox
            className="w-full max"
            items={(data ?? []).map((actress) => ({
              value: actress.jpName,
              label: `${actress.enName} - ${actress.jpName} (${actress.aliases?.filter((a) => a !== actress.jpName).join(', ')})`,
            }))}
            onSelect={(value) =>
              setSelected(data?.find((d) => d.jpName === value))
            }
            onSearchChange={setState}
            value={selected?.jpName ?? ''}
          />
          {selected?.thumbnail && <img src={selected.thumbnail} />}
          {selected && (
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true)
                try {
                  const updated = await refreshActressImageFn({
                    data: {
                      jpName: selected.jpName,
                      enName: selected.enName,
                    },
                  })
                  if (updated?.thumbnail) {
                    setSelected(updated)
                    toast.success('Actress image updated in jvThumbs.csv')
                  } else {
                    toast.error('No provider returned an image')
                  }
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Image lookup failed',
                  )
                } finally {
                  setRefreshing(false)
                }
              }}
            >
              <RefreshCw />
              {refreshing ? 'Looking up…' : 'Look up new image'}
            </Button>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              type="button"
              disabled={!selected}
              onClick={() => onSubmit(selected!)}
            >
              Save
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
