// Tela "Meus Times": CRUD local (localStorage) dos times do usuário.
window.App = window.App || {};
App.telas = App.telas || {};
App.telas.meusTimes = (function () {
  const { el } = App.ui;
  const S = App.storage;

  return function telaMeusTimes(montar) {
    // Estado local da tela
    let editandoId = null; // id em edição (ou null = formulário de criação)
    let msg = null;        // { tipo: "ok" | "erro", texto }

    // ─────────────────────────────────────────────
    //  Render principal
    // ─────────────────────────────────────────────
    function render() {
      const times = S.listar();

      montar(
        el("header", { class: "cabecalho" },
          el("h1", {}, "Meus Times"),
          el("p", { class: "lead" },
            "Crie, edite e exclua seus times salvos neste navegador. ",
            "Os dados ficam no localStorage, então persistem entre visitas — mas só neste navegador.")
        ),
        msg && el("div", { class: "aviso " + (msg.tipo === "ok" ? "ok" : "erro"), role: "status" },
          el("p", { style: "margin:0" }, msg.texto)
        ),
        criarFormulario(),
        criarLista(times)
      );
    }

    // ─────────────────────────────────────────────
    //  Formulário (create / update)
    // ─────────────────────────────────────────────
    function criarFormulario() {
      const emEdicao = editandoId ? S.buscar(editandoId) : null;
      const nomeAtual  = emEdicao ? emEdicao.nome  : "";
      const monsAtual  = emEdicao ? (emEdicao.pokemons || []) : [];
      const notasAtual = emEdicao ? (emEdicao.notas  || "")  : "";

      const inputNome = el("input", {
        type: "text", id: "time-nome", required: true, maxlength: 60,
        placeholder: "Ex: Time do Dragão", value: nomeAtual,
      });
      const inputMons = el("input", {
        type: "text", id: "time-mons",
        placeholder: "Ex: Charizard, Pikachu, Gengar (até 6, separados por vírgula)",
        value: monsAtual.join(", "),
      });
      const inputNotas = el("textarea", { id: "time-notas", rows: 3,
        placeholder: "Anotações opcionais: estratégia, itens, EVs..." }, notasAtual);

      const aoSalvar = (e) => {
        e.preventDefault();
        const nome = inputNome.value.trim();
        const pokemons = inputMons.value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
        const notas = inputNotas.value.trim();
        if (!nome) return; // o required do input já cobre, mas garante

        try {
          if (editandoId) {
            S.atualizar(editandoId, { nome, pokemons, notas });
            msg = { tipo: "ok", texto: `Time "${nome}" atualizado.` };
          } else {
            S.criar({ nome, pokemons, notas });
            msg = { tipo: "ok", texto: `Time "${nome}" criado.` };
          }
          editandoId = null;
          render();
        } catch (err) {
          msg = { tipo: "erro", texto: err.message };
          render();
        }
      };

      const aoCancelar = () => { editandoId = null; msg = null; render(); };

      return el("form", { class: "bloco form-time", onsubmit: aoSalvar },
        el("h2", { style: "margin-top:0" }, editandoId ? "Editar time" : "Novo time"),
        el("label", {}, "Nome do time *", inputNome),
        el("label", {}, "Pokémon (até 6, separados por vírgula)", inputMons),
        el("label", {}, "Anotações (opcional)", inputNotas),
        el("div", { class: "form-acoes" },
          el("button", { type: "submit", class: "botao" },
            editandoId ? "Salvar alterações" : "Salvar time"),
          editandoId && el("button", { type: "button", class: "botao-secundario", onclick: aoCancelar },
            "Cancelar edição")
        )
      );
    }

    // ─────────────────────────────────────────────
    //  Lista (read / delete em cada item)
    // ─────────────────────────────────────────────
    function criarLista(times) {
      const limparTudo = () => {
        if (!confirm("Excluir TODOS os times salvos? Não é possível desfazer.")) return;
        try {
          S.limpar();
          editandoId = null;
          msg = { tipo: "ok", texto: "Todos os times foram excluídos." };
        } catch (err) {
          msg = { tipo: "erro", texto: err.message };
        }
        render();
      };

      return el("section", {},
        el("div", { class: "tab-cab" },
          el("h2", {}, times.length ? `Seus times (${times.length})` : "Seus times"),
          times.length > 0 &&
            el("button", { type: "button", class: "botao-perigo", onclick: limparTudo },
              "Limpar tudo")
        ),
        times.length === 0
          ? el("p", { class: "vazio" }, "Nenhum time salvo ainda. Crie o primeiro no formulário acima.")
          : el("ul", { class: "lista-times" }, times.map(itemTime))
      );
    }

    function itemTime(t) {
      const editar = () => {
        editandoId = t.id;
        msg = null;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      };

      const excluir = () => {
        if (!confirm(`Excluir o time "${t.nome}"?`)) return;
        try {
          S.excluir(t.id);
          if (editandoId === t.id) editandoId = null;
          msg = { tipo: "ok", texto: `Time "${t.nome}" excluído.` };
        } catch (err) {
          msg = { tipo: "erro", texto: err.message };
        }
        render();
      };

      return el("li", { class: "time-salvo" },
        el("div", {},
          el("h3", {}, t.nome),
          t.pokemons.length > 0
            ? el("div", { class: "chips" }, t.pokemons.map((p) => el("span", { class: "chip" }, p)))
            : el("p", { class: "dica", style: "margin:0" }, "Sem Pokémon registrados."),
          t.notas && el("p", { class: "notas" }, t.notas),
          el("p", { class: "meta" }, formatarData(t.atualizadoEm || t.criadoEm))
        ),
        el("div", { class: "acoes" },
          el("button", { type: "button", class: "botao-secundario", onclick: editar }, "Editar"),
          el("button", { type: "button", class: "botao-perigo", onclick: excluir }, "Excluir")
        )
      );
    }

    function formatarData(iso) {
      try {
        const d = new Date(iso);
        const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
        const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        return `Atualizado em ${dia} às ${hora}`;
      } catch (_) {
        return "";
      }
    }

    // Primeira renderização
    render();
  };
})();