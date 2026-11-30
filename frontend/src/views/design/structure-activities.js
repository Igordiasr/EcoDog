import bexiga from '../../../images/Atividade - Brincadeira com Bexiga.jpeg';
import bolinha from '../../../images/Atividade - Brincadeira com Bolinha.jpeg';
import boliche from '../../../images/Atividade - Brincadeira Boliche.jpeg';
import { nodes } from './types';

export const structureActivities = [
    { title: 'Brincadeira com bexiga', image: bexiga, description: 'Uma brincadeira cheia de movimento e curiosidade, com bexigas para os aulunos explorarem e se divertirem.' },
    { title: 'Brincadeira com bolinha', image: bolinha, description: 'As bolinhas entram em cena para uma atividade divertida, que convida os aulunos a brincar e gastar energia.' },
    { title: 'Brincadeira de boliche', image: boliche, description: 'Uma maneira diferente de brincar, explorar os obstáculos e aproveitar novos estímulos durante o dia.' },
];

export function structureActivityDesign(root, index) {
    const activity = structureActivities[index];
    const visit = (node) => {
        if (['Vn1fZ', 'h0nNvJ'].includes(node.id || ''))
            return { ...node, children: nodes(node).slice(0, structureActivities.length).map((child, number) => ({ ...child, className: child.className.replace(/(?:^|\s)opacity-\[[^\]]+\]/g, '') + (number === index ? '' : ' opacity-[0.25]') })) };
        return { ...node, children: node.children?.map(child => typeof child === 'string' ? child : visit(child)) };
    };
    const updated = visit(root);
    const children = nodes(updated);
    const heading = children.find(child => ['zNw6H', 'fpx3a'].includes(child.id));
    const controls = children.find(child => ['CE1N1', 'skBkx'].includes(child.id));
    if (!heading || !controls)
        return updated;
    const card = {
        tag: 'div', id: 'structure-activity-card', name: 'Atividade em destaque', className: 'structure-activity-card',
        children: [
            { tag: 'img', id: 'structure-activity-photo', name: activity.title, src: activity.image, decorative: false, className: 'structure-activity-photo' },
            { tag: 'div', id: 'structure-activity-details', name: 'Detalhes da atividade', className: 'structure-activity-details', children: [
                { tag: 'span', name: 'Categoria', className: 'structure-activity-category', children: ['Brincadeiras'] },
                { tag: 'h3', name: 'Nome da atividade', className: 'structure-activity-title', children: [activity.title] },
                { tag: 'p', name: 'Descrição da atividade', className: 'structure-activity-description', children: [activity.description] },
            ] },
        ],
    };
    return { ...updated, children: [{ ...heading, tag: 'h2', children: ['Rotina dos nossos aulunos'] }, card, controls] };
}
