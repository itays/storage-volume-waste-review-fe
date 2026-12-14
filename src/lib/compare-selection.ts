export type CompareSelection =
  | readonly []
  | readonly [string]
  | readonly [string, string]

export function toggleCompared(
  selection: CompareSelection,
  id: string
): CompareSelection {
  switch (selection.length) {
    case 0:
      return [id]
    case 1:
      return selection[0] === id ? [] : [selection[0], id]
    case 2: {
      const [first, second] = selection
      if (id === first) return [second]
      if (id === second) return [first]
      return selection
    }
  }
}
