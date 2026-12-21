"use client";
// Planeta Terrinha: carregamento dos arquivos do jogo (planeta girando, barra com o progresso DE VERDADE do download
// e frases divertidas) e o aviso claro quando falta arquivo ou a sessão cai (com "Tentar de novo").
type Carga = { estado: "baixando"; feitos: number; total: number } | { estado: "erro"; mensagem: string } | { estado: "pronto" };

const FRASES = ["Carregando o mapa...", "Acordando os monstros...", "Escondendo os baús...", "Preparando o dado..."];

export function CarregandoKids({ carga, jogadores = [], onTentar, onMenu }: { carga: Carga; jogadores?: string[]; onTentar: () => void; onMenu: () => void }) {
  if (carga.estado === "erro") {
    return (
      <div className="kj-carga" role="alert" data-kids="erro-carga">
        <div>
          <div className="kj-planeta" style={{ animation: "none" }} aria-hidden="true">🪐</div>
          <h1>Não deu para abrir o Planeta Terrinha</h1>
          <p>{carga.mensagem}</p>
          <div className="kj-linha" style={{ justifyContent: "center" }}>
            <button type="button" className="primary" data-kids="tentar-de-novo" onClick={onTentar}>Tentar de novo</button>
            <button type="button" className="secondary" data-menu-botao onClick={onMenu}>← Menu</button>
          </div>
        </div>
      </div>
    );
  }
  const feitos = carga.estado === "baixando" ? carga.feitos : 0, total = carga.estado === "baixando" ? carga.total : 0;
  const fracao = carga.estado === "pronto" ? 1 : total ? Math.min(1, feitos / total) : 0;
  const frase = fracao >= 1 ? "Pronto!" : FRASES[Math.min(FRASES.length - 1, Math.floor(fracao * FRASES.length))];
  return (
    <div className="kj-carga" role="status" data-kids="baixando" data-feitos={feitos} data-total={total}>
      <div>
        <div className="kj-planeta" aria-hidden="true">🪐</div>
        <h1>Planeta Terrinha</h1>
        <div className="kj-barra" role="progressbar" aria-label="Carregando os arquivos do jogo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fracao * 100)}>
          <i style={{ width: `${Math.round(fracao * 100)}%` }} data-kids="barra" />
        </div>
        <div style={{ opacity: 0.85 }} data-kids="frase-carga">{frase} {total ? `(${feitos} de ${total})` : ""}</div>
        {jogadores.length > 0 && <div style={{ opacity: 0.6, marginTop: 6 }}>Jogadores: {jogadores.join(", ")}</div>}
        <button type="button" className="secondary" style={{ marginTop: 18 }} data-menu-botao onClick={onMenu}>← Menu</button>
      </div>
    </div>
  );
}
