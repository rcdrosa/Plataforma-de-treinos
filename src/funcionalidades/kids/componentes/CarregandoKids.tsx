"use client";
// Jogo Kids: "Carregando o jogo… N de M" e o aviso claro quando falta arquivo ou a sessão cai (com "Tentar de novo").
type Carga = { estado: "baixando"; feitos: number; total: number } | { estado: "erro"; mensagem: string } | { estado: "pronto" };

export function CarregandoKids({ carga, onTentar, onMenu }: { carga: Carga; onTentar: () => void; onMenu: () => void }) {
  if (carga.estado === "erro") {
    return (
      <div className="kj-cartao kj-centro" role="alert" data-kids="erro-carga">
        <h1>Não deu para abrir o jogo</h1>
        <p>{carga.mensagem}</p>
        <div className="kj-linha">
          <button type="button" className="primary" data-kids="tentar-de-novo" onClick={onTentar}>Tentar de novo</button>
          <button type="button" className="secondary" data-menu-botao onClick={onMenu}>← Menu</button>
        </div>
      </div>
    );
  }
  const feitos = carga.estado === "baixando" ? carga.feitos : 0, total = carga.estado === "baixando" ? carga.total : 0;
  return (
    <div className="kj-cartao kj-centro" role="status" data-kids="baixando">
      <h1>Vila Terra</h1>
      <p>Carregando o jogo… {total ? `${feitos} de ${total}` : ""}</p>
      <progress max={total || 1} value={feitos} />
      <button type="button" className="secondary" data-menu-botao onClick={onMenu}>← Menu</button>
    </div>
  );
}
