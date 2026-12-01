import { formatBookingDates } from '../design/booking';
export function BookingDates({ dates, service, removeDate }) {
    const years = new Set(dates.map(date => date.slice(0, 4)));
    return <div className="booking-dates-frame">
      {dates.length ? <div className="tutor-plan-dates booking-dates-list" role="list" aria-label="Datas do agendamento">
        {[...dates].sort().map(date => {
            const [year, month, day] = date.split('-');
            return <span key={date} className={`tutor-plan-date booking-date${removeDate ? ' booking-date-editable' : ''}`} role="listitem">
              <time dateTime={date} aria-label={`${formatBookingDates([date])} de ${year}`}>{Number(day)}/{Number(month)}{years.size > 1 && `/${year}`}</time>
              {removeDate && <button type="button" className="booking-date-remove" aria-label={`Remover ${date} do carrinho`} onClick={() => removeDate(date)}>×</button>}
            </span>;
        })}
      </div> : <span>Nenhuma data selecionada</span>}
      {service && <span> • {service}</span>}
    </div>;
}
