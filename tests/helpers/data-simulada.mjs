// Data simulada para os testes (M-20270101-01, item 0): roda a suíte como se hoje fosse outro dia, SEM mexer no relógio do
// Windows. Só faz efeito com a variável TERRA_DATA_TESTE, que nenhum código do site lê. Uso (Git Bash):
//   TERRA_DATA_TESTE=2027-02-01T12:00:00 NODE_OPTIONS="--import ./tests/helpers/data-simulada.mjs" node scripts/local.mjs test:arquivo tests/<arquivo>
// O relógio continua andando, só deslocado, igual no Node, no servidor local e nas páginas do Chrome abertas pelos ajudantes
// (browser.mjs e navegador-nuvem-abas.mjs). Uma janela que o próprio site abre (window.open) fica com a data de verdade.
const RELOGIO = "(ms)=>{if(globalThis.__dataSimulada)return;globalThis.__dataSimulada=true;const R=Date;globalThis.Date=new Proxy(R,{construct:(t,a,n)=>Reflect.construct(t,a.length?a:[R.now()+ms],n===globalThis.Date?t:n),apply:()=>new R(R.now()+ms).toString(),get:(t,k)=>k==='now'?()=>R.now()+ms:Reflect.get(t,k)})}";

// o deslocamento é calculado uma vez; os processos filhos (Vite, cada arquivo de teste) herdam o mesmo
if (process.env.TERRA_DATA_TESTE && !process.env.TERRA_DATA_DESLOCAMENTO) {
  const alvo = Date.parse(process.env.TERRA_DATA_TESTE);
  if (!Number.isFinite(alvo)) throw Error(`TERRA_DATA_TESTE inválida: ${process.env.TERRA_DATA_TESTE}`);
  process.env.TERRA_DATA_DESLOCAMENTO = String(alvo - Date.now());
}
const ms = Number(process.env.TERRA_DATA_DESLOCAMENTO || 0);

/** Script para as páginas do Chrome ("" sem data simulada). Vale uma vez por página, mesmo que duas conexões o registrem. */
export const SCRIPT_DATA_SIMULADA = ms ? `(${RELOGIO})(${ms})` : "";
if (ms) (0, eval)(SCRIPT_DATA_SIMULADA);
