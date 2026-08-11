import { exigirAdmin } from '../_admin.js';
import { supabase } from '../_supabase.js';

const TAMANHO_PAGINA = 50;
const LOTE_SUPABASE = 1000;

async function buscarTodosClientes() {
  const todos = [];
  let offset = 0;

  while (true) {
    const lote = await supabase(
      `game_clientes?select=cpf,nome,creditos,atualizado_em&order=creditos.desc,atualizado_em.desc&limit=${LOTE_SUPABASE}&offset=${offset}`
    );
    const lista = Array.isArray(lote) ? lote : [];
    todos.push(...lista);
    if (lista.length < LOTE_SUPABASE) break;
    offset += LOTE_SUPABASE;
  }

  return todos;
}

function correspondeBusca(cliente, busca) {
  if (!busca) return true;
  const termo = busca.toLowerCase();
  const digitos = busca.replace(/\D/g, '');
  const nome = String(cliente.nome || '').toLowerCase();
  const cpf = String(cliente.cpf || '').replace(/\D/g, '');
  return nome.includes(termo) || (!!digitos && cpf.includes(digitos));
}

function correspondeCredito(cliente, filtro) {
  if (!filtro || filtro === 'todos') return true;
  const saldo = Math.max(0, Number(cliente.creditos || 0));
  if (filtro === '5mais') return saldo >= 5;
  const valor = Number(filtro);
  return Number.isFinite(valor) && saldo === valor;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ erro: 'Use GET' });
  if (!exigirAdmin(req, res)) return;

  try {
    const q = String(req.query?.q || '').trim();
    const credito = String(req.query?.credito || 'todos').toLowerCase();
    const pagina = Math.max(1, Number.parseInt(req.query?.pagina || '1', 10) || 1);

    const todos = await buscarTodosClientes();

    const resumo = {
      total: todos.length,
      credito0: 0,
      credito1: 0,
      credito2: 0,
      credito3: 0,
      credito4: 0,
      credito5mais: 0
    };

    for (const cliente of todos) {
      const saldo = Math.max(0, Number(cliente.creditos || 0));
      if (saldo === 0) resumo.credito0 += 1;
      else if (saldo === 1) resumo.credito1 += 1;
      else if (saldo === 2) resumo.credito2 += 1;
      else if (saldo === 3) resumo.credito3 += 1;
      else if (saldo === 4) resumo.credito4 += 1;
      else resumo.credito5mais += 1;
    }

    const filtrados = todos.filter(c => correspondeBusca(c, q) && correspondeCredito(c, credito));
    const totalFiltrado = filtrados.length;
    const totalPaginas = Math.max(1, Math.ceil(totalFiltrado / TAMANHO_PAGINA));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const inicio = (paginaAtual - 1) * TAMANHO_PAGINA;
    const clientes = filtrados.slice(inicio, inicio + TAMANHO_PAGINA);

    return res.status(200).json({
      clientes,
      resumo,
      filtro: { credito, q },
      paginacao: {
        pagina: paginaAtual,
        porPagina: TAMANHO_PAGINA,
        totalFiltrado,
        totalPaginas
      }
    });
  } catch (e) {
    console.error('Admin clientes:', e);
    return res.status(500).json({ erro: e.message || 'Erro ao carregar clientes' });
  }
}
