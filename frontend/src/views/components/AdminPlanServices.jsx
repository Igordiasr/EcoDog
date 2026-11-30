import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createDashboardApi } from '../../api/dashboard-api';
import { Modal } from './Modal';
import './AdminPlanServices.css';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const display = value => typeof value === 'string' && value.trim() ? value : 'Não informado';
const emptyDraft = () => ({ nome: '', categoria: 'CRECHE', frequencia: '', valor: '' });

export function AdminPlanServices({ session }) {
    const [state, setState] = useState({ loading: true, services: [], error: '' });
    const [retry, setRetry] = useState(0);
    const [search, setSearch] = useState('');
    const [draft, setDraft] = useState(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const api = createDashboardApi(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session?.token);

    useEffect(() => {
        const controller = new AbortController();
        setState({ loading: true, services: [], error: '' });
        if (!session?.token || session.profile !== 'admin') {
            setState({ loading: false, services: [], error: 'Sessão administrativa necessária para consultar os serviços.' });
            return () => controller.abort();
        }
        const client = createDashboardApi(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session.token);
        client.services(controller.signal)
            .then(services => { if (!controller.signal.aborted) setState({ loading: false, services, error: '' }); })
            .catch(() => { if (!controller.signal.aborted) setState({ loading: false, services: [], error: 'Não foi possível consultar os serviços. Tente novamente.' }); });
        return () => controller.abort();
    }, [session?.token, session?.profile, retry]);

    const open = service => {
        setError('');
        setDraft(service ? { id: service.idServico, nome: service.nome || '', categoria: service.categoria || '', frequencia: service.frequencia || '', valor: service.valor == null ? '' : String(service.valor) } : emptyDraft());
    };
    const close = () => { if (!busy) { setDraft(null); setError(''); } };
    const save = async event => {
        event.preventDefault();
        event.stopPropagation();
        if (!draft.nome.trim() || !/^[1-7]$/.test(draft.frequencia) || draft.valor === '' || !Number.isFinite(Number(draft.valor)) || Number(draft.valor) < 0) {
            setError('Informe o nome, uma frequência de 1 a 7 dias por semana e um valor válido.');
            return;
        }
        setBusy(true); setError(''); setMessage('');
        try {
            const body = { nome: draft.nome.trim(), categoria: draft.categoria, modalidade: 'PLANO', frequencia: draft.frequencia, valor: Number(draft.valor) };
            await api.savePlan(draft.id === undefined ? { ...body, status: true } : body, draft.id);
            setDraft(null);
            setMessage(draft.id === undefined ? 'Plano criado com sucesso.' : 'Plano atualizado com sucesso.');
            setRetry(value => value + 1);
        } catch (err) { setError(err.message || 'Não foi possível salvar o plano. Tente novamente.'); }
        finally { setBusy(false); }
    };
    const toggle = async service => {
        setBusy(true); setError(''); setMessage('');
        try {
            await api.setPlanStatus(service.idServico, !service.status);
            setState(current => ({ ...current, services: current.services.map(item => item.idServico === service.idServico ? { ...item, status: !service.status } : item) }));
            setMessage(`${service.modalidade === 'PLANO' ? 'Plano' : 'Serviço'} ${!service.status ? 'ativado' : 'desativado'} com sucesso.`);
        } catch (err) { setError(err.message || 'Não foi possível alterar a situação do serviço.'); }
        finally { setBusy(false); }
    };
    const filtered = state.services.filter(service => [service.nome, service.categoria, service.modalidade].some(value => typeof value === 'string' && value.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))));
    return <section className="admin-services" aria-label="Serviços cadastrados">
        <div className="admin-services-tools"><div><h2>Serviços cadastrados</h2><p>A consulta inclui todas as modalidades, inclusive serviços que não são planos.</p></div><label><span className="sr-only">Buscar serviços</span><input type="search" placeholder="Buscar por nome, categoria ou modalidade" value={search} onChange={event => setSearch(event.target.value)} /></label><button type="button" className="management-button management-primary" disabled={busy || !session?.token || session.profile !== 'admin'} onClick={() => open(null)}>Criar plano</button></div>
        {message && <p className="admin-services-feedback" role="status">{message}</p>}
        {error && !draft && <p className="admin-services-error" role="alert">{error}</p>}
        {state.loading ? <p className="admin-services-message" role="status">Carregando serviços…</p> : state.error ? <div className="admin-services-message" role="alert"><p>{state.error}</p><button type="button" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></div> : !filtered.length ? <p className="admin-services-message">{search.trim() ? 'Nenhum serviço encontrado para esta busca.' : 'Nenhum serviço cadastrado.'}</p> : <div className="admin-services-table"><table><thead><tr><th scope="col">Nome</th><th scope="col">Categoria</th><th scope="col">Modalidade</th><th scope="col">Frequência</th><th scope="col">Valor</th><th scope="col">Situação</th><th scope="col">Ações</th></tr></thead><tbody>{filtered.map(service => <tr key={service.idServico}><td data-label="Nome">{display(service.nome)}</td><td data-label="Categoria">{display(service.categoria)}</td><td data-label="Modalidade">{display(service.modalidade)}</td><td data-label="Frequência">{display(service.frequencia)}</td><td data-label="Valor">{typeof service.valor === 'number' && Number.isFinite(service.valor) && service.valor >= 0 ? money.format(service.valor) : 'Não informado'}</td><td data-label="Situação">{(service.modalidade === 'PLANO' || ['HOTEL', 'DAYUSE'].includes(service.categoria)) && typeof service.status === 'boolean' ? <label className="plan-switch"><input type="checkbox" role="switch" aria-label={`Ativar ${service.modalidade === 'PLANO' ? 'plano' : 'serviço'} ${service.nome}`} checked={service.status} disabled={busy} onChange={() => void toggle(service)}/><span className="plan-switch-track" aria-hidden="true"/><span>{service.status ? 'Ativo' : 'Inativo'}</span></label> : <span className={`admin-service-status ${service.status === true ? 'is-active' : ''}`}>{service.status === true ? 'Ativo' : service.status === false ? 'Inativo' : 'Não informada'}</span>}</td><td data-label="Ações">{service.modalidade === 'PLANO' ? <button type="button" className="plan-edit" disabled={busy} aria-label={`Editar plano ${service.nome}`} onClick={() => open(service)}>Editar</button> : '—'}</td></tr>)}</tbody></table></div>}
        {!state.loading && !state.error && <p className="admin-services-count">Mostrando {filtered.length} de {state.services.length} {state.services.length === 1 ? 'serviço' : 'serviços'}.</p>}
        {draft && createPortal(<Modal title={draft.id === undefined ? 'Criar plano' : 'Editar plano'} onClose={close}><form className="dialog-content management-dialog plan-form" onSubmit={save}><h2>{draft.id === undefined ? 'Criar plano' : 'Editar plano'}</h2><p>Preencha as informações do plano.</p><label className="management-field">Nome do plano<input className="design-input" required maxLength={100} value={draft.nome} disabled={busy} onChange={event => setDraft({ ...draft, nome: event.target.value })}/></label><label className="management-field">Categoria<select className="design-input" required value={draft.categoria} disabled={busy} onChange={event => setDraft({ ...draft, categoria: event.target.value })}><option value="CRECHE">Creche</option><option value="HOTEL">Hotel</option><option value="DAYUSE">Day use</option>{draft.categoria === 'INATIVOS' && <option value="INATIVOS">Inativos</option>}</select></label><label className="management-field">Frequência (dias por semana)<input className="design-input" type="number" required min="1" max="7" step="1" value={draft.frequencia} disabled={busy} onChange={event => setDraft({ ...draft, frequencia: event.target.value })}/></label><label className="management-field">Valor (R$)<input className="design-input" type="number" required min="0" max="9999999999.99" step="0.01" value={draft.valor} disabled={busy} onChange={event => setDraft({ ...draft, valor: event.target.value })}/></label>{error && <p className="admin-services-error" role="alert">{error}</p>}<div className="management-actions"><button type="button" className="management-button" disabled={busy} onClick={close}>Cancelar</button><button type="submit" className="management-button management-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar plano'}</button></div></form></Modal>, document.body)}
    </section>;
}
