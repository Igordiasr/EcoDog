// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../src/views/components/Field';
import { MoneyInput } from '../src/views/components/MoneyInput';
import { Menu } from '../src/views/components/Menu';
import { PageFeedback } from '../src/views/components/PageFeedback';

afterEach(cleanup);

function ControlledField(props) {
    const [value, setValue] = useState('');
    return <Field id="field" className="test" {...props} value={value} onChange={setValue}/>;
}

describe('Field', () => {
    it('aplica a máscara de CPF durante a digitação', async () => {
        const user = userEvent.setup();
        render(<ControlledField label="CPF"/>);
        const input = screen.getByRole('textbox', { name: 'CPF' });
        await user.type(input, '52998224725');
        expect(input.value).toBe('529.982.247-25');
        expect(input.required).toBe(true);
        expect(input.inputMode).toBe('numeric');
    });

    it('permite selecionar opções e desabilita campos somente para leitura', async () => {
        const user = userEvent.setup();
        const { rerender } = render(<ControlledField label="Serviço" optionList={['Creche', 'Hotel']}/>);
        const select = screen.getByRole('combobox', { name: 'Serviço' });
        await user.selectOptions(select, 'Hotel');
        expect(select.value).toBe('Hotel');
        rerender(<ControlledField label="Serviço" optionList={['Creche', 'Hotel']} readonly/>);
        expect(select.disabled).toBe(true);
        expect(select.required).toBe(false);
    });

    it('renderiza observações como campo opcional de texto longo', () => {
        render(<ControlledField label="Observações"/>);
        const field = screen.getByRole('textbox', { name: 'Observações' });
        expect(field.tagName).toBe('TEXTAREA');
        expect(field.required).toBe(false);
    });
});

describe('MoneyInput', () => {
    it('formata um valor válido ao perder o foco', async () => {
        const user = userEvent.setup();
        function Example() {
            const [value, setValue] = useState('');
            return <MoneyInput aria-label="Valor" value={value} onChange={setValue}/>;
        }
        render(<Example/>);
        const input = screen.getByRole('textbox', { name: 'Valor' });
        await user.type(input, '1234,56');
        await user.tab();
        expect(input.value).toBe('R$ 1.234,56');
    });

    it('não altera um valor inválido ao perder o foco', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<MoneyInput aria-label="Valor" value="inválido" onChange={onChange}/>);
        await user.click(screen.getByRole('textbox', { name: 'Valor' }));
        await user.tab();
        expect(onChange).not.toHaveBeenCalled();
    });
});

describe('PageFeedback', () => {
    it('permite tentar novamente e não expõe detalhes técnicos', async () => {
        const user = userEvent.setup();
        const retry = vi.fn();
        const { rerender } = render(<PageFeedback notices={[{ message: 'Network Error', error: true, retry }]}/>);
        expect(screen.getByRole('alert').textContent).not.toContain('Network Error');
        await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
        expect(retry).toHaveBeenCalledOnce();
        rerender(<PageFeedback notices={[{ message: 'Network Error', error: true, retry, disabled: true }]}/>);
        expect(screen.getByRole('button', { name: 'Tentar novamente' }).disabled).toBe(true);
    });
});

describe('Menu', () => {
    it('navega para a tela escolhida e fecha o menu', async () => {
        const user = userEvent.setup();
        const go = vi.fn(), close = vi.fn();
        render(<Menu current="TL01" profile="public" go={go} close={close}/>);
        expect(screen.getByRole('button', { name: 'Início' }).getAttribute('aria-current')).toBe('page');
        await user.click(screen.getByRole('button', { name: 'Estrutura' }));
        expect(close).toHaveBeenCalledOnce();
        expect(go).toHaveBeenCalledWith('TL09');
    });

    it('fecha com Escape e devolve o foco ao botão de abertura', async () => {
        const user = userEvent.setup();
        const close = vi.fn();
        render(<button>Abrir menu</button>);
        const trigger = screen.getByRole('button', { name: 'Abrir menu' });
        trigger.focus();
        render(<Menu current="TL01" profile="public" go={vi.fn()} close={close}/>);
        await user.keyboard('{Escape}');
        expect(close).toHaveBeenCalledOnce();
        expect(document.activeElement).toBe(trigger);
    });
});
