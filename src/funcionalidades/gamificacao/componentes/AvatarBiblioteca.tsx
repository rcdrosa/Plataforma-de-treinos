"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ADMINISTRADOR_AVATARS, TREINADOR_AVATARS } from "../catalogo-avatares-equipe.mjs";
import { AVATAR_CLASSES, AVATAR_VARIANTES, AVATAR_TEMPORADA, AVATAR_STAGES, avatarAssetPath, avatarChromaticVariables } from "../catalogo-avatares.mjs";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
type SelectedAvatar = { path: string; label: string; classId: string } | null;
function AvatarPreview({ avatar, onClose }: { avatar: NonNullable<SelectedAvatar>; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "Tab") { event.preventDefault(); closeButton.current?.focus({ preventScroll: true }); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); opener.current?.focus({ preventScroll: true }); };
  }, [onClose]);
  return createPortal(<div className="avatar-preview-backdrop" onClick={event => { if (event.target === event.currentTarget) { event.stopPropagation(); onClose(); } }}><section className="avatar-preview-modal chromatic-preview" style={avatarChromaticVariables(avatar.classId) as CSSProperties} role="dialog" aria-modal="true" aria-label={avatar.label}><button ref={closeButton} type="button" className="modal-close" aria-label="Fechar ampliação" onClick={onClose}>×</button><span className="avatar-preview-art"><img src={assetUrl(avatar.path)} alt={avatar.label} /></span><strong>{avatar.label}</strong></section></div>, document.body);
}

export function AvatarBiblioteca() {
  const [search, setSearch] = useState("");
  // Começa numa classe só (aba), para a página não carregar os 70 avatares de uma vez.
  const [classId, setClassId] = useState<string>(AVATAR_CLASSES[0]?.id || "");
  // A2 (LGPD): filtro por Avatar 1/Avatar 2 (variante), sem genero.
  const [variante, setVariante] = useState("");
  const [stage, setStage] = useState("");
  const [selected, setSelected] = useState<SelectedAvatar>(null);
  const closePreview = useCallback(() => setSelected(null), []);
  const classes = useMemo(() => {
    const key = search.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return AVATAR_CLASSES.filter(item => (!classId || item.id === classId) && (!key || item.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes(key)) && (!variante || item.variants.includes(variante)));
  }, [classId, variante, search]);
  const stages = stage ? AVATAR_STAGES.filter(item => String(item.id) === stage) : AVATAR_STAGES;
  const clear = () => { setSearch(""); setClassId(""); setVariante(""); setStage(""); };
  return <div className="avatar-admin-gallery">
    <section className="team-avatar-gallery" aria-label="Avatares do administrador"><h3>Avatares do administrador</h3><p>Imagens fixas, sem mudança por nível.</p><div>{ADMINISTRADOR_AVATARS.map(item=><button type="button" key={item.id} aria-label={`Visualizar avatar ${item.label} do administrador`} onClick={()=>setSelected({path:item.path,label:`Administrador: ${item.label}`,classId:""})}><img src={assetUrl(item.path)} alt="" loading="lazy" decoding="async"/><strong>{item.label}</strong></button>)}</div></section>
    <section className="team-avatar-gallery" aria-label="Avatares dos Treinadores"><h3>Avatares dos Treinadores</h3><p>Imagens fixas, sem mudança por nível.</p><div>{TREINADOR_AVATARS.map(item=><button type="button" key={item.id} aria-label={`Visualizar avatar ${item.label} dos Treinadores`} onClick={()=>setSelected({path:item.path,label:`Treinador: ${item.label}`,classId:""})}><img src={assetUrl(item.path)} alt="" loading="lazy" decoding="async"/><strong>{item.label}</strong></button>)}</div></section>
    <h3 className="practitioner-avatar-heading">Avatares dos Alunos</h3>
    <header className="avatar-gallery-intro"><div><h3 className="gr-pt">Biblioteca de avatares</h3><strong>{AVATAR_TEMPORADA.name}</strong><p>Cinco estágios acompanham os níveis 1 a 35 sem alterar a progressão nem os pontos excedentes.</p></div><div className="avatar-gallery-stats"><span><b>{AVATAR_CLASSES.length}</b> classes</span><span><b>{AVATAR_STAGES.length}</b> estágios</span><span><b>{AVATAR_TEMPORADA.totalAvatars}</b> avatares</span></div></header>
    <div className="gr-chips avatar-class-tabs" role="group" aria-label="Classes">{AVATAR_CLASSES.map(item=><button type="button" key={item.id} className={"gr-chip"+(classId===item.id?" active":"")} aria-pressed={classId===item.id} onClick={()=>setClassId(item.id)}>{item.name}</button>)}<button type="button" className={"gr-chip"+(classId===""?" active":"")} aria-pressed={classId===""} onClick={()=>setClassId("")}>Todas</button></div>
    <div className="avatar-gallery-toolbar">
      <label>Pesquisar<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Nome da classe" /></label>
      <label>Classe<select value={classId} onChange={event => setClassId(event.target.value)}><option value="">Todas</option>{AVATAR_CLASSES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Avatar<select value={variante} onChange={event => setVariante(event.target.value)}><option value="">Todos</option>{AVATAR_VARIANTES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Estágio<select value={stage} onChange={event => setStage(event.target.value)}><option value="">Todos</option>{AVATAR_STAGES.map(item => <option key={item.id} value={item.id}>Estágio {item.id} · níveis {item.minLevel}–{item.maxLevel}</option>)}</select></label>
      <button type="button" className="secondary" onClick={clear}>Limpar filtros</button>
    </div>
    {!classes.length && <div className="avatar-gallery-empty"><strong>Nenhum avatar encontrado</strong><small>Revise a pesquisa ou limpe os filtros.</small></div>}
    {classes.map(avatarClass => {const chromaticStyle=avatarChromaticVariables(avatarClass.id) as CSSProperties;return <section className={`avatar-class-gallery ${avatarClass.id}`} key={avatarClass.id}><header><div><h4>{avatarClass.name}</h4><span className="avatar-class-color"><i>{avatarClass.chromaticIdentity.colors.map(color=><b style={{backgroundColor:color}} key={color}/>)}</i>{avatarClass.chromaticIdentity.label}</span></div><span>{avatarClass.variants.map(id => AVATAR_VARIANTES.find(item => item.id === id)?.label).join(" e ")} · coleção completa</span></header><div className="avatar-stage-grid">{stages.map(item => <article className="avatar-stage-card" key={item.id}><div className={`avatar-stage-pair genders-${avatarClass.variants.length}`}>{avatarClass.variants.map(varianteId => { const varianteMeta=AVATAR_VARIANTES.find(candidate => candidate.id === varianteId)!; const path=avatarAssetPath({classId:avatarClass.id,variant:varianteId,stage:item.id})!; const label=`${avatarClass.name}, ${varianteMeta.label}, estágio ${item.id}`; return <button type="button" className="avatar-gallery-preview chromatic-library" style={chromaticStyle} key={varianteId} onClick={() => setSelected({path,label,classId:avatarClass.id})}><img src={assetUrl(path)} alt={label} loading="lazy" decoding="async" /><small>{varianteMeta.label}</small></button>})}</div><footer><b>Estágio {item.id}</b><small>Níveis {item.minLevel}–{item.maxLevel}</small></footer></article>)}</div></section>})}
    {selected && <AvatarPreview avatar={selected} onClose={closePreview} />}
  </div>;
}
