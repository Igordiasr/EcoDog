import { requestJson } from './http';
import { list, nonnegative, object, positiveId, text } from '../models/integration-contracts';
import { validISODate } from '../models/dashboard-model';
export function createDashboardApi(baseUrl, request, token) {
    const send = (path, options, signal) => requestJson(baseUrl, path, { ...options, headers: token ? { Authorization: `Bearer ${token}` } : {} }, signal, request);
    return {
        /** Aggregates stay aggregates: never synthesize individual pets, contracts or receipts. */
        async summary(signal) {
            const raw = object(await send('/dashboard', {}, signal), 'dashboard');
            const receitas = list(raw.kpiReceitas, 'receitas').map(value => {
                const r = object(value, 'receita');
                return { categoria: text(r.categoria, 'categoria'), acumuladoMes: nonnegative(r.acumuladoMes, 'receita'), meta: nonnegative(r.meta, 'meta'), percentualMeta: nonnegative(r.percentualMeta, 'percentual') };
            });
            const planos = object(raw.planosAtivos, 'planos ativos');
            const pets = object(raw.petsPrevistosKpi, 'pets previstos');
            return { kpiReceitas: receitas, planosAtivos: nonnegative(planos.planosAtivos, 'planos ativos'), petsPrevistosKpi: { totalVagasDoDia: nonnegative(pets.totalVagasDoDia, 'vagas do dia'), agendamentosPorServico: list(pets.agendamentosPorServico, 'agendamentos').map(value => { const x = object(value, 'agendamento'); return { servico: text(x.servico, 'serviço'), quantidadeAgendada: nonnegative(x.quantidadeAgendada, 'quantidade') }; }) }, graficoReceita: list(raw.graficoReceita, 'gráfico de receitas').map(value => object(value, 'mês')), graficoNovosServicos: list(raw.graficoNovosServicos, 'novos serviços').map(value => object(value, 'mês')), graficoContratosPorServico: list(raw.graficoContratosPorServico, 'contratos').map(value => object(value, 'categoria')), ultimasMovimentacoes: list(raw.ultimasMovimentacoes, 'movimentações').map(value => object(value, 'movimentação')) };
        },
        async services(signal) {
            return list(await send('/dashboard/servicos', {}, signal), 'serviços').map(raw => { const v = object(raw, 'serviço'); return { ...v, idServico: positiveId(v.idServico, 'serviço') }; });
        },
        async pendingMovements(signal) {
            return list(await send('/dashboard/movimentacoes', {}, signal), 'pendências').map(raw => { const m = object(raw, 'pendência'); return { ...m, id: positiveId(m.id, 'movimentação'), idContrato: positiveId(m.idContrato, 'contrato') }; });
        },
        async payMovement(id, contractId, paymentMethod, paymentDate) {
            positiveId(Number(id), 'movimentação');
            positiveId(Number(contractId), 'contrato');
            text(paymentMethod, 'forma de pagamento');
            if (!validISODate(paymentDate)) throw new Error('Data de pagamento inválida.');
            return send(`/dashboard/movimentacoes/${id}`, { method: 'PUT', body: { formaPagamento: paymentMethod.trim(), dataPagamento: paymentDate, contrato: { idContrato: Number(contractId) } } });
        },
        async goals(referenceDate, category, signal) {
            text(category, 'categoria');
            if (!validISODate(referenceDate) || !referenceDate.endsWith('-01'))
                throw new Error('Data inválida');
            return list(await send('/dashboard/metas', { query: { mesReferencia: referenceDate, servico: category } }, signal), 'metas').map(raw => { const m = object(raw, 'meta'); return { ...m, idMeta: positiveId(m.idMeta, 'meta') }; });
        },
        async saveGoal(body, target) {
            positiveId(body.servico?.idServico, 'serviço');
            if (!validISODate(body.mesReferencia) || !body.mesReferencia.endsWith('-01')) throw new Error('Use o primeiro dia do mês como referência.');
            if (!Number.isFinite(body.valor) || body.valor <= 0) throw new Error('Informe um valor maior que zero.');
            if (target !== undefined) positiveId(Number(target), 'meta');
            return send(target === undefined ? '/dashboard/metas' : `/dashboard/metas/${target}`, { method: target === undefined ? 'POST' : 'PUT', body });
        },
    };
}
