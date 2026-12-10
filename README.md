# Escalas — aplicação de escalas psiquiátricas por link

Site para o médico escolher escalas, gerar um link para o paciente e ver os resultados
já pontuados, sem que nada fique salvo.

**Escalas de autorrelato (link para o paciente):** PHQ-9, BDI-II, GAD-7, PSQI-BR, Epworth, MDQ, HCL-32, ASRS-18, AUDIT, ASSIST, Fagerström, Lista de Sintomas do TOC, Y-BOCS e, para infância e adolescência (respondidas pelos pais), SNAP-IV e M-CHAT-R.

**Escalas preenchidas pelo médico (na própria tela, sem link):** CGI, HAM-D 21, MADRS, HAM-A, YMRS, BPRS-18, Y-BOCS (entrevistador), C-SSRS (base de partida/triagem) e, infantil, CARS.

## Como funciona

1. O médico entra no painel (`/`) com a senha.
2. Escolhe as escalas e, se quiser, uma identificação do paciente. A identificação fica só no
   navegador do médico e não é enviada ao servidor. Depois clica em **Gerar link**.
3. Envia o link ao paciente (botão de copiar ou de WhatsApp).
4. O paciente responde no celular ou no computador. No fim, ele vê apenas "Respostas enviadas",
   sem escores.
5. O resultado aparece sozinho no painel, já pontuado e interpretado, com alertas (por exemplo,
   o item 9 do PHQ-9). Há botões para **Copiar resultado** (pontuação e classificação de cada escala), **Copiar item a item** (resumo compacto `1=2 2=0 …` para acompanhamento) e **Imprimir / PDF**.

## Privacidade (nada é salvo)

- **Sem banco de dados e sem arquivos.** O servidor guarda tudo apenas na memória e só pelo tempo
  necessário.
- **Criptografia de ponta a ponta.** O navegador do paciente criptografa as respostas
  (AES-GCM 256) antes de enviá-las. A chave fica apenas no link, depois do `#`, e os navegadores
  nunca enviam essa parte ao servidor. Por isso o servidor não consegue ler as respostas.
- Quando o painel do médico recebe o resultado, a cópia cifrada é **apagada do servidor**.
- Os resultados ficam só na aba do painel (`sessionStorage`). **Ao fechar a aba, tudo some.**
  Por isso, copie para o prontuário o que precisar.
- Cada link vale **uma única resposta** e expira em 48 h (ajustável). Reiniciar o servidor apaga tudo.

> ⚠️ Mantenha a aba do painel aberta até o paciente responder. Se você fechar a aba antes, a chave
> daquele link se perde e o resultado não poderá mais ser lido. Basta gerar um novo link.

## Rodar no computador (para testar)

