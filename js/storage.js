// Armazenamento local dos times do usuário (CRUD em localStorage) e validação contra a PokeAPI.
// Chave segue o padrão do tema: championsvgcbr:times.
//
// Formato de um time:
//   { id, nome, notas, criadoEm, atualizadoEm,
//     pokemons: [{ especie: "incineroar", item: "sitrus-berry" | null, natureza: "careful" | null }] }
// Todos os ids são os nomes da PokeAPI. Times salvos no formato antigo (pokemons como lista de textos)
// são convertidos na leitura.
window.App = window.App || {};
App.storage = (function () {
  const CHAVE = "championsvgcbr:times";

  const LIMITES = { pokemons: 6, nome: 60, notas: 500 };

  // Texto digitado ("Mr. Mime", "Choice Scarf", "choice-scarf") → id da PokeAPI ("mr-mime", "choice-scarf").
  const paraId = (texto) => (texto == null ? "" : API.paraSlug(String(texto)));

  // ---------------------------------------------------------------- Leitura

  // Converte um Pokémon salvo (formato novo ou antigo) para { especie, item, natureza }.
  function normalizarPokemon(p) {
    if (typeof p === "string") return { especie: paraId(p), item: null, natureza: null };
    if (!p || typeof p !== "object") return null;
    return { especie: paraId(p.especie), item: p.item ? paraId(p.item) : null, natureza: p.natureza ? paraId(p.natureza) : null };
  }

  // Descarta registros corrompidos (sem id ou sem nome) em vez de quebrar a tela inteira.
  function normalizarTime(t) {
    if (!t || typeof t !== "object" || !t.id || !t.nome) return null;
    return {
      id: String(t.id),
      nome: String(t.nome),
      notas: String(t.notas || ""),
      pokemons: (Array.isArray(t.pokemons) ? t.pokemons : []).map(normalizarPokemon).filter((p) => p && p.especie),
      criadoEm: t.criadoEm || null,
      atualizadoEm: t.atualizadoEm || t.criadoEm || null,
    };
  }

  // READ (lista): devolve todos os times
  function listar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const dados = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(dados) ? dados.map(normalizarTime).filter(Boolean) : [];
    } catch (e) {
      console.warn("Falha ao ler times do localStorage:", e);
      return [];
    }
  }

  // READ (um só)
  function buscar(id) {
    return listar().find((t) => t.id === id) || null;
  }

  // ---------------------------------------------------------------- Validação

  // Confere um time contra o catálogo da PokeAPI (App.dados.carregarCatalogo):
  // - nome obrigatório (até 60 caracteres) e notas até 500;
  // - de 1 a 6 Pokémon, todos da Pokédex do Pokémon Champions;
  // - item (opcional) entre os itens de batalha da PokeAPI; natureza (opcional) entre as 25 da PokeAPI;
  // - regras do VGC: sem espécie repetida (Species Clause) e sem item repetido (Item Clause).
  // Devolve { time, erros }: o time já limpo (ids da PokeAPI) e a lista de problemas encontrados.
  function validar(entrada, catalogo) {
    if (!catalogo) throw new Error("Os dados da PokeAPI ainda não foram carregados. Tente de novo.");
    const erros = [];
    const nome = String(entrada.nome || "").trim();
    const notas = String(entrada.notas || "").trim();
    const pokemons = (entrada.pokemons || []).map(normalizarPokemon).filter((p) => p && p.especie);

    if (!nome) erros.push("O time precisa de um nome.");
    if (nome.length > LIMITES.nome) erros.push(`O nome pode ter até ${LIMITES.nome} caracteres.`);
    if (notas.length > LIMITES.notas) erros.push(`As anotações podem ter até ${LIMITES.notas} caracteres.`);
    if (!pokemons.length) erros.push("Adicione pelo menos um Pokémon.");
    if (pokemons.length > LIMITES.pokemons) erros.push(`Um time tem no máximo ${LIMITES.pokemons} Pokémon.`);

    const nomeDe = App.ui.formatarNome;
    const especiesVistas = new Set(), itensVistos = new Set();
    pokemons.forEach((p, i) => {
      const pos = `Pokémon ${i + 1}`;
      if (!catalogo.especies.has(p.especie)) {
        erros.push(`${pos}: ${nomeDe(p.especie)} não está na Pokédex do Pokémon Champions.`);
      } else if (especiesVistas.has(p.especie)) {
        erros.push(`${pos}: ${nomeDe(p.especie)} já está no time (não pode repetir espécie).`);
      }
      especiesVistas.add(p.especie);

      if (p.item) {
        if (!catalogo.itens.has(p.item)) erros.push(`${pos}: "${nomeDe(p.item)}" não é um item de batalha da PokeAPI.`);
        else if (itensVistos.has(p.item)) erros.push(`${pos}: ${nomeDe(p.item)} já está com outro Pokémon (não pode repetir item).`);
        itensVistos.add(p.item);
      }

      if (p.natureza && !catalogo.naturezas.has(p.natureza)) erros.push(`${pos}: "${nomeDe(p.natureza)}" não é uma natureza válida.`);
    });

    return { time: { nome, notas, pokemons }, erros };
  }

  // Valida e, se houver problema, lança um erro com todas as mensagens (uma por linha).
  function validarOuFalhar(entrada, catalogo) {
    const { time, erros } = validar(entrada, catalogo);
    if (erros.length) {
      const erro = new Error(erros.join("\n"));
      erro.erros = erros;
      throw erro;
    }
    return time;
  }

  // ---------------------------------------------------------------- Escrita

  // CREATE
  function criar(entrada, catalogo) {
    const agora = new Date().toISOString();
    const registro = { id: novoId(), ...validarOuFalhar(entrada, catalogo), criadoEm: agora, atualizadoEm: agora };
    const times = listar();
    times.unshift(registro);
    if (!gravar(times)) throw new Error("Não foi possível salvar. O armazenamento do navegador pode estar cheio.");
    return registro;
  }

  // UPDATE (substitui nome, Pokémon e notas pelos novos valores, já validados)
  function atualizar(id, entrada, catalogo) {
    const times = listar();
    const i = times.findIndex((t) => t.id === id);
    if (i === -1) return null;
    const novo = { ...times[i], ...validarOuFalhar(entrada, catalogo), atualizadoEm: new Date().toISOString() };
    times[i] = novo;
    if (!gravar(times)) throw new Error("Não foi possível salvar as alterações.");
    return novo;
  }

  // DELETE
  function excluir(id) {
    const times = listar();
    const restantes = times.filter((t) => t.id !== id);
    if (restantes.length === times.length) return false;
    if (!gravar(restantes)) throw new Error("Não foi possível excluir.");
    return true;
  }

  // Apagar tudo (botão "Limpar tudo")
  function limpar() {
    if (!gravar([])) throw new Error("Não foi possível apagar os times.");
    return true;
  }

  // Grava o array todo serializado
  function gravar(times) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(times));
      return true;
    } catch (e) {
      console.error("Falha ao gravar times:", e);
      return false;
    }
  }

  function novoId() {
    try {
      if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    } catch (_) {}
    return "t_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  return { CHAVE, LIMITES, listar, buscar, validar, criar, atualizar, excluir, limpar };
})();
