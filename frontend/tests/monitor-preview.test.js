import { expect, it } from 'vitest';
import tl10 from '../src/views/design/TL10.json';
import tl11 from '../src/views/design/TL11.json';
import tl12 from '../src/views/design/TL12.json';
import { monitorPreviewWithoutPetIds } from '../src/views/design/monitor-preview';
import { content } from '../src/views/design/types';

function transform(node) {
    if (typeof node === 'string') return node;
    const clean = monitorPreviewWithoutPetIds(node);
    return { ...clean, children: clean.children?.map(transform) };
}

for (const [screen, design] of [['TL10', tl10], ['TL11', tl11], ['TL12', tl12]]) {
    for (const layout of ['desktop', 'mobile']) {
        it(`remove identificadores ilustrativos de ${screen} em ${layout}`, () => {
            const text = content(transform(design[layout]));
            expect(text).not.toMatch(/\bPet\s*\d/i);
            expect(text).not.toMatch(/identificadores genéricos/i);
            if (screen !== 'TL12') expect(text).toContain('SRD');
        });
    }
}
