// Regras do agendamento da Dumnus Hub.
// Este arquivo é usado pela página (agendar.html) e pelas funções da Vercel (api/),
// então serviço, horário e intervalo mudam aqui, num lugar só.

export const FUSO = 'America/Sao_Paulo';

// Cardápio da barbearia. Valor em reais; null = "consulte".
// Duração em minutos: decide até que horas dá para começar um atendimento e, com o Google
// Agenda ligado, quanto tempo fica bloqueado. Informado pela barbearia: corte + sobrancelha
// 40, corte + sobrancelha + bigode 50, barba 30, alisamento 20, pezinho 15, hidratação +15.
// Dividido aqui em corte 35 + sobrancelha 5; o combo com barba é 40 + 30.
// `grupo`: um ou outro (os cortes). `inclui`: o que já vem no combo e não pode ser marcado junto.
// `adicional`: aparece como "+15 min".
export const SERVICOS = [
  { id: 'corte',        nome: 'Corte',                        descricao: 'Degradê, social na tesoura ou máquina', preco: 30, duracao: 35, icone: 'tesoura', grupo: 'corte' },
  { id: 'barba',        nome: 'Barba',                        descricao: 'Feita na navalha, contorno desenhado',  preco: 25, duracao: 30, icone: 'navalha' },
  { id: 'sobrancelha',  nome: 'Sobrancelha',                  descricao: 'Desenho e limpeza',                     preco: 5,  duracao: 5,  icone: 'espelho' },
  { id: 'corte-bigode', nome: 'Corte + bigode + sobrancelha', descricao: 'O corte com o bigode alinhado',         preco: 40, duracao: 50, icone: 'tesoura', grupo: 'corte', inclui: ['sobrancelha'], combo: true },
  { id: 'corte-barba',  nome: 'Corte + barba + sobrancelha',  descricao: 'O pacote completo',                     preco: 50, duracao: 70, icone: 'navalha', grupo: 'corte', inclui: ['barba', 'sobrancelha'], combo: true },
  { id: 'alisamento',   nome: 'Alisamento',                   descricao: 'Para quem quer o cabelo liso',          preco: 30, duracao: 20, icone: 'gota' },
  { id: 'hidratacao',   nome: 'Hidratação',                   descricao: 'Pro cabelo e pra barba',                preco: 10, duracao: 15, icone: 'gota', adicional: true },
  { id: 'acabamento',   nome: 'Acabamento (pezinho)',         descricao: 'O contorno na navalha, entre um corte e outro', preco: null, duracao: 15, icone: 'pente' },
];

/** Dois serviços não podem ir juntos? (mesmo grupo, ou um já vem dentro do outro) */
export const conflitam = (a, b) => a.id !== b.id && (
  (a.grupo && a.grupo === b.grupo) || (a.inclui || []).includes(b.id) || (b.inclui || []).includes(a.id));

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
  if (!achados.length || !achados.every(Boolean)) return null;
  return achados.some(a => achados.some(b => conflitam(a, b))) ? null : achados;
}

/** Duração total em minutos. Os horários começam de 30 em 30; o tempo bloqueado é o exato. */
export const duracaoTotal = (servicos) => servicos.reduce((t, s) => t + s.duracao, 0);

/** "Corte + sobrancelha, Hidratação" */
export const nomesServicos = (servicos) => servicos.map(s => s.nome).join(', ');

/** "R$ 30"  ·  null -> "consulte" */
export const textoPreco = (v) => v == null ? 'consulte' : `R$ ${String(v).replace('.', ',')}`;

/** Soma dos valores; se algum serviço é "consulte", avisa. */
export function textoTotal(servicos) {
  const soma = servicos.reduce((t, s) => t + (s.preco || 0), 0);
  const falta = servicos.some(s => s.preco == null);
  return falta ? (soma ? `${textoPreco(soma)} + valor a consultar` : 'valor a consultar') : textoPreco(soma);
}

/** Corte e barba marcados separados saem mais caro que o combo: devolve o combo, se houver. */
export function comboMaisBarato(servicos) {
  const ids = servicos.map(s => s.id);
  if (!ids.includes('corte') || !ids.includes('barba')) return null;
  const combo = SERVICOS.find(s => s.id === 'corte-barba');
  const separados = servicos.filter(s => ['corte', 'barba', 'sobrancelha'].includes(s.id)).reduce((t, s) => t + s.preco, 0);
  return combo.preco < separados ? { combo, economia: separados - combo.preco } : null;
}

/** "40 min", "1h10" */
export const textoDuracao = (min) => min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;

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
    `• Serviço: ${nomesServicos(servicos)}`,
    `• Dia: ${dataPorExtenso(data)}`,
    `• Horário: ${hora}`,
    `• Valor: ${textoTotal(servicos)}`,
  ];
  if (profissional && PROFISSIONAIS.length > 1) linhas.push(`• Com: ${profissional.nome}`);
  linhas.push(`• Nome: ${nome}`);
  if (telefone) linhas.push(`• WhatsApp: ${telefone}`);
  if (obs) linhas.push(`• Obs.: ${obs}`);
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(linhas.join('\n'))}`;
}
