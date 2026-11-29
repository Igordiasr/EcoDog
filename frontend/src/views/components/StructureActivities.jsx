import { ArrowIcon } from './ArrowIcon';
import { structureActivities } from '../design/structure-activities';

export function StructureActivities({ index, mobile, onNavigate }) {
    const activity = structureActivities[index];
    return <section className={`structure-activities${mobile ? ' structure-activities-mobile' : ''}`} aria-labelledby="structure-activities-title">
        <h2 id="structure-activities-title">Rotina dos nossos aulunos</h2>
        {mobile ? <div className="structure-activity-mobile-content" aria-live="polite">
            <h3>Atividade {index + 1}</h3>
            <p>{activity.category}</p>
            <div className="structure-activity-photo">Foto da atividade</div>
        </div> : <div className="structure-activity-slide" aria-live="polite">
            <div className="structure-activity-photo">Foto da atividade</div>
            <div className="structure-activity-details">
                <span className="structure-activity-category">{activity.category}</span>
                <h3>{activity.title}</h3>
                <p>{activity.description}</p>
            </div>
        </div>}
        <div className="structure-activity-controls">
            <button type="button" aria-label="Atividade anterior" disabled={index === 0} onClick={() => onNavigate('Atividade anterior')}><ArrowIcon direction="left"/></button>
            <div className="structure-activity-indicators" aria-label={`Atividade ${index + 1} de ${structureActivities.length}`}>
                {structureActivities.map((item, number) => <span key={item.category} className={number === index ? 'active' : ''}/>) }
            </div>
            <button type="button" aria-label="Próxima atividade" disabled={index === structureActivities.length - 1} onClick={() => onNavigate('Próxima atividade')}><ArrowIcon direction="right"/></button>
        </div>
    </section>;
}
