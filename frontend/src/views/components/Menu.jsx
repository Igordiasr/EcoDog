import { useEffect, useRef } from 'react';
import { navigation, screens } from '../screens/catalog';
export function Menu({ current, profile, go, close, logout }) {
    const ref = useRef(null);
    const trigger = useRef(document.activeElement);
    useEffect(() => {
        ref.current?.querySelector('button')?.focus();
        const dismiss = (event) => { if (!ref.current?.contains(event.target))
            close(); };
        document.addEventListener('pointerdown', dismiss);
        const escape = event => { if (event.key === 'Escape') { event.preventDefault(); close(); trigger.current?.focus(); } };
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape); };
    }, []);
    return <nav ref={ref} aria-label="Navegação principal" className="navigation-menu">
    {navigation[profile].map(id => {
            const screen = screens.find(s => s.id === id);
            return <button key={id} type="button" aria-current={current === id ? 'page' : undefined} onClick={() => { close(); go(id); }}>{screen.name}<span aria-hidden="true">{current === id ? '✓' : '›'}</span></button>;
        })}
    {logout && <button type="button" onClick={logout}>Sair</button>}
  </nav>;
}
