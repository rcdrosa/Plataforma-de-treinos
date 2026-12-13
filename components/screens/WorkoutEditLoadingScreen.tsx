"use client";

// Tela 'Carregando treino selecionado…' do criador de treino.
export function WorkoutEditLoadingScreen() {
  return (
    <section className="workout-creator-page page-enter"><div className="workout-creator-content workout-creator-loading" role="status"><p className="eyebrow">CRIADOR DE TREINOS</p><h1>Carregando treino selecionado…</h1></div></section>
  );
}
