// Tela "Meus Times": CRUD local (localStorage) dos times do usuário.
// Pokémon, itens e naturezas só podem ser escolhidos entre os da PokeAPI (Pokédex do Champions,
// itens de batalha e as 25 naturezas). A validação fica em App.storage.validar.
window.App = window.App || {};
App.telas = App.telas || {};
App.telas.meusTimes = (function () {
  const { el, formatarNome, retrato, carregando } = App.ui;
  const D = App.dados;
  const E = D.E;
  const S = App.storage;

  // Abreviações dos status, iguais às da página do Pokémon.
  const ABREV = { attack: "Atq", defense: "Def", "special-attack": "AtE", "special-defense": "DfE", speed: "Vel" };

  return async function telaMeusTimes(montar) {
    // Catálogo da PokeAPI. Se não carregar (sem internet), os times salvos continuam visíveis, mas não dá para editar.
    let catalogo = E.catalogo, erroCatalogo = null;
    if (!catalogo) {
      montar(carregando("Buscando na PokeAPI a Pokédex do Champions, os itens e as naturezas..."));
      try {
        catalogo = await D.carregarCatalogo();
      } catch (e) {
        console.error(e);
        erroCatalogo = e;
      }
    }

    let editandoId = null; // id em edição (ou null = formulário de criação)
    let msg = null;        // { tipo: "ok" | "erro", texto, erros? }

    // ─────────────────────────────────────────────
    //  Ajudantes de exibição
    // ─────────────────────────────────────────────
    const dadosEspecie = (id) => (catalogo && catalogo.especies.get(id)) || null;

    function retratoDe(especie, tamanho = "") {
      const d = dadosEspecie(especie);
      return d
        ? retrato(d.tipos, formatarNome(especie), tamanho, D.spriteDe(d.pokemon))
        : retrato(["normal"], formatarNome(especie || "?"), tamanho);
    }

    const iconeItem = (item) => el("img", {
      class: "icone-item", src: API.spriteDoItem(item), alt: "", loading: "lazy",
      onerror: (e) => e.target.remove(),
    });

    function efeitoNatureza(id) {
      const n = catalogo && catalogo.naturezas.get(id);
      if (!n) return null;
      return n.sobe
        ? el("small", { class: "efeito" }, el("span", { class: "sobe" }, "+" + ABREV[n.sobe]), " ", el("span", { class: "desce" }, "−" + ABREV[n.desce]))
        : el("small", { class: "efeito" }, "neutra");
    }

    const nomeNatureza = (id) => (catalogo && catalogo.naturezas.get(id) || { nome: formatarNome(id) }).nome;

    // ─────────────────────────────────────────────
    //  Render principal
    // ─────────────────────────────────────────────
    function render() {
      montar(
        el("header", { class: "cabecalho" },
          el("h1", {}, "Meus Times"),
          el("p", { class: "lead" },
            "Monte times com até 6 Pokémon do Pokémon Champions, cada um com item e natureza. ",
            "Os dados ficam no localStorage, então persistem entre visitas, mas só neste navegador.")
        ),
        el("div", { class: "meus-times-msg" }, mensagem()),
        catalogo
          ? criarFormulario()
          : el("div", { class: "aviso erro" },
              el("p", {}, "Não foi possível buscar os dados da PokeAPI, então não dá para criar ou editar times agora. " +
                "Verifique a internet. (" + erroCatalogo.message + ")"),
              el("button", { class: "botao", type: "button", onclick: () => App.navegar() }, "Tentar de novo")),
        criarLista(S.listar())
      );
    }

    function mensagem() {
      if (!msg) return null;
      return el("div", { class: "aviso " + msg.tipo, role: msg.tipo === "erro" ? "alert" : "status" },
        msg.erros && msg.erros.length > 1
          ? [el("p", {}, "Corrija antes de salvar:"), el("ul", {}, msg.erros.map((t) => el("li", {}, t)))]
          : el("p", {}, msg.texto));
    }

    // ─────────────────────────────────────────────
    //  Formulário (create / update)
    // ─────────────────────────────────────────────
    function criarFormulario() {
      const emEdicao = editandoId ? S.buscar(editandoId) : null;

      const inputNome = el("input", {
        type: "text", id: "time-nome", maxlength: S.LIMITES.nome,
        placeholder: "Ex.: Time do Dragão", value: emEdicao ? emEdicao.nome : "",
      });
      const inputNotas = el("textarea", { id: "time-notas", rows: 3, maxlength: S.LIMITES.notas,
        placeholder: "Anotações opcionais: estratégia, golpes, EVs..." }, emEdicao ? emEdicao.notas : "");

      // Listas de sugestões (autocompletar) com os nomes válidos da PokeAPI.
      const listaEspecies = el("datalist", { id: "lista-especies" },
        [...catalogo.especies.values()].map((d) => el("option", { value: formatarNome(d.especie) })));
      const listaItens = el("datalist", { id: "lista-itens" },
        [...catalogo.itens.keys()].map((id) => el("option", { value: formatarNome(id) })));

      const vagas = Array.from({ length: S.LIMITES.pokemons }, (_, i) =>
        criarVaga(i, emEdicao ? emEdicao.pokemons[i] : null));

      const aoSalvar = (e) => {
        e.preventDefault();
        const entrada = {
          nome: inputNome.value,
          notas: inputNotas.value,
          pokemons: vagas.map((v) => v.ler()).filter(Boolean),
        };
        try {
          const salvo = editandoId ? S.atualizar(editandoId, entrada, catalogo) : S.criar(entrada, catalogo);
          msg = { tipo: "ok", texto: `Time "${salvo.nome}" ${editandoId ? "atualizado" : "criado"}.` };
          editandoId = null;
        } catch (err) {
          msg = { tipo: "erro", texto: err.message, erros: err.erros };
          // Mantém o que foi digitado: só troca a mensagem, sem redesenhar o formulário.
          const atual = document.querySelector(".meus-times-msg");
          if (atual) atual.replaceChildren(mensagem());
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        render();
      };

      const aoCancelar = () => { editandoId = null; msg = null; render(); };

      return el("form", { class: "bloco form-time", onsubmit: aoSalvar, novalidate: true },
        listaEspecies, listaItens,
        el("h2", { style: "margin-top:0" }, emEdicao ? `Editar "${emEdicao.nome}"` : "Novo time"),
        el("label", {}, "Nome do time *", inputNome),
        el("div", { class: "vagas" }, vagas.map((v) => v.elemento)),
        el("p", { class: "dica" },
          "Só Pokémon da Pokédex do Champions. Item e natureza são opcionais. ",
          "Como no VGC, o time não pode repetir espécie nem item."),
        el("label", {}, "Anotações (opcional)", inputNotas),
        el("div", { class: "form-acoes" },
          el("button", { type: "submit", class: "botao" }, emEdicao ? "Salvar alterações" : "Salvar time"),
          emEdicao && el("button", { type: "button", class: "botao-secundario", onclick: aoCancelar }, "Cancelar edição")
        )
      );
    }

    // Uma vaga do time: Pokémon (com sprite), item (com ícone) e natureza (com o efeito).
    function criarVaga(indice, inicial) {
      const n = indice + 1;
      const foto = el("div", { class: "vaga-foto" });
      const fotoItem = el("span", { class: "vaga-item-icone" });

      const inputEspecie = el("input", {
        type: "text", list: "lista-especies", autocomplete: "off", "aria-label": `Pokémon ${n}`,
        placeholder: "Pokémon", value: inicial ? formatarNome(inicial.especie) : "",
      });
      const inputItem = el("input", {
        type: "text", list: "lista-itens", autocomplete: "off", "aria-label": `Item do Pokémon ${n}`,
        placeholder: "Item", value: inicial && inicial.item ? formatarNome(inicial.item) : "",
      });
      const selectNatureza = el("select", { "aria-label": `Natureza do Pokémon ${n}` },
        el("option", { value: "" }, "Natureza"),
        [...catalogo.naturezas.values()].map((nat) => el("option", {
          value: nat.id, selected: inicial && inicial.natureza === nat.id,
        }, nat.sobe ? `${nat.nome} (+${ABREV[nat.sobe]} −${ABREV[nat.desce]})` : `${nat.nome} (neutra)`)));

      const idDe = (input) => (input.value.trim() ? API.paraSlug(input.value) : "");

      // Atualiza sprite/ícone e marca o campo quando o texto não é um nome válido.
      function atualizarEspecie() {
        const id = idDe(inputEspecie);
        const valido = !id || catalogo.especies.has(id);
        inputEspecie.classList.toggle("invalido", !valido);
        inputEspecie.setAttribute("aria-invalid", String(!valido));
        foto.replaceChildren(id && valido ? retratoDe(id) : el("div", { class: "retrato-vazio" }, n));
      }
      function atualizarItem() {
        const id = idDe(inputItem);
        const valido = !id || catalogo.itens.has(id);
        inputItem.classList.toggle("invalido", !valido);
        inputItem.setAttribute("aria-invalid", String(!valido));
        fotoItem.replaceChildren(id && valido ? iconeItem(id) : "");
      }
      inputEspecie.addEventListener("input", atualizarEspecie);
      inputItem.addEventListener("input", atualizarItem);
      atualizarEspecie(); atualizarItem();

      const elemento = el("fieldset", { class: "vaga" },
        el("legend", { class: "sr-only" }, `Pokémon ${n}`),
        foto,
        el("div", { class: "vaga-campos" },
          inputEspecie,
          el("div", { class: "vaga-item" }, fotoItem, inputItem),
          selectNatureza));

      return {
        elemento,
        // Vaga sem Pokémon é ignorada. Item/natureza sem Pokémon também (não há a quem atribuir).
        ler: () => {
          const especie = idDe(inputEspecie);
          if (!especie) return null;
          return { especie, item: idDe(inputItem) || null, natureza: selectNatureza.value || null };
        },
      };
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
            el("button", { type: "button", class: "botao-perigo", onclick: limparTudo }, "Limpar tudo")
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
            ? el("ul", { class: "time-membros" }, t.pokemons.map(membro))
            : el("p", { class: "dica", style: "margin:0" }, "Sem Pokémon registrados."),
          t.notas && el("p", { class: "notas" }, t.notas),
          el("p", { class: "meta" }, formatarData(t.atualizadoEm || t.criadoEm))
        ),
        el("div", { class: "acoes" },
          catalogo && el("button", { type: "button", class: "botao-secundario", onclick: editar }, "Editar"),
          el("button", { type: "button", class: "botao-perigo", onclick: excluir }, "Excluir")
        )
      );
    }

    // Um Pokémon de um time salvo: sprite, nome (link para a página dele), item e natureza.
    function membro(p) {
      const naPokedex = !!dadosEspecie(p.especie);
      return el("li", { class: "membro" },
        retratoDe(p.especie, "mini"),
        el("div", {},
          naPokedex ? el("a", { href: `#/pokemon/${p.especie}` }, formatarNome(p.especie)) : el("strong", {}, formatarNome(p.especie)),
          el("div", { class: "membro-detalhes" },
            p.item && el("span", { class: "membro-item" }, iconeItem(p.item), formatarNome(p.item)),
            p.natureza && el("span", { class: "membro-natureza" }, nomeNatureza(p.natureza), " ", efeitoNatureza(p.natureza)))));
    }

    function formatarData(iso) {
      if (!iso) return "";
      try {
        const d = new Date(iso);
        const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
        const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        return `Atualizado em ${dia} às ${hora}`;
      } catch (_) {
        return "";
      }
    }

    render();
  };
})();
