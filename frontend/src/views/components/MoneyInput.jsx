import { moneyBRL, parseMoney } from '../../models/dashboard-model';

export function MoneyInput({ value, onChange, ...props }) {
    return <input {...props} type="text" inputMode="decimal" value={value} onChange={event => onChange(event.target.value)} onBlur={() => {
        const cents = parseMoney(value);
        if (cents !== null) onChange(moneyBRL(cents));
    }}/>;
}
