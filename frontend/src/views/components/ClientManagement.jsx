import { useEffect, useMemo, useRef, useState } from 'react';
import { createClientManagementApi } from '../../api/client-management-api';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { parseMoney } from '../../models/dashboard-model';
import './UserManagement.css';
import './ClientManagement.css';

const days = { SEGUNDA: 'Segunda', TERCA: 'Terça', QUARTA: 'Quarta', QUINTA: 'Quinta', SEXTA: 'Sexta' };
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = value => value ? value.split('-').reverse().join('/') : 'Não informado';
const positive = value => { const cents = parseMoney(value); return cents !== null && cents > 0; };
const errorText = error => [error.message, ...Object.values(error.fields || {})].join(' ');

function LinkForm({ api, busy, error, onCancel, onSave }) {
    const [draft, setDraft] = useState({ idTutor: '', idPet: '', idServico: '', valor: '', dataInicio: '', dataFim: '', diasSemana: [] });
    const [options, setOptions] = useState({ tutors: [], plans: [], loading: true, error: '' });
    const [pets, setPets] = useState({ items: [], loading: false, error: '' });
    const [attempt, setAttempt] = useState(0);
    const [petAttempt, setPetAttempt] = useState(0);
    const [validation, setValidation] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        setOptions({ tutors: [], plans: [], loading: true, error: '' });
        Promise.all([api.tutors(controller.signal), api.plans(controller.signal)])
            .then(([tutors, plans]) => { if (!controller.signal.aborted) setOptions({ tutors, plans, loading: false, error: '' }); })
            .catch(err => { if (!controller.signal.aborted) setOptions({ tutors: [], plans: [], loading: false, error: errorText(err) }); });
        return () => controller.abort();
    }, [api, attempt]);
    useEffect(() => {
        const controller = new AbortController();
        if (!draft.idTutor) { setPets({ items: [], loading: false, error: '' }); return () => controller.abort(); }
        setPets({ items: [], loading: true, error: '' });
        api.pets(draft.idTutor, controller.signal)
            .then(items => { if (!controller.signal.aborted) setPets({ items, loading: false, error: '' }); })
            .catch(err => { if (!controller.signal.aborted) setPets({ items: [], loading: false, error: errorText(err) }); });
        return () => controller.abort();
    }, [api, draft.idTutor, petAttempt]);
    const plan = options.plans.find(item => String(item.idServico) === draft.idServico);
    const submit = event => {
        event.preventDefault();
        if (!draft.idTutor || !draft.idPet || !plan || !positive(draft.valor) || !draft.dataInicio || (plan.categoria !== 'CRECHE' && !draft.dataFim) || (draft.dataFim && draft.dataFim < draft.dataInicio)) {
            setValidation('Confira tutor, pet, serviço, valor positivo e datas do contrato.'); return;
        }
        if (plan.categoria === 'CRECHE' && (!Number.isInteger(Number(plan.frequencia)) || draft.diasSemana.length !== Number(plan.frequencia))) {
            setValidation('Selecione a quantidade de dias correspondente à frequência do serviço.'); return;
        }
        setValidation('');
        onSave({ idTutor: draft.idTutor, idPet: draft.idPet, idServico: Number(draft.idServico), valor: parseMoney(draft.valor) / 100, dataInicio: draft.dataInicio, dataFim: draft.dataFim || null, diasSemana: plan.categoria === 'CRECHE' ? draft.diasSemana : [] });
    };
    return <form className="user-form client-form" onSubmit={submit}>
        <h2>Vincular serviço</h2><p>O vínculo gera agendamentos e pode gerar movimentações financeiras.</p>
        {options.loading ? <p role="status">Carregando tutores e serviços…</p> : options.error ? <div role="alert">{options.error} <button type="button" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></div> : <>
            <label>Tutor<select required disabled={busy} value={draft.idTutor} onChange={e => setDraft(d => ({ ...d, idTutor: e.target.value, idPet: '' }))}><option value="">Selecione o tutor</option>{options.tutors.map(t => <option key={t.idTutor} value={t.idTutor}>{t.nome} {t.sobrenome}</option>)}</select></label>
            <label>Pet<select required disabled={busy || !draft.idTutor || pets.loading || !!pets.error} value={draft.idPet} onChange={e => setDraft(d => ({ ...d, idPet: e.target.value }))}><option value="">{pets.loading ? 'Carregando pets…' : 'Selecione o pet'}</option>{pets.items.map(p => <option key={p.idPet} value={p.idPet}>{p.nome}</option>)}</select></label>
            {pets.error && <p role="alert">{pets.error} <button type="button" onClick={() => setPetAttempt(n => n + 1)}>Tentar novamente</button></p>}
            {draft.idTutor && !pets.loading && !pets.error && !pets.items.length && <p>Nenhum pet disponível para este tutor.</p>}
            <label>Serviço<select required disabled={busy} value={draft.idServico} onChange={e => { const selected = options.plans.find(p => String(p.idServico) === e.target.value); setDraft(d => ({ ...d, idServico: e.target.value, valor: selected?.valor == null ? '' : String(selected.valor), diasSemana: [] })); }}><option value="">Selecione o serviço</option>{options.plans.map(p => <option key={p.idServico} value={p.idServico}>{p.nome} — {p.categoria}{p.frequencia ? ` (${p.frequencia})` : ''}</option>)}</select></label>
            {!options.tutors.length && <p>Nenhum tutor disponível.</p>}{!options.plans.length && <p>Nenhum serviço disponível.</p>}
            <label>Valor acordado (R$)<MoneyInput required maxLength={24} disabled={busy} value={draft.valor} onChange={valor => setDraft(d => ({ ...d, valor }))}/></label>
            <label>Data de início<input type="date" required disabled={busy} value={draft.dataInicio} onChange={e => setDraft(d => ({ ...d, dataInicio: e.target.value }))}/></label>
            <label>Data de fim {plan?.categoria === 'CRECHE' && '(opcional)'}<input type="date" required={!!plan && plan.categoria !== 'CRECHE'} min={draft.dataInicio || undefined} disabled={busy} value={draft.dataFim} onChange={e => setDraft(d => ({ ...d, dataFim: e.target.value }))}/></label>
            {plan?.categoria === 'CRECHE' && <fieldset disabled={busy}><legend>Dias da semana (frequência: {plan.frequencia || 'não informada'})</legend><div className="client-days">{Object.entries(days).map(([key, label]) => <label key={key}><input type="checkbox" checked={draft.diasSemana.includes(key)} onChange={e => setDraft(d => ({ ...d, diasSemana: e.target.checked ? [...d.diasSemana, key] : d.diasSemana.filter(day => day !== key) }))}/>{label}</label>)}</div></fieldset>}
        </>}
        {(validation || error) && <p className="user-error" role="alert">{validation || error}</p>}
        <div className="user-form-actions"><button type="button" disabled={busy} onClick={onCancel}>Cancelar</button><button className="user-primary-button" disabled={busy || options.loading || !!options.error || pets.loading} type="submit">{busy ? 'Salvando…' : 'Vincular'}</button></div>
    </form>;
}