Precisa do [Node.js](https://nodejs.org) 18 ou mais recente. O projeto não tem dependências.

```bash
DOCTOR_PASSWORD="sua-senha-forte" npm start
```

Depois abra http://localhost:3000. A página do paciente é aberta pelo link gerado.

Para o paciente responder de outro aparelho, o site precisa estar publicado na internet com **HTTPS**,
porque a criptografia do navegador só funciona em HTTPS.

## Publicar na internet (passo a passo, cerca de 10 minutos)

O projeto já vem configurado para o **Render** (arquivo `render.yaml`). Você só precisa de duas contas
gratuitas, no GitHub e no Render.

### 1. Colocar os arquivos no GitHub
1. Crie uma conta em https://github.com, se ainda não tiver.
2. Clique em **+** (canto superior direito) → **New repository**.
   - Nome: `escalas-psiquiatria`
   - Marque **Private**.
   - Clique em **Create repository**.
3. Na página do repositório vazio, clique no link **uploading an existing file**.
4. Descompacte o `.zip` no seu computador e arraste **todo o conteúdo da pasta** `escalas-psiquiatria`
   (os arquivos `server.js`, `package.json`, `render.yaml` e as pastas `public` e `test`)
   para a página. Arraste o conteúdo, não a pasta em si.
5. Clique em **Commit changes**.

### 2. Publicar no Render
1. Crie uma conta em https://render.com e entre com a opção **GitHub**.
2. Clique em **New +** → **Blueprint**.
3. Autorize o acesso ao repositório `escalas-psiquiatria` e selecione-o.
4. O Render lê o `render.yaml` e pede o valor de **DOCTOR_PASSWORD**. Digite a senha que você vai usar
   para entrar no painel. Use uma senha forte, com pelo menos 12 caracteres.
5. Clique em **Apply** / **Deploy**. Em 1 ou 2 minutos aparece o endereço do site, algo como
   `https://escalas-psiquiatria.onrender.com`.
6. Abra esse endereço, entre com a senha e pronto.

**Plano:** o `render.yaml` usa o plano **Starter** (cerca de US$ 7/mês), que fica sempre ligado. Para
testar de graça, troque `plan: starter` por `plan: free`. Atenção: o plano gratuito "dorme" após
15 minutos sem acesso, o que apaga os links pendentes. Com o painel aberto, porém, ele se mantém acordado.

**Para mudar a senha depois:** no Render, abra o serviço → **Environment** → edite `DOCTOR_PASSWORD`
→ **Save**. O site reinicia, e isso apaga os links pendentes.

**Endereço próprio (opcional):** no Render, abra o serviço → **Settings** → **Custom Domains**, para usar
algo como `escalas.seuconsultorio.com.br`.

**Outros serviços:** há também um `Dockerfile`, que funciona em Railway, Fly.io ou em qualquer servidor
com Docker. Use sempre **uma única instância** e **HTTPS**.

### Variáveis de ambiente

| Variável          | Padrão | Descrição                                                      |
|-------------------|--------|----------------------------------------------------------------|
| `DOCTOR_PASSWORD` | —      | Senha do painel. Sem ela, o painel do médico abre direto, sem senha. |
| `PORT`            | 3000   | Porta HTTP.                                                    |
| `LINK_TTL_HOURS`  | 48     | Validade dos links não respondidos.                            |

## Pontuação utilizada

| Escala | Regra |
|---|---|
| PHQ-9 | Soma dos itens 1–9 (0–27): <5 sem sintomas · 5–9 leves · 10–14 moderados · 15–19 moderadamente graves · ≥20 graves. Alerta se o item 9 for maior que 0. Inclui a pergunta de dificuldade funcional (não pontuada). |
| GAD-7 | Soma (0–21): 0–4 mínima · 5–9 leve · 10–14 moderada · 15–21 grave. |
| ASRS-18 | Conta os itens na área sombreada da tabela original: itens 1–3, 9, 12 e 18 a partir de "De vez em quando"; os demais a partir de "Quase sempre". Parte A com 4 ou mais = sintomas altamente compatíveis. Mostra também as subescalas de desatenção e de hiperatividade/impulsividade. |
| PSQI-BR | 7 componentes (0–3 cada) somados, de 0 a 21: qualidade subjetiva, latência, duração, eficiência (horas dormidas ÷ horas no leito), distúrbios, medicação e disfunção diurna. Pontuação global > 5 = sono de má qualidade. |
| Epworth (texto SBPT) | Soma de 8 itens (0–24): ≥ 10 sonolência excessiva que deve ser investigada · ≥ 16 grave. |
| MDQ (B-QTH) | Conta os "sim" da questão 1 (0–13). Corte brasileiro ≥ 8 (Castelo et al., 2010). Também mostra o critério original: ≥ 7, mesmo período e problema moderado/grave. |
| HCL-32 (BV) | Conta os "sim" da questão 3 (0–32). Corte brasileiro ≥ 18 (Soares et al., 2010). Mostra também impacto, reação dos outros, duração e frequência dos "altos". |
| AUDIT (SUPERA/Méndez 1999) | Soma (0–40): 0–7 baixo risco · 8–15 uso de risco · 16–19 uso nocivo · ≥ 20 provável dependência. Pulos do formulário: Q1 = Nunca → 9-10; Q2 + Q3 = 0 → 9-10 (itens pulados valem 0). |
| ASSIST OMS v3.1 | Escore por substância = Q2+Q3+Q4+Q5+Q6+Q7 (tabaco sem Q5). Álcool: 0–10 nenhuma intervenção · 11–26 intervenção breve · ≥ 27 tratamento mais intensivo. Demais: 0–3 · 4–26 · ≥ 27. Alerta para uso injetável nos últimos 3 meses. |
| Fagerström | Soma (0–10): 0–2 muito baixo · 3–4 baixo · 5 médio · 6–7 elevado · 8–10 muito elevado. |
| Lista TOC | Qualitativa: mostra os itens assinalados por categoria, os itens com grau 3–4 e as respostas abertas. |
| Y-BOCS | Obsessões (1–5) + compulsões (6–10), de 0 a 40: 0–7 subclínico · 8–15 leve · 16–23 moderado · 24–31 grave · 32–40 extremo. |

As escalas são instrumentos de apoio e não substituem a avaliação clínica.

## Testes

```bash
npm test
```

O teste confere a pontuação e, se o Playwright estiver instalado, roda o fluxo completo no navegador:
médico → paciente → médico.

## Estrutura

```
server.js            servidor HTTP, sem dependências, com dados só em memória
public/index.html    painel do médico
public/doctor.js
public/responder.html  página do paciente
public/patient.js
public/scales.js     texto das escalas e regras de pontuação
public/crypto.js     criptografia AES-GCM no navegador
public/ui.js, style.css
test/run.js
```

## Recursos de uso no consultório

- **Nome do médico/clínica**: o campo "Seu nome ou da clínica" aparece no topo da tela do paciente e na mensagem de WhatsApp. Fica guardado só no seu navegador.
- **Escalas agrupadas por área** (humor e ansiedade, sono, TDAH, substâncias, TOC, infância…).
- **Preenchimento rápido das escalas do médico**: botões de nota com a descrição da âncora; clique num item e digite a nota no teclado para marcar e ir ao próximo. Uma barra fixa no topo mostra o total parcial.
- **Resumo no topo dos resultados**: alertas primeiro e uma linha por escala (clique para ir ao detalhe).
