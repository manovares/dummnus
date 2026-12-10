// Ponte entre o agendamento e a agenda da barbearia.
//
// Modo "google": liga sozinho quando as três variáveis abaixo existem na Vercel
// (Settings → Environment Variables). Sem elas, modo "local": nenhum horário aparece
// ocupado e a confirmação segue pelo WhatsApp, como antes.
//
//   GOOGLE_CALENDAR_ID            id da agenda do dono (na agenda principal, o próprio Gmail)
//   GOOGLE_SERVICE_ACCOUNT_EMAIL  e-mail da conta de serviço (...@...iam.gserviceaccount.com)
//   GOOGLE_PRIVATE_KEY            a "private_key" do arquivo .json da conta de serviço
//
// O dono compartilha a agenda com o e-mail da conta de serviço, com a permissão
// "Fazer alterações nos eventos". Para desligar, é só parar de compartilhar.

import crypto from 'node:crypto';
import { FUSO, nomesServicos, textoTotal, paraHora, paraMin } from '../../agenda/regras.js';

const CAL = process.env.GOOGLE_CALENDAR_ID;
const EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
// a Vercel costuma guardar a chave com "\n" literais no lugar das quebras de linha
const CHAVE = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');

export const MODO = CAL && EMAIL && CHAVE ? 'google' : 'local';

const API = 'https://www.googleapis.com/calendar/v3';
// O Brasil não tem horário de verão desde 2019: São Paulo é sempre -03:00.
const OFFSET = '-03:00';

// ---- acesso: JWT assinado com a chave da conta de serviço, trocado por um token de 1 hora ----
let token = null;
async function acesso() {
  if (token && token.expira > Date.now() + 60_000) return token.valor;
  const agora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: EMAIL, scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600,
  })}`;
  const assinatura = crypto.createSign('RSA-SHA256').update(corpo).sign(CHAVE, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corpo}.${assinatura}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google recusou o acesso: ${j.error_description || j.error || r.status}`);
  token = { valor: j.access_token, expira: Date.now() + j.expires_in * 1000 };
  return token.valor;
}

async function google(caminho, corpo) {
  const r = await fetch(API + caminho, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await acesso()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google Agenda: ${j.error?.message || r.status}`);
  return j;
}

// minuto do dia `data` (em São Paulo) em que cai um instante; antes do dia = 0, depois = 1440
function minutoNoDia(instante, data) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instante)).map(x => [x.type, x.value]));
  const dia = `${p.year}-${p.month}-${p.day}`;
  if (dia < data) return 0;
  if (dia > data) return 1440;
  return Number(p.hour) * 60 + Number(p.minute);
}

/** Intervalos já ocupados no dia, em minutos desde 00:00: [{ inicio, fim }]. */
export async function buscarOcupados(data) {
  if (MODO === 'local') return [];
  const j = await google('/freeBusy', {
    timeMin: `${data}T00:00:00${OFFSET}`, timeMax: `${data}T23:59:59${OFFSET}`, timeZone: FUSO, items: [{ id: CAL }],
  });
  const agenda = j.calendars?.[CAL];
  if (!agenda || agenda.errors?.length) {
    throw new Error(`Sem acesso à agenda ${CAL}: ${agenda?.errors?.map(e => e.reason).join(', ') || 'não encontrada'} — ela foi compartilhada com a conta de serviço?`);
  }
  return agenda.busy.map(b => ({ inicio: minutoNoDia(b.start, data), fim: minutoNoDia(b.end, data) }));
}

/**
 * Grava o agendamento na agenda e devolve { id }. Em modo local não grava nada e devolve
 * null: a rota responde para a página encaminhar o pedido pelo WhatsApp.
 */
export async function criarAgendamento(ag) {
  if (MODO === 'local') return null;
  const fim = paraMin(ag.hora) + ag.duracao;
  const evento = await google(`/calendars/${encodeURIComponent(CAL)}/events`, {
    summary: `${nomesServicos(ag.servicos)} — ${ag.nome}`,
    description: [
      `Serviço: ${nomesServicos(ag.servicos)}`,
      `Valor: ${textoTotal(ag.servicos)}`,
      `Cliente: ${ag.nome}`,
      `WhatsApp: ${ag.telefone} — https://wa.me/55${ag.telefone.replace(/\D/g, '')}`,
      ag.obs ? `Obs.: ${ag.obs}` : null,
      '',
      'Agendado pelo site.',
    ].filter(l => l !== null).join('\n'),
    start: { dateTime: `${ag.data}T${ag.hora}:00`, timeZone: FUSO },
    end: { dateTime: `${ag.data}T${paraHora(fim)}:00`, timeZone: FUSO },
    reminders: { useDefault: true },
  });
  return { id: evento.id };
}
