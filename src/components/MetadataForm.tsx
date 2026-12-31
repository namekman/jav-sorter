import { useEffect, useState } from 'react'
import { Play, Plus, RefreshCw, Trash } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from './ui/button'
import { ActressChooserDialog } from './ActressChooserDialog'
import type { Media } from '@/model/Media'
import { refreshActressImageFn } from '@/server/actress'
import { useAppForm } from '@/hooks/sort.form'
import { useScanContext } from '@/contexts/ScanContext'

export const MetadataForm = ({ media }: { media: Media }) => {
  const { sort, update, queue } = useScanContext()
  const [refreshingActor, setRefreshingActor] = useState<number | undefined>(
    undefined,
  )
  const form = useAppForm({
    defaultValues: media.currentMetadata,
    onSubmit: () => sort(media.path),
    listeners: {
      onChangeDebounceMs: 1000,
      onChange: ({ formApi }) =>
        update({
          currentMetadata: formApi.state.values,
          path: media.path,
        }),
    },
  })

  useEffect(() => {
    form.reset(media.currentMetadata)
  }, [media.currentMetadata])
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        await form.handleSubmit()
      }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <div className="my-auto min-w-0 flex-1 truncate" title={media.path}>
              {media.path}
            </div>
            <form.AppForm>
              <form.SubscribeButton
                label="Sort"
                isWorking={queue.some(
                  (t) => t.path === media.path && t.type === 'sort',
                )}
              />
            </form.AppForm>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={() =>
                window.open(
                  `/watch?path=${encodeURIComponent(media.path)}`,
                  '_blank',
                  'noopener,noreferrer',
                )
              }
            >
              <Play /> Preview
            </Button>
          </div>
          <div className="flex gap-2">
            <form.AppField name="id">
              {(field) => <field.TextField label="Id" />}
            </form.AppField>
            <form.AppField name="contentId">
              {(field) => <field.TextField label="Content Id" />}
            </form.AppField>
            <form.AppField name="releaseDate">
              {(field) => <field.DateField label="Release" />}
            </form.AppField>
            <form.AppField name="runTime">
              {(field) => <field.TextField label="Runtime" />}
            </form.AppField>
          </div>
          <form.AppField name="title">
            {(field) => <field.TextField label="Title" />}
          </form.AppField>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <form.AppField name="director">
              {(field) => <field.TextField label="Director" />}
            </form.AppField>
            <form.AppField name="series">
              {(field) => <field.TextField label="Series" />}
            </form.AppField>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <form.AppField name="maker">
              {(field) => <field.TextField label="Maker" />}
            </form.AppField>
            <form.AppField name="label">
              {(field) => <field.TextField label="Label" />}
            </form.AppField>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <form.AppField name="rating">
              {(field) => <field.TextField label="Rating" />}
            </form.AppField>
            <form.AppField name="votes">
              {(field) => <field.TextField label="Votes" />}
            </form.AppField>
          </div>
        </div>
        {form.state.values.cover && (
          <img className="mx-auto h-100" src={form.state.values.cover} />
        )}
      </div>
      <form.AppField name="description">
        {(field) => <field.TextField label="Description" />}
      </form.AppField>
      <form.AppField name="genres">
        {(field) => <field.TagListField label="Genres" />}
      </form.AppField>
      <form.AppField name="tags">
        {(field) => <field.TagListField label="Tags" />}
      </form.AppField>
      <form.AppField name="cover">
        {(field) => <field.TextField label="Cover" />}
      </form.AppField>
      <form.AppField name="screenshots">
        {(field) => <field.TagListField label="Screenshots" />}
      </form.AppField>
      <form.AppField name="trailer">
        {(field) => <field.TextField label="Trailer" />}
      </form.AppField>
      <form.Field name="actors" mode="array">
        {(field) => (
          <div className="flex gap-2">
            {field.state.value?.map((actor, idx) => (
              <div
                key={idx}
                className="items-center w-full max-w-[230px] content-center flex flex-col relative p-4"
              >
                <div className="absolute top-3 left-3">
                  <ActressChooserDialog
                    onSubmit={(actress) =>
                      field.setValue((arr) =>
                        arr!.map((v, arrIdx) =>
                          idx === arrIdx ? { ...actress } : v,
                        ),
                      )
                    }
                  />
                </div>
                <div className="absolute top-3 right-3">
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      field.removeValue(idx)
                    }}
                  >
                    <Trash className="cursor-pointer" />
                  </Button>
                </div>
                <div className="w-[calc(100%-45px)]">
                  <form.AppField name={`actors[${idx}].enName`}>
                    {(f) => <f.TextField />}
                  </form.AppField>
                  <form.AppField name={`actors[${idx}].jpName`}>
                    {(f) => <f.TextField />}
                  </form.AppField>
                  <form.AppField name={`actors[${idx}].thumbnail`}>
                    {(f) => <f.TextField />}
                  </form.AppField>
                  {actor.thumbnail && (
                    <div className="items-center flex max-w-[200px] max-h-[200px] overflow-hidden rounded-2xl">
                      <img
                        src={actor.thumbnail}
                        className="h-[200px] object-cover"
                      />
                    </div>
                  )}
                  <Button
                    variant="outline"
                    type="button"
                    className="mt-2 cursor-pointer"
                    disabled={refreshingActor === idx}
                    title="Look up a new image for this actress and save it to jvThumbs.csv"
                    onClick={async () => {
                      setRefreshingActor(idx)
                      try {
                        const updated = await refreshActressImageFn({
                          data: {
                            jpName: actor.jpName,
                            enName: actor.enName,
                          },
                        })
                        if (updated?.thumbnail) {
                          field.setValue((arr) =>
                            arr!.map((v, arrIdx) =>
                              idx === arrIdx
                                ? { ...v, thumbnail: updated.thumbnail }
                                : v,
                            ),
                          )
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
                        setRefreshingActor(undefined)
                      }
                    }}
                  >
                    <RefreshCw />
                    {refreshingActor === idx ? 'Looking up…' : 'New image'}
                  </Button>
                </div>
              </div>
            ))}
            <Button
              className="mt-4"
              type="button"
              onClick={() => field.pushValue({ enName: '', jpName: '' })}
            >
              <Plus />
            </Button>
          </div>
        )}
      </form.Field>
    </form>
  )
}
