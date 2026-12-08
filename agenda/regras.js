// Regras do agendamento da Dumnus Hub.
// Este arquivo é usado pela página (agendar.html) e pelas funções da Vercel (api/),
// então serviço, horário e intervalo mudam aqui, num lugar só.

export const FUSO = 'America/Sao_Paulo';

// Duração em minutos: usada para saber até que horas dá para começar um atendimento
// e, quando o Google Agenda for ligado, quanto tempo bloquear na agenda.
// ATENÇÃO: valores estimados — confirmar com a barbearia.
export const SERVICOS = [
  { id: 'corte',       nome: 'Corte',       descricao: 'Degradê, social na tesoura ou máquina', duracao: 30, icone: 'tesoura' },
  { id: 'barba',       nome: 'Barba',       descricao: 'Feita na navalha, contorno desenhado',  duracao: 30, icone: 'navalha' },
  { id: 'alisamento',  nome: 'Alisamento',  descricao: 'Para quem quer o cabelo liso',          duracao: 60, icone: 'gota' },
  { id: 'acabamento',  nome: 'Acabamento',  descricao: 'O pezinho, na navalha',                 duracao: 15, icone: 'pente' },
  { id: 'sobrancelha', nome: 'Sobrancelha', descricao: 'Desenho e limpeza',                     duracao: 15, icone: 'espelho' },
  { id: 'hidratacao',  nome: 'Hidratação',  descricao: 'Pro cabelo e pra barba',                duracao: 30, icone: 'gota' },
];

// Com um profissional só, a etapa de escolher profissional é pulada.
export const PROFISSIONAIS = [
  { id: 'vitor', nome: 'Vitor Tavares', cargo: 'Barbeiro' },
];

// 0 = domingo ... 6 = sábado. null = fechado.
export const FUNCIONAMENTO = {
  0: null,
  1: ['09:00', '19:00'],
  2: ['09:00', '19:00'],
  3: ['09:00', '19:00'],
  4: ['09:00', '19:00'],
  5: ['08:00', '19:00'],
  6: ['08:00', '19:00'],
};

export const INTERVALO_MIN = 30;     // de quanto em quanto tempo começa um horário
export const ANTECEDENCIA_MIN = 60;  // não deixa marcar para daqui a menos de 1 hora
export const JANELA_DIAS = 30;       // até quantos dias à frente dá para marcar

export const WHATSAPP = '5519991030274';

// ---------------------------------------------------------------------------

const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export const paraMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const paraHora = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Data e hora de agora no fuso da barbearia, independente do fuso de quem acessa. */
export function agoraSP(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(agora).map(x => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

const ehData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const utc = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const diaDaSemana = (iso) => new Date(utc(iso)).getUTCDay();
export const somarDias = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);

/** Lista de serviços escolhidos, só com ids conhecidos e sem repetir. null se algo não existe. */
export function servicosEscolhidos(ids) {
  const lista = Array.isArray(ids) ? ids : String(ids || '').split(',').filter(Boolean);
  const unicos = [...new Set(lista)];
  const achados = unicos.map(id => SERVICOS.find(s => s.id === id));
  return achados.length && achados.every(Boolean) ? achados : null;
}

/** Duração total, arredondada para cima no intervalo da agenda. */
export function duracaoTotal(servicos) {
  const soma = servicos.reduce((t, s) => t + s.duracao, 0);
  return Math.ceil(soma / INTERVALO_MIN) * INTERVALO_MIN;
}

/** O dia aceita agendamento? (aberto, não passou, dentro da janela) */
export function diaDisponivel(iso, agora = agoraSP()) {
  if (!ehData(iso)) return false;
  const d = diasEntre(agora.data, iso);
  return d >= 0 && d <= JANELA_DIAS && FUNCIONAMENTO[diaDaSemana(iso)] !== null;
}

/**
 * Horários em que dá para começar um atendimento de `duracao` minutos no dia `iso`.
 * `ocupados`: intervalos já tomados naquele dia, em minutos desde 00:00 — [{inicio, fim}].
 * Sem Google Agenda ligado, chega vazio e todo horário do expediente aparece livre.
 */
export function gerarHorarios(iso, duracao, ocupados = [], agora = agoraSP()) {
  if (!diaDisponivel(iso, agora)) return [];
  const [abre, fecha] = FUNCIONAMENTO[diaDaSemana(iso)].map(paraMin);
  const minimo = iso === agora.data ? agora.minutos + ANTECEDENCIA_MIN : -1;
  const livres = [];
  for (let t = abre; t + duracao <= fecha; t += INTERVALO_MIN) {
    if (t < minimo) continue;
    if (ocupados.some(o => t < o.fim && t + duracao > o.inicio)) continue;
    livres.push(paraHora(t));
  }
  return livres;
}

/** "sexta-feira, 11/12" */
export function dataPorExtenso(iso) {
  const [, m, d] = iso.split('-');
  return `${DIAS_SEMANA[diaDaSemana(iso)]}, ${d}/${m}`;
}

/** Texto que vai para o WhatsApp quando a agenda ainda não está ligada. */
export function mensagemWhatsApp({ servicos, data, hora, nome, telefone, obs, profissional }) {
  const linhas = [
    'Olá! Quero agendar na Dumnus Hub:',
    '',
    `• Serviço: ${servicos.map(s => s.nome).join(' + ')}`,
    `• Dia: ${dataPorExtenso(data)}`,
    `• Horário: ${hora}`,
  ];
  if (profissional && PROFISSIONAIS.length > 1) linhas.push(`• Com: ${profissional.nome}`);
  linhas.push(`• Nome: ${nome}`);
  if (telefone) linhas.push(`• WhatsApp: ${telefone}`);
  if (obs) linhas.push(`• Obs.: ${obs}`);
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(linhas.join('\n'))}`;
}
