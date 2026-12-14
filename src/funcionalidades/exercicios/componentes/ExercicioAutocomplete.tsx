"use client";
import { useMemo, useState } from "react";
import { movimentoPatternLabel, normalizeExercicioSearch } from "../../../compartilhado/utilitarios/utilitarios";
import type { AdminExercicio, ExercicioTreino } from "../../../compartilhado/tipos";

export function ExercicioAutocomplete({ exercicio, catalogo, onNameChange, onSelect, autoFocus = false }: {
  exercicio: ExercicioTreino;
  catalogo: AdminExercicio[];
  onNameChange: (value: string) => void;
  onSelect: (item: AdminExercicio) => void;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const query = normalizeExercicioSearch(exercicio.name);
  const listId = `exercise-suggestions-${exercicio.id}`;
  const suggestions = useMemo(() => catalogo
    .filter((item) => !query || normalizeExercicioSearch(item.name).includes(query))
    .sort((a, b) => {
      const aName = normalizeExercicioSearch(a.name);
      const bName = normalizeExercicioSearch(b.name);
      return Number(bName.startsWith(query)) - Number(aName.startsWith(query)) || a.name.localeCompare(b.name, "pt-BR");
    }), [catalogo, query]);

  function choose(item: AdminExercicio) {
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

  return <div className="exercise-autocomplete">
    <input
      type="text"
      autoFocus={autoFocus}
      role="combobox"
      aria-label="Exercício"
      aria-autocomplete="list"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={open && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
      value={exercicio.name}
      placeholder="Digite para buscar um exercício"
      autoComplete="off"
      onFocus={(event) => { setOpen(true); setActiveIndex(0); event.currentTarget.select(); }}
      onBlur={() => setOpen(false)}
      onChange={(event) => { onNameChange(event.target.value); setOpen(true); setActiveIndex(0); }}
      onKeyDown={handleKeyDown}
    />
    <span className="autocomplete-icon" aria-hidden="true">⌕</span>
    {open && <div className="exercise-suggestions" id={listId} role="listbox" aria-label="Exercícios encontrados">
      {suggestions.length ? suggestions.map((item, index) => <button
        type="button"
        id={`${listId}-${index}`}
        role="option"
        aria-selected={index === activeIndex}
        className={index === activeIndex ? "active" : ""}
        key={`${item.name}-${index}`}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => choose(item)}
      ><span><strong>{item.name}</strong><small>{item.category} · {movimentoPatternLabel(item.movementPattern)}</small></span><b>{item.prescription}</b></button>) : <div className="no-exercise-results"><strong>Nenhum exercício encontrado</strong><small>Continue digitando ou mantenha este nome como um novo exercício.</small></div>}
    </div>}
  </div>;
}
