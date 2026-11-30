import { resolvePetPhotoUrl } from '../../api/pet-photo-api';
export function petPhotoDesign(node, fotoUrl, petName) {
    const src = resolvePetPhotoUrl(fotoUrl);
    return {
        ...node,
        tag: src ? 'img' : 'div',
        name: src ? `Foto de ${petName || 'pet'}` : 'Foto do pet não disponível',
        className: (node.className || '').replace(/bg-\[url\([^]*?\)\]/g, '') + ' monitor-pet-photo',
        src: src || undefined,
        decorative: false,
        petPhoto: true,
        children: [],
    };
}
