// Armazenamento local dos times do usuário (CRUD em localStorage).
// Chave segue o padrão do tema: championsvgcbr:times.
window.App = window.App || {};
App.storage = (function () {
  const CHAVE = "championsvgcbr:times";

  // 🔍 READ (lista) — devolve todos os times
  function listar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const dados = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(dados) ? dados : [];
    } catch (e) {
      console.warn("Falha ao ler times do localStorage:", e);
      return [];
    }
  }

  // 🔍 READ (um só)
  function buscar(id) {
    return listar().find((t) => t.id === id) || null;
  }

  // ➕ CREATE
  function criar(time) {
    const registro = {
      id: novoId(),
      nome: String(time.nome || "").trim(),
      pokemons: (time.pokemons || []).map((p) => String(p).trim()).filter(Boolean),
      notas: String(time.notas || "").trim(),
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    };
    if (!registro.nome) throw new Error("O time precisa de um nome.");
    const times = listar();
    times.unshift(registro);
    if (!gravar(times)) throw new Error("Não foi possível salvar. O armazenamento do navegador pode estar cheio.");
    return registro;
  }

  // ✏️ UPDATE
  function atualizar(id, mudancas) {
    const times = listar();
    const i = times.findIndex((t) => t.id === id);
    if (i === -1) return null;
    const atual = times[i];
    const novo = {
      ...atual,
      nome: mudancas.nome != null ? String(mudancas.nome).trim() : atual.nome,
      pokemons: mudancas.pokemons != null ? mudancas.pokemons.map((p) => String(p).trim()).filter(Boolean) : atual.pokemons,
      notas: mudancas.notas != null ? String(mudancas.notas).trim() : atual.notas,
      atualizadoEm: new Date().toISOString(),
    };
    if (!novo.nome) throw new Error("O time precisa de um nome.");
    times[i] = novo;
    if (!gravar(times)) throw new Error("Não foi possível salvar as alterações.");
    return novo;
  }

  // 🗑️ DELETE
  function excluir(id) {
    const times = listar();
    const restantes = times.filter((t) => t.id !== id);
    if (restantes.length === times.length) return false;
    if (!gravar(restantes)) throw new Error("Não foi possível excluir.");
    return true;
  }

  // 🧹 Apagar tudo (útil pra testes e botão "Limpar tudo")
  function limpar() {
    return gravar([]);
  }

  // 💾 Grava o array todo serializado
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

  return { CHAVE, listar, buscar, criar, atualizar, excluir, limpar };
})();