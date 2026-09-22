"use client";
/* eslint-disable @next/next/no-img-element -- PNGs oficiais versionados devem ser exibidos sem transformação */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { MASTER_AVATARS, COUNSELOR_AVATARS } from "../../app/team-avatar-catalog.mjs";
import { AVATAR_CLASSES, AVATAR_GENDERS, AVATAR_SEASON, AVATAR_STAGES, avatarAssetPath, avatarChromaticVariables } from "../../app/avatar-catalog.mjs";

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
  return createPortal(<div className="avatar-preview-backdrop" onClick={event => { if (event.target === event.currentTarget) { event.stopPropagation(); onClose(); } }}><section className="avatar-preview-modal chromatic-preview" style={avatarChromaticVariables(avatar.classId) as CSSProperties} role="dialog" aria-modal="true" aria-label={avatar.label}><button ref={closeButton} type="button" className="modal-close" aria-label="Fechar ampliação" onClick={onClose}>×</button><span className="avatar-preview-art"><img src={avatar.path} alt={avatar.label} /></span><strong>{avatar.label}</strong></section></div>, document.body);
}

export function AvatarLibrary() {
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [gender, setGender] = useState("");
  const [stage, setStage] = useState("");
  const [selected, setSelected] = useState<SelectedAvatar>(null);
  const closePreview = useCallback(() => setSelected(null), []);
  const classes = useMemo(() => {
    const key = search.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return AVATAR_CLASSES.filter(item => (!classId || item.id === classId) && (!key || item.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes(key)) && (!gender || item.genders.includes(gender)));
  }, [classId, gender, search]);
  const stages = stage ? AVATAR_STAGES.filter(item => String(item.id) === stage) : AVATAR_STAGES;
  const clear = () => { setSearch(""); setClassId(""); setGender(""); setStage(""); };
  return <div className="avatar-admin-gallery">
    <section className="team-avatar-gallery" aria-label="Avatares do Mestre"><h3>Avatares do Mestre</h3><p>Personagens fixos, sem progressão por nível.</p><div>{MASTER_AVATARS.map(item=><button type="button" key={item.id} aria-label={`Visualizar avatar ${item.label} do Mestre`} onClick={()=>setSelected({path:item.path,label:`Mestre: ${item.label}`,classId:""})}><img src={item.path} alt=""/><strong>{item.label}</strong></button>)}</div></section>
    <section className="team-avatar-gallery" aria-label="Avatares dos Conselheiros"><h3>Avatares dos Conselheiros</h3><p>Personagens fixos, sem progressão por nível.</p><div>{COUNSELOR_AVATARS.map(item=><button type="button" key={item.id} aria-label={`Visualizar avatar ${item.label} dos Conselheiros`} onClick={()=>setSelected({path:item.path,label:`Conselheiro: ${item.label}`,classId:""})}><img src={item.path} alt=""/><strong>{item.label}</strong></button>)}</div></section>
    <h3 className="practitioner-avatar-heading">Avatares dos Praticantes</h3>
    <header className="avatar-gallery-intro"><div><p className="eyebrow">COLEÇÃO OFICIAL COMPLETA</p><h3>Biblioteca de Avatares</h3><strong>{AVATAR_SEASON.name}</strong><p>{AVATAR_SEASON.theme}. Cinco estágios visuais acompanham os níveis 1 a 35 sem alterar a progressão ou o XP excedente.</p></div><div className="avatar-gallery-stats"><span><b>{AVATAR_CLASSES.length}</b> classes</span><span><b>{AVATAR_STAGES.length}</b> estágios</span><span><b>{AVATAR_SEASON.totalAvatars}</b> avatares</span></div></header>
    <div className="avatar-gallery-toolbar">
      <label>Pesquisar<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Nome da classe" /></label>
      <label>Classe<select value={classId} onChange={event => setClassId(event.target.value)}><option value="">Todas</option>{AVATAR_CLASSES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Gênero<select value={gender} onChange={event => setGender(event.target.value)}><option value="">Todos</option>{AVATAR_GENDERS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Estágio<select value={stage} onChange={event => setStage(event.target.value)}><option value="">Todos</option>{AVATAR_STAGES.map(item => <option key={item.id} value={item.id}>Estágio {item.id} · níveis {item.minLevel}–{item.maxLevel}</option>)}</select></label>
      <button type="button" className="secondary" onClick={clear}>Limpar filtros</button>
    </div>
    {!classes.length && <div className="avatar-gallery-empty"><strong>Nenhum avatar encontrado</strong><small>Revise a pesquisa ou limpe os filtros.</small></div>}
    {classes.map(avatarClass => {const chromaticStyle=avatarChromaticVariables(avatarClass.id) as CSSProperties;return <section className={`avatar-class-gallery ${avatarClass.id}`} key={avatarClass.id}><header><div><small>CLASSE OFICIAL</small><h4>{avatarClass.name}</h4><span className="avatar-class-color"><i>{avatarClass.chromaticIdentity.colors.map(color=><b style={{backgroundColor:color}} key={color}/>)}</i>{avatarClass.chromaticIdentity.label}</span></div><span>{avatarClass.genders.map(id => AVATAR_GENDERS.find(item => item.id === id)?.label).join(" e ")} · coleção completa</span></header><div className="avatar-stage-grid">{stages.map(item => <article className="avatar-stage-card" key={item.id}><div className={`avatar-stage-pair genders-${avatarClass.genders.length}`}>{avatarClass.genders.map(genderId => { const genderMeta=AVATAR_GENDERS.find(candidate => candidate.id === genderId)!; const path=avatarAssetPath({classId:avatarClass.id,gender:genderId,stage:item.id})!; const label=`${avatarClass.name}, ${genderMeta.label.toLocaleLowerCase("pt-BR")}, estágio ${item.id}`; return <button type="button" className="avatar-gallery-preview chromatic-library" style={chromaticStyle} key={genderId} onClick={() => setSelected({path,label,classId:avatarClass.id})}><img src={path} alt={label} /><small>{genderMeta.label}</small></button>})}</div><footer><b>Estágio {item.id}</b><small>Níveis {item.minLevel}–{item.maxLevel}</small></footer></article>)}</div></section>})}
    {selected && <AvatarPreview avatar={selected} onClose={closePreview} />}
  </div>;
}
