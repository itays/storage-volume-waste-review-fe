import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CircleAlertIcon } from "lucide-react"
import { type FormEvent, useId, useRef, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { PlanStatus } from "@/components/waste-review/review-status"
import {
  ApiRequestError,
  savePlan,
  volumesQueryKey,
  withUpdatedVolume,
} from "@/lib/volume-api"
import {
  PLANNED_ACTIONS,
  type PlannedAction,
  plannedActionSchema,
  type Volume,
  type VolumeList,
} from "@/lib/volumes"

const ACTION_DESCRIPTIONS: Record<PlannedAction, string> = {
  Keep: "Leave the volume as it is.",
  Resize: "Shrink the volume or its provisioned performance.",
  "Migrate to gp3": "Move the volume to the gp3 volume type.",
  Delete: "Remove the volume later. Nothing is deleted now.",
}

export function PlanSection({ volume }: { volume: Volume }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState(volume.plannedAction)
  const [missingChoice, setMissingChoice] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string>()
  const saveButtonRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const errorId = `${id}-error`

  const mutation = useMutation({
    mutationFn: (action: PlannedAction | null) => savePlan(volume.id, action),
    onSuccess: (next) => {
      setSelected(next.plannedAction)
      setSavedMessage(
        next.plannedAction
          ? "Plan saved. Nothing changed in AWS."
          : "Plan cleared."
      )
      queryClient.setQueriesData<VolumeList>(
        { queryKey: volumesQueryKey },
        (list) => list && withUpdatedVolume(list, volume, next)
      )
      void queryClient.invalidateQueries({ queryKey: volumesQueryKey })
    },
  })

  const clearing = mutation.isPending && mutation.variables === null
  const saving = mutation.isPending && !clearing
  const saveError = mutation.isError
    ? mutation.error instanceof ApiRequestError
      ? mutation.error.message
      : "The plan could not be saved. Try again."
    : undefined

  function save(action: PlannedAction | null) {
    setSavedMessage(undefined)
    mutation.mutate(action)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (mutation.isPending) return
    if (!selected) setMissingChoice(true)
    else if (selected === "Delete") setConfirmingDelete(true)
    else save(selected)
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
      <h3 id={`${id}-heading`} className="font-medium">
        Planned action
      </h3>
      <PlanStatus action={volume.plannedAction} />
      <p className="text-muted-foreground">
        A plan records what you intend to do. It does not mark the volume
        reviewed and changes nothing in AWS.
      </p>
      {savedMessage && (
        <p role="status" className="text-muted-foreground">
          {savedMessage}
        </p>
      )}
      <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
        <RadioGroup
          aria-labelledby={`${id}-heading`}
          aria-describedby={missingChoice ? errorId : undefined}
          aria-invalid={missingChoice}
          disabled={mutation.isPending}
          value={selected}
          onValueChange={(value) => {
            setSelected(plannedActionSchema.parse(value))
            setMissingChoice(false)
            setSavedMessage(undefined)
            if (mutation.isError) mutation.reset()
          }}
        >
          {PLANNED_ACTIONS.map((action, index) => (
            <FieldLabel key={action}>
              <Field orientation="horizontal">
                <RadioGroupItem
                  value={action}
                  aria-labelledby={`${id}-${index}`}
                  aria-describedby={`${id}-${index}-description`}
                />
                <FieldContent>
                  <FieldTitle id={`${id}-${index}`}>{action}</FieldTitle>
                  <FieldDescription id={`${id}-${index}-description`}>
                    {ACTION_DESCRIPTIONS[action]}
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
        {missingChoice && (
          <FieldError id={errorId}>Choose a planned action.</FieldError>
        )}
        {saveError && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Plan not saved</AlertTitle>
            <AlertDescription>
              {saveError} Your selection is still here.
            </AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            ref={saveButtonRef}
            type="submit"
            variant="outline"
            className="h-10"
            focusableWhenDisabled
            disabled={mutation.isPending}
          >
            {saving ? (
              <>
                <Spinner aria-hidden="true" />
                Saving plan…
              </>
            ) : (
              "Save plan"
            )}
          </Button>
          {volume.plannedAction && (
            <Button
              type="button"
              variant="ghost"
              className="h-10"
              disabled={mutation.isPending}
              onClick={() => save(null)}
            >
              {clearing ? (
                <>
                  <Spinner aria-hidden="true" />
                  Clearing plan…
                </>
              ) : (
                "Clear plan"
              )}
            </Button>
          )}
        </div>
      </form>
      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <AlertDialogContent finalFocus={saveButtonRef}>
          <AlertDialogHeader>
            <AlertDialogTitle>Record Delete as the plan?</AlertDialogTitle>
            <AlertDialogDescription>
              This records your intent only. The volume is not deleted and
              nothing changes in AWS. You can change the plan later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmingDelete(false)
                save("Delete")
              }}
            >
              Record Delete plan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
