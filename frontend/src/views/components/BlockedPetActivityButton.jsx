import { useState } from 'react';

export function BlockedPetActivityButton({ buttonProps, reason, children }) {
    const [open, setOpen] = useState(false);
    const tooltipId = `${buttonProps['data-design-id']}-availability`;
    return <span className={`pet-activity-blocked${open ? ' is-open' : ''}`} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); event.currentTarget.querySelector('button')?.blur(); } }}>
      <button {...buttonProps} type="button" aria-disabled="true" aria-describedby={tooltipId} onClick={() => setOpen(value => !value)}>{children}</button>
      <span id={tooltipId} role="tooltip" className="pet-activity-tooltip">{reason}</span>
    </span>;
}