export function ClientManagement({ session, header }) {
    const api = useMemo(() => createClientManagementApi(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', session?.token), [session?.token]);
    const allowed = !!session?.token && session.profile === 'admin';
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [reload, setReload] = useState(0);
    const [state, setState] = useState({ items: [], loading: true, error: '', hasNext: false, nextError: '' });
    const [dialog, setDialog] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const lock = useRef(false);
    useEffect(() => { const timer = setTimeout(() => { setPage(0); setQuery(search.trim()); }, 350); return () => clearTimeout(timer); }, [search]);
    useEffect(() => {
        const controller = new AbortController();
        setState({ items: [], loading: true, error: '', hasNext: false, nextError: '' });
        if (!allowed) { setState({ items: [], loading: false, error: 'Sessão administrativa necessária para consultar clientes.', hasNext: false, nextError: '' }); return () => controller.abort(); }
        const loadPage = async () => {
            let items;
            try {
                items = await api.clients(query, page, controller.signal);
                if (controller.signal.aborted) return;
                setState({ items, loading: false, error: '', hasNext: false, nextError: '' });
            } catch (err) {
                if (!controller.signal.aborted) setState({ items: [], loading: false, error: errorText(err), hasNext: false, nextError: '' });
                return;
            }
            if (!items.length) return;
            try {
                const next = await api.clients(query, page + 1, controller.signal);
                if (!controller.signal.aborted) setState(current => ({ ...current, hasNext: next.length > 0 }));
            } catch {
                if (!controller.signal.aborted) setState(current => ({ ...current, nextError: 'Não foi possível verificar se há mais clientes.' }));
            }
        };
        void loadPage();
        return () => controller.abort();
    }, [api, allowed, query, page, reload]);
    const close = () => { if (!lock.current) { setDialog(null); setError(''); } };
    const perform = async (action, success) => {
        if (lock.current) return;
        lock.current = true; setBusy(true); setError(''); setMessage('');
        try { await action(); setDialog(null); setMessage(success); setReload(n => n + 1); }
        catch (err) { setError(errorText(err)); }
        finally { lock.current = false; setBusy(false); }
    };
    return <div className="user-management client-management">
        {header}
        <div className="user-management-content client-content">
            <div className="user-intro client-intro"><h1>Gerenciamento de clientes</h1><span>Consulte pets e contratos vigentes e vincule serviços.</span></div>
            <section className="client-section" aria-label="Clientes">
                <label className="client-search">Pesquisar por pet ou tutor<input type="search" placeholder="Busque pelo nome do pet ou tutor" value={search} onChange={e => setSearch(e.target.value)}/></label>
                <p className="client-search-hint">A pesquisa considera o nome do pet ou do tutor.</p>
                <button type="button" className="user-primary-button client-link-button" disabled={!allowed || busy} onClick={() => { setError(''); setDialog({ type: 'link' }); }}>+ Vincular serviço</button>
                {message && <p role="status" className="client-feedback">{message}</p>}
                {state.loading ? <p className="client-feedback" role="status">Carregando clientes…</p> : state.error ? <div className="client-feedback user-error" role="alert">{state.error} {allowed && <button type="button" onClick={() => setReload(n => n + 1)}>Tentar novamente</button>}</div> : !state.items.length ? <p className="client-feedback">{page ? 'Não há mais resultados.' : query ? 'Nenhum cliente encontrado para esta busca.' : 'Nenhum cliente encontrado.'}</p> : <>
                    <p className="client-count">{state.items.length} {state.items.length === 1 ? 'pet' : 'pets'} nesta página · contratos ativos e vigentes</p>
                    <div className="client-list">{state.items.map(pet => <details className="client-card" key={pet.idPet}>
                        <summary className="client-card-heading">
                            <span className="client-pet-icon"><img src="/design-assets/LHF3z.svg" alt="" /></span>
                            <span className="client-identity"><span className="client-pet-name">{pet.nomePet}</span><span>Tutor: {pet.tutor || 'Não informado'}</span></span>
                            <span className="client-contract-count">{pet.contratos?.length || 0} {pet.contratos?.length === 1 ? 'contrato' : 'contratos'}</span>
                            <span className="client-chevron" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m5 8 5 5 5-5"/></svg></span>
                        </summary>
                        <div className="client-contracts">{!pet.contratos?.length ? <p className="client-no-contracts">Sem contratos vigentes.</p> : pet.contratos.map(contract => <div className="client-contract" key={contract.idContrato}>
                            <div className="client-service"><h3>{contract.servico || 'Serviço não informado'}</h3><span className="client-status">{contract.situacao || 'Não informada'}</span>{contract.modalidade && <span className="client-detail">Modalidade: {contract.modalidade}</span>}</div>
                            <div className="client-conditions"><strong>{contract.valor != null && Number.isFinite(Number(contract.valor)) ? money.format(Number(contract.valor)) : 'Não informado'}</strong><span>{contract.servico === 'CRECHE' ? (contract.diasSemana?.map(day => days[day] || day).join(', ') || 'Dias não informados') : contract.quantidadeDiarias != null ? `${contract.quantidadeDiarias} diárias` : 'Não informado'}</span><span>Período: {date(contract.dataInicio)} — {date(contract.dataFim)}</span></div>
                            <div className="client-actions"><button type="button" disabled={busy} onClick={() => { setError(''); setDialog({ type: 'value', contract, pet, value: String(contract.valor ?? '') }); }}>Editar valor</button><button type="button" disabled={busy} onClick={() => { setError(''); setDialog({ type: 'status', contract, pet, status: contract.situacao || 'ATIVO' }); }}>Alterar situação</button></div>
                        </div>)}</div>
                    </details>)}</div>
                </>}
                {state.nextError && <div className="client-feedback user-error" role="alert">{state.nextError} <button type="button" onClick={() => setReload(n => n + 1)}>Tentar novamente</button></div>}
                {!state.loading && !state.error && (page > 0 || state.hasNext) && <div className="client-pagination">{page > 0 && <button type="button" onClick={() => setPage(n => n - 1)}>Anterior</button>}<span>Página {page + 1}</span>{state.hasNext && <button type="button" onClick={() => setPage(n => n + 1)}>Próxima</button>}</div>}
            </section>
        </div><div className="client-signature">Carinho em cada auventura.</div><footer className="user-management-footer"><span>EcoDog Park</span><span>Carinho em cada auventura.</span></footer>
        {dialog && <Modal title={dialog.type === 'link' ? 'Vincular serviço' : dialog.type === 'value' ? 'Editar valor do contrato' : 'Alterar situação do contrato'} onClose={close}>
            {dialog.type === 'link' ? <LinkForm api={api} busy={busy} error={error} onCancel={close} onSave={body => void perform(() => api.link(body), 'Serviço vinculado com sucesso.')} /> : <form className="user-form client-form" onSubmit={e => { e.preventDefault(); if (dialog.type === 'value' && !positive(dialog.value)) { setError('Informe um valor positivo.'); return; } void perform(() => dialog.type === 'value' ? api.updateValue(dialog.contract.idContrato, parseMoney(dialog.value) / 100) : api.updateStatus(dialog.contract.idContrato, dialog.status), dialog.type === 'value' ? 'Valor atualizado com sucesso.' : 'Situação atualizada com sucesso.'); }}><h2>{dialog.type === 'value' ? 'Editar valor' : 'Alterar situação'}</h2><p>Contrato de {dialog.pet.nomePet} · {dialog.contract.servico}</p>{dialog.type === 'value' ? <label>Valor (R$)<MoneyInput required maxLength={24} disabled={busy} value={dialog.value} onChange={value => setDialog(d => ({ ...d, value }))}/></label> : <><label>Situação<select disabled={busy} value={dialog.status} onChange={e => setDialog(d => ({ ...d, status: e.target.value }))}>{['ATIVO', 'PENDENTE', 'CANCELADO', 'ENCERRADO'].map(status => <option key={status}>{status}</option>)}</select></label><p>A lista apresenta apenas contratos ativos e vigentes. Ao alterar a situação, o contrato pode deixar de aparecer aqui.</p></>}{error && <p className="user-error" role="alert">{error}</p>}<div className="user-form-actions"><button type="button" disabled={busy} onClick={close}>Cancelar</button><button type="submit" className="user-primary-button" disabled={busy}>{busy ? 'Salvando…' : 'Confirmar'}</button></div></form>}
        </Modal>}
    </div>;
}
