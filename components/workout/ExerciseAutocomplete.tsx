"use client";

import { useMemo, useState } from "react";
import { normalizeExerciseSearch } from "../../features/exercises/rules";
import type { AdminExercise, WorkoutExercise } from "../../types";

function movementPatternLabel(pattern: AdminExercise["movementPattern"]) {
  return pattern || "Sem padrão de movimento";
}

export function ExerciseAutocomplete({
  exercise,
  catalog,
  onNameChange,
  onSelect,
  autoFocus = false,
}: {
  exercise: WorkoutExercise;
  catalog: AdminExercise[];
  onNameChange: (value: string) => void;
  onSelect: (item: AdminExercise) => void;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const query = normalizeExerciseSearch(exercise.name);
  const listId = `exercise-suggestions-${exercise.id}`;
  const suggestions = useMemo(
    () =>
      catalog
        .filter((item) => !query || normalizeExerciseSearch(item.name).includes(query))
        .sort((a, b) => {
          const aName = normalizeExerciseSearch(a.name);
          const bName = normalizeExerciseSearch(b.name);
          return (
            Number(bName.startsWith(query)) -
              Number(aName.startsWith(query)) ||
            a.name.localeCompare(b.name, "pt-BR")
          );
        }),
    [catalog, query],
  );

  function choose(item: AdminExercise) {
    onSelect(item);
    setOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => {
        if (!suggestions.length) return 0;
        const direction = event.key === "ArrowDown" ? 1 : -1;
        return (current + direction + suggestions.length) % suggestions.length;
      });
      return;
    }
    if (event.key === "Enter" && open && suggestions[activeIndex]) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    }
  }

  return (
    <div className="exercise-autocomplete">
      <input
        type="text"
        autoFocus={autoFocus}
        role="combobox"
        aria-label="Exercício"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined
        }
        value={exercise.name}
        placeholder="Digite para buscar um exercício"
        autoComplete="off"
        onFocus={(event) => {
          setOpen(true);
          setActiveIndex(0);
          event.currentTarget.select();
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          onNameChange(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
      />
      <span className="autocomplete-icon" aria-hidden="true">⌕</span>
      {open && (
        <div
          className="exercise-suggestions"
          id={listId}
          role="listbox"
          aria-label="Exercícios encontrados"
        >
          {suggestions.length ? (
            suggestions.map((item, index) => (
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? "active" : ""}
                key={`${item.name}-${index}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(item)}
              >
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.category} · {movementPatternLabel(item.movementPattern)}</small>
                </span>
                <b>{item.prescription}</b>
              </button>
            ))
          ) : (
            <div className="no-exercise-results">
              <strong>Nenhum exercício encontrado</strong>
              <small>Continue digitando ou mantenha este nome como um novo exercício.</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
