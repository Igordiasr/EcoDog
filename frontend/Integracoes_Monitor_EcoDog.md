# Integração do monitor

Contratos conferidos no Swagger gerado em 28/11/2026 e nos controllers do backend. As alterações deste trabalho são apenas no frontend.

| Fluxo | Endpoint | Uso |
| --- | --- | --- |
| Autenticação | `POST /auth/login`, `/auth/atualizar` e `/auth/sair` | Login, renovação com cookie HttpOnly e encerramento da sessão. |
| Presença | `GET /checkin-checkout`, `PATCH /checkin-checkout/{id}/check-in` e `PATCH /checkin-checkout/{id}/check-out` | Lista, entrada e saída com responsável. |
| Rotina | `GET /feed-monitor/pet/{idPet}`, `/atividades` e `/medicacoes` | Identificação e registros do pet presente. |
| Cuidados | `PUT /feed-monitor/pet/{idPet}/atividades/{idParticipacao}` e `/medicacoes/{idMedicacao}` | Alimentação, participação e medicação vinculadas ao agendamento. |
| Observações | `POST /feed-monitor/pet/{idPet}/observacoes` | Registra observações gerais no agendamento. |
| Atividades do dia | `GET /atividades`, `PUT /atividades` | Consulta a programação e conclui atividades. |

## Limitações do contrato atual

- O backend substitui a observação individual por “Sem observação” nos estados `PARTICIPOU` e `TOMOU`. O frontend não envia esse resultado com um texto que seria perdido: oferece prepará-lo em observações gerais, que devem ser salvas antes do resultado. A observação geral não fica vinculada ao registro individual. Caso o servidor devolva outra observação após qualquer atualização, o texto informado também é apresentado para recuperação.
- Listas vazias de refeições, atividades ou medicações significam que não há registros vinculados. Os endpoints atuais do monitor não criam esses vínculos; o frontend não inventa registros.
- A API não disponibiliza leitura das observações gerais pelo feed do monitor. Sua confirmação é a resposta do POST; a tela não deve afirmar que consultou um histórico que o contrato não fornece.
- A consulta de perfil `/usuarios/monitores/{id}` exige administrador. O monitor pode operar presença e rotina, mas não consultar seus próprios dados por essa rota.

Testes automatizados usam respostas simuladas. A autenticação e a emissão do Swagger foram verificadas adicionalmente com o backend e banco H2 temporário, sem alterar o banco MySQL.
