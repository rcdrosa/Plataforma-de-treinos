"use client";

import { formatGalleryCivilDate } from "../../app/achievement-gallery.mjs";
import { AchievementEmblem, AchievementEmblemCollection, type AchievementEmblemModel } from "./AchievementEmblem";
import { SpecialAchievementBlobImage } from "./SpecialAchievementBlobImage";

type GalleryItem = { id:string; label:string; earnedAt?:string; earnedAtLabel?:string | null };
type GalleryMonth = { id:string; label:string | null; completed:boolean; count:number; required:number };
type GalleryCard = {
  id:string;
  definitionId:string;
  name:string;
  description:string;
  status:"earned" | "progress" | "future" | "waiting";
  statusLabel:string;
  currentLabel:string | null;
  nextLabel:string | null;
  detailLabel?:string;
  breakLabel?:string;
  restartLabel?:string;
  periodLabel?:string;
  progressPercent:number;
  earnedItems:GalleryItem[];
  futureItems:GalleryItem[];
  months?:GalleryMonth[];
  emblems:AchievementEmblemModel[];
};

export type AchievementGalleryModel =
  | { visible:false; state:"hidden" }
  | { visible:true; state:"inactive"; practitionerId:string; message:string; specialAchievements:SpecialGalleryItem[] }
  | { visible:true; state:"error"; practitionerId:string; message:string; specialAchievements:SpecialGalleryItem[] }
  | {
      visible:true;
      state:"active";
      practitionerId:string;
      activationDate:string;
      evaluationDate:string;
      earnedCount:number;
      firstEarnedAt:string | null;
      specialAchievements:SpecialGalleryItem[];
      sections:Array<{ id:string; title:string; cards:GalleryCard[] }>;
    };

type SpecialGalleryItem={id:string;name:string;edition:string;description:string;grantedCivilDate:string;grantedCivilDateLabel:string|null;imageBlob:Blob};

function SpecialAchievementSection({items}:{items:SpecialGalleryItem[]}) {
  if(!items.length)return null;
  return <section className="achievement-gallery-section achievement-gallery-special" aria-labelledby="achievement-section-special"><header><h2 id="achievement-section-special">Conquistas especiais</h2><span>{items.length}</span></header><div className="achievement-gallery-grid">{items.map(item=><article className="achievement-gallery-card is-earned" key={item.id}><header><SpecialAchievementBlobImage blob={item.imageBlob} alt={`Emblema de ${item.name} — ${item.edition}`} sizes="96px"/><div><h3>{item.name}</h3><p>{item.description}</p></div><strong className="achievement-gallery-status">Concedida pelo Mestre</strong></header><div className="achievement-gallery-details"><small>Edição {item.edition}</small><time dateTime={item.grantedCivilDate}>{item.grantedCivilDateLabel}</time></div></article>)}</div></section>;
}

function GalleryCardView({ card }:{ card:GalleryCard }) {
  const earnedEmblems=card.emblems.filter(item=>item.visualState==="earned");
  const primaryEmblem=earnedEmblems.at(-1);
  return (
    <article className={`achievement-gallery-card is-${card.status}`} title={card.description}>
      <header>
        {primaryEmblem?<AchievementEmblem emblem={primaryEmblem} size="thumb"/>:<span className="achievement-gallery-source-pending" aria-label="Ainda não conquistada">◇</span>}
        <div><h3>{card.name}</h3><p>{card.description}</p></div>
        <strong className="achievement-gallery-status">{card.statusLabel}</strong>
      </header>
      {card.status === "waiting" ? (
        <p className="achievement-gallery-waiting">Esta conquista já está catalogada, mas ainda aguarda a fonte técnica necessária para calcular o progresso.</p>
      ) : <>
        <div className="achievement-gallery-progress-copy">
          <span>{card.currentLabel}</span>
          {card.nextLabel && <small>Próximo: {card.nextLabel}</small>}
        </div>
        <div className="achievement-gallery-progress" role="progressbar" aria-label={`Progresso de ${card.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={card.progressPercent}>
          <span style={{ width:`${card.progressPercent}%` }} />
        </div>
        {(card.detailLabel || card.breakLabel || card.restartLabel || card.periodLabel) && <div className="achievement-gallery-details">
          {card.detailLabel && <small>{card.detailLabel}</small>}
          {card.breakLabel && <small>{card.breakLabel}</small>}
          {card.restartLabel && <small>{card.restartLabel}</small>}
          {card.periodLabel && <small>{card.periodLabel}</small>}
        </div>}
        {card.months && card.months.length > 0 && <div className="achievement-gallery-months" aria-label="Meses da edição">
          {card.months.map(month => <span className={month.completed ? "complete" : ""} key={month.id}><b>{month.label}</b><small>{month.count}/{month.required} treinos</small></span>)}
        </div>}
        {card.earnedItems.length > 0 && <div className="achievement-gallery-earned">
          <small>Marcos conquistados</small>
          <ul>{card.earnedItems.map(item => <li key={item.id}><span>{item.label}</span>{item.earnedAt && <time dateTime={item.earnedAt}>{item.earnedAtLabel}</time>}</li>)}</ul>
        </div>}
        {card.futureItems.length > 0 && <div className="achievement-gallery-future">
          <small>Marcos futuros</small>
          <div>{card.futureItems.map(item => <span key={item.id}>{item.label}</span>)}</div>
        </div>}
        <AchievementEmblemCollection emblems={earnedEmblems} label="Emblemas conquistados" />
      </>}
    </article>
  );
}

export function PractitionerAchievementGallery({ model }:{ model:AchievementGalleryModel }) {
  if (!model.visible) return null;
  if (model.state === "inactive" || model.state === "error") return (
    <section className="achievement-gallery-view achievement-gallery-inactive" aria-labelledby="achievement-gallery-title">
      <header><p className="eyebrow">CONQUISTAS</p><h1 id="achievement-gallery-title">Galeria de Conquistas</h1></header>
      <SpecialAchievementSection items={model.specialAchievements}/>
      <div><span aria-hidden="true">◇</span><h2>{model.state === "inactive" ? "Galeria ainda não ativada" : "Galeria temporariamente indisponível"}</h2><p>{model.message}</p></div>
    </section>
  );
  return (
    <section className="achievement-gallery-view" aria-labelledby="achievement-gallery-title">
      <header className="achievement-gallery-heading">
        <div><p className="eyebrow">TRAJETÓRIA DO PRATICANTE</p><h1 id="achievement-gallery-title">Galeria de Conquistas</h1><p>Uma leitura dos marcos registrados e do caminho até as próximas conquistas.</p></div>
        <div className="achievement-gallery-summary"><strong>{model.earnedCount}</strong><small>{model.earnedCount === 1 ? "marco conquistado" : "marcos conquistados"}</small>{model.firstEarnedAt && <span>Primeiro em {formatGalleryCivilDate(model.firstEarnedAt)}</span>}</div>
      </header>
      <SpecialAchievementSection items={model.specialAchievements}/>
      {model.sections.filter(section => section.cards.length > 0).map(section => (
        <section className="achievement-gallery-section" key={section.id} aria-labelledby={`achievement-section-${section.id}`}>
          <header><h2 id={`achievement-section-${section.id}`}>{section.title}</h2><span>{section.cards.length}</span></header>
          <div className="achievement-gallery-grid">{section.cards.map(card => <GalleryCardView card={card} key={card.id} />)}</div>
        </section>
      ))}
    </section>
  );
}
