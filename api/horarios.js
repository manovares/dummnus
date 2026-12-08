// GET /api/horarios?data=2026-12-11&servicos=corte,barba
// -> { modo, data, horarios: ["08:00", "08:30", ...] }
import { servicosEscolhidos, duracaoTotal, diaDisponivel, gerarHorarios } from '../agenda/regras.js';
import { MODO, buscarOcupados } from './_lib/calendario.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ erro: 'Use GET.' });

  const { data, servicos } = req.query || {};
  const escolhidos = servicosEscolhidos(servicos);
  if (!escolhidos) return res.status(400).json({ erro: 'Serviço inválido.' });
  if (!diaDisponivel(data)) return res.status(200).json({ modo: MODO, data, horarios: [] });

  try {
    const ocupados = await buscarOcupados(data);
    const horarios = gerarHorarios(data, duracaoTotal(escolhidos), ocupados);
    return res.status(200).json({ modo: MODO, data, horarios });
  } catch (e) {
    console.error('horarios:', e);
    return res.status(502).json({ erro: 'Não foi possível consultar a agenda agora.' });
  }
}
