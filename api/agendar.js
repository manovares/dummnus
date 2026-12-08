// POST /api/agendar  { servicos: ["corte"], data, hora, nome, telefone, obs }
// -> modo local:  { confirmado: false, whatsapp: "https://wa.me/..." }
// -> modo google: { confirmado: true, id }
import {
  servicosEscolhidos, duracaoTotal, gerarHorarios, mensagemWhatsApp, PROFISSIONAIS,
} from '../agenda/regras.js';
import { MODO, buscarOcupados, criarAgendamento } from './_lib/calendario.js';

const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });

  const corpo = typeof req.body === 'string' ? safeJSON(req.body) : (req.body || {});
  const servicos = servicosEscolhidos(corpo.servicos);
  const nome = texto(corpo.nome, 80);
  const digitos = String(corpo.telefone ?? '').replace(/\D/g, '');
  const obs = texto(corpo.obs, 300);
  const { data, hora } = corpo;

  if (!servicos) return res.status(400).json({ erro: 'Escolha pelo menos um serviço.' });
  if (nome.length < 2) return res.status(400).json({ erro: 'Informe seu nome.' });
  if (digitos.length < 10 || digitos.length > 11) return res.status(400).json({ erro: 'Informe um WhatsApp com DDD.' });

  try {
    // confere o horário no servidor: a página pode estar aberta há tempo e o horário ter passado ou sido tomado
    const duracao = duracaoTotal(servicos);
    const livres = gerarHorarios(data, duracao, await buscarOcupados(data));
    if (!livres.includes(hora)) {
      return res.status(409).json({ erro: 'Esse horário não está mais disponível. Escolha outro.' });
    }

    const telefone = digitos.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
    const agendamento = { servicos, data, hora, duracao, nome, telefone, obs, profissional: PROFISSIONAIS[0] };
    const criado = await criarAgendamento(agendamento);

    if (!criado) return res.status(200).json({ modo: MODO, confirmado: false, whatsapp: mensagemWhatsApp(agendamento) });
    return res.status(200).json({ modo: MODO, confirmado: true, id: criado.id });
  } catch (e) {
    console.error('agendar:', e);
    return res.status(502).json({ erro: 'Não foi possível concluir o agendamento agora.' });
  }
}

function safeJSON(s) { try { return JSON.parse(s); } catch { return {}; } }
