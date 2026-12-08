// Ponte entre o agendamento e a agenda da barbearia.
//
// Hoje: modo "local". Não há agenda ligada, então nenhum horário aparece ocupado e a
// confirmação segue para o WhatsApp da barbearia com o pedido já escrito.
//
// Quando o Google Agenda for ligado, só este arquivo muda:
//   - buscarOcupados(data)  -> Google Calendar API, freebusy.query do dia
//   - criarAgendamento(ag)  -> confere de novo se o horário está livre e faz events.insert
// e MODO passa a 'google'. A página e as rotas em api/ continuam iguais.

export const MODO = 'local';

/** Intervalos já ocupados no dia, em minutos desde 00:00: [{ inicio, fim }]. */
export async function buscarOcupados(_data) {
  return [];
}

/**
 * Grava o agendamento na agenda. Em modo local não grava nada e devolve null:
 * a rota responde para a página encaminhar o pedido pelo WhatsApp.
 */
export async function criarAgendamento(_agendamento) {
  return null;
}
