import { content, nodes } from './types';

// The prototype uses numbered pets as example identifiers; show only useful details.
export function monitorPreviewWithoutPetIds(node) {
    if (nodes(node).length) return node;
    const text = content(node);
    if (/^Pet \d+ • /i.test(text)) return { ...node, children: [text.replace(/^Pet \d+ • /i, '')] };
    if (/^Pet \d+$/i.test(text)) return { ...node, children: ['Pet sem nome'] };
    if (/^Grupo Pet\d+/i.test(text)) return { ...node, children: [text.replace(/^Grupo Pet(\d+)/i, 'Grupo $1')] };
    if (/^Composição dos grupos ilustrativa\./i.test(text)) return { ...node, children: ['Composição dos grupos ilustrativa. HH:mm e XX Min são campos a preencher.'] };
    return node;
}
