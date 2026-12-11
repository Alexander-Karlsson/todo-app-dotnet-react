import type { TodoFilter } from '../model'

const OPTIONS: { value: TodoFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
]

type TodoFiltersProps = {
  value: TodoFilter
  counts: Record<TodoFilter, number>
  onChange: (value: TodoFilter) => void
}

export function TodoFilters({ value, counts, onChange }: TodoFiltersProps) {
  return (
    <div className="filters" role="group" aria-label="Filter tasks">
      {OPTIONS.map((option) => {
        const count = counts[option.value]
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            className={selected ? 'filter selected' : 'filter'}
            aria-pressed={selected}
            aria-label={`${option.label}, ${count}`}
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            <span className="filter-count">{count}</span>
          </button>
        )
      })}
    </div>
  )
}
