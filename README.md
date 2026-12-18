# Escalas — aplicação de escalas psiquiátricas por link

Site para o médico escolher escalas, gerar um link para o paciente e ver os resultados
já pontuados, sem que nada fique salvo.

**Escalas de autorrelato (link para o paciente):** PHQ-9, GAD-7, DASS-21, GDS-15 (idosos), PCL-5, Mini-SPIN, Epworth, STOP-Bang, MDQ, HCL-32, ASRS-18, AUDIT, ASSIST, Fagerström, Lista de Sintomas do TOC, OCI-R, WHOQOL-BREF, OLBI (burnout) e, para infância e adolescência (respondidas pelos pais), SNAP-IV e M-CHAT-R.

**Escalas preenchidas pelo médico (na própria tela, sem link):** CGI, HAM-D 21, MADRS, HAM-A, YMRS, BPRS-18, Calgary (ECDE), Y-BOCS (entrevistador), C-SSRS (base de partida/triagem).

Cada escala exibe o aviso de direitos autorais do instrumento. Termos de uso e aviso de privacidade: página `/termos`.

## Como funciona

1. O médico entra no painel (`/`) com a senha.
2. Escolhe as escalas e, se quiser, uma identificação do paciente. A identificação fica só no
   navegador do médico e não é enviada ao servidor. Depois clica em **Gerar link**.
3. Envia o link ao paciente (botão de copiar ou de WhatsApp).
4. O paciente responde no celular ou no computador. No fim, ele vê apenas "Respostas enviadas",
   sem escores.
5. O resultado aparece sozinho no painel, já pontuado e interpretado, com alertas (por exemplo,
   o item 9 do PHQ-9). Há botões para **Copiar resultado** (pontuação e classificação de cada escala), **Copiar item a item** (resumo compacto `1=2 2=0 …` para acompanhamento) e **Imprimir / PDF**.

## Privacidade

- **O servidor nunca vê as respostas.** Ele guarda só o texto cifrado, pelo tempo necessário: na memória
  e, se configurado, também num Redis (Upstash) para não perder links quando o servidor reinicia ou "dorme".
- **Criptografia de ponta a ponta.** O navegador do paciente criptografa as respostas
  (AES-GCM 256) antes de enviá-las. A chave fica apenas no link, depois do `#`, e os navegadores
  nunca enviam essa parte ao servidor. Por isso o servidor não consegue ler as respostas.
- Quando o painel do médico recebe o resultado, a cópia cifrada é **apagada do servidor**.
- **Com login do Google (recomendado):** cada médico tem sua conta e seu **cofre cifrado**. Links, chaves e
  resultados são cifrados no navegador com a **senha do cofre** (PBKDF2-SHA256, 310 mil iterações + AES-GCM 256)
  e só esse conteúdo cifrado vai ao servidor, para aparecer em qualquer aparelho em que o médico entrar. Ficam guardados até o médico apagar,
  o que permite ver a evolução de cada paciente (aba **Pacientes**).
  O servidor e o administrador não conseguem ler o cofre; sem a senha, ele não pode ser recuperado.
  Cada aparelho pede a senha só na primeira vez. **Sair** esquece a chave neste aparelho (o cofre continua).
- **Sem login do Google:** os links, as chaves e os resultados ficam **só no navegador do médico**
  (`localStorage`), até o médico apagá-los, e não aparecem em outro aparelho. O botão **Sair** apaga tudo deste navegador.
- O paciente pode parar e continuar depois: o progresso fica salvo no aparelho dele até o envio.
- Cada link vale **uma única resposta** e expira em 7 dias (ajustável em `LINK_TTL_HOURS`).

> ⚠️ Sem o Redis (veja abaixo), links ainda não respondidos se perdem quando o servidor reinicia ou,
> no plano gratuito do Render, quando ele "dorme" após 15 minutos sem acesso.

### Manter acordado (plano gratuito do Render)

No endereço principal (`escalaspsiq.onrender.com`), o próprio servidor visita `/healthz` a cada
10 minutos enquanto está no ar, para não "dormir". Um cron externo (ex.: cron-job.org chamando
`https://escalaspsiq.onrender.com/healthz`) continua útil como reserva, para acordá-lo se ele cair.
Em outros endereços isso fica desligado, para não gastar as 750 horas gratuitas mensais da conta;
`KEEP_AWAKE=1` liga e `KEEP_AWAKE=0` desliga.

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
   `https://escalaspsiq.onrender.com`.
6. Abra esse endereço, entre com a senha e pronto.

**Plano:** o `render.yaml` usa o plano **Starter** (cerca de US$ 7/mês), que fica sempre ligado. Para
testar de graça, troque `plan: starter` por `plan: free`. Atenção: o plano gratuito "dorme" após
15 minutos sem acesso; sem o Redis (veja abaixo), isso apaga os links pendentes.

### Não perder links quando o servidor dorme ou reinicia (Upstash Redis, gratuito)

1. Crie uma conta gratuita em <https://upstash.com> e clique em **Create Database** (tipo **Redis**,
   plano **Free**; se houver, escolha a região de São Paulo).
2. Na página do banco criado, procure a seção **REST API** e copie os dois valores:
   `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
3. No Render, abra o serviço → **Environment** → **Add Environment Variable** e cadastre as duas variáveis
   com esses nomes e valores. Na mesma tela, mude `LINK_TTL_HOURS` para `168` (7 dias) ou apague essa variável.
4. Clique em **Save**. Depois que o site reiniciar, o aviso "servidor sem armazenamento persistente" some do painel.

No Redis ficam apenas o texto cifrado das respostas, a lista de escalas do link e o nome que você digitou
para aparecer ao paciente. Nada que identifique o paciente.

**Primeiro acesso mais lento no plano gratuito:** quando o servidor está "dormindo", a primeira página
pode levar cerca de 1 minuto para abrir (inclusive para o paciente). Com o Redis, nenhum link se perde;
só a abertura demora.

**Para mudar a senha depois:** no Render, abra o serviço → **Environment** → edite `DOCTOR_PASSWORD`
→ **Save**. O site reinicia e você precisa entrar de novo (sem Redis, os links pendentes se perdem).

**Endereço próprio (opcional):** no Render, abra o serviço → **Settings** → **Custom Domains**, para usar
algo como `escalas.seuconsultorio.com.br`.

**Outros serviços:** há também um `Dockerfile`, que funciona em Railway, Fly.io ou em qualquer servidor
com Docker. Use sempre **uma única instância** e **HTTPS**.

### Login com Google, uma conta por médico (gratuito)

1. Entre em <https://console.cloud.google.com> com sua conta Google e crie um projeto (ex.: "Escalas Psi").
2. Menu **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform → Branding**):
   tipo de usuário **Externo**, nome do app "Escalas Psi", seu e-mail de suporte e de contato → salvar.
   Em **Público-alvo**, clique em **Publicar app** (os escopos usados — nome e e-mail — não exigem verificação do Google).
3. Menu **Credenciais → Criar credenciais → ID do cliente OAuth** (ou **Google Auth Platform → Clientes → Criar cliente**):
   - Tipo: **Aplicativo da Web**
   - Origens JavaScript autorizadas: `https://escalaspsiq.onrender.com`
   - URIs de redirecionamento autorizados: `https://escalaspsiq.onrender.com/auth/callback`
   - Criar → copie o **ID do cliente** e a **Chave secreta do cliente**.
4. No Render, serviço → **Environment** → cadastre:
   - `GOOGLE_CLIENT_ID` = ID do cliente
   - `GOOGLE_CLIENT_SECRET` = chave secreta
   - `ALLOWED_EMAILS` = e-mail(s) do(s) **administrador(es)**, separados por vírgula (ex.: `voce@gmail.com`).
     Os colegas não precisam estar nessa lista: quando entram com o Google pela primeira vez, viram um
     **pedido de acesso**, que o administrador aprova, recusa ou retira no próprio painel ("Acesso de colegas").
   - Pode apagar `DOCTOR_PASSWORD` (com o Google ativo, a senha deixa de ser usada).
5. **Save.** No primeiro acesso, cada médico cria a sua **senha do cofre**.

O cofre precisa do Upstash (seção acima) para não se perder quando o servidor reinicia.

### Variáveis de ambiente

| Variável          | Padrão | Descrição                                                      |
|-------------------|--------|----------------------------------------------------------------|
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Ativam o login com Google (uma conta por médico, com cofre). |
| `ALLOWED_EMAILS`  | —      | E-mails dos administradores (sempre têm acesso e aprovam os pedidos dos colegas). |
| `PUBLIC_URL`      | —      | Opcional. Endereço do site (ex.: `https://escalaspsiq.onrender.com`), se o redirecionamento do Google falhar. |
| `SESSION_SECRET`  | —      | Opcional. Texto aleatório extra para assinar o cookie de sessão. |
| `DOCTOR_PASSWORD` | —      | Senha única do painel (usada só sem login com Google). Sem nenhum dos dois, o painel abre direto. |
| `PORT`            | 3000   | Porta HTTP.                                                    |
| `LINK_TTL_HOURS`  | 168    | Validade dos links (7 dias), antes e depois de respondidos.    |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | — | Opcional. Guarda os links (só texto cifrado) num Redis Upstash, para sobreviverem a reinícios. |

## Pontuação utilizada

| Escala | Regra |
|---|---|
| PHQ-9 | Soma dos itens 1–9 (0–27): 0–4 mínimos · 5–9 leves · 10–14 moderados · 15–19 moderadamente graves · 20–27 graves (Kroenke 2001). Validação brasileira: corte ≥ 9 (Santos 2013). Alerta se o item 9 > 0. |
| GAD-7 | Soma (0–21): 0–4 mínima · 5–9 leve · 10–14 moderada · 15–21 grave; corte ≥ 10 (Spitzer 2006). |
| DASS-21 (Vignola 2014) | Subescalas de 7 itens (0–21) × 2, faixas de Lovibond 1995 (sem corte brasileiro). Depressão 0–9 · 10–13 · 14–20 · 21–27 · ≥ 28; Ansiedade 0–7 · 8–9 · 10–14 · 15–19 · ≥ 20; Estresse 0–14 · 15–18 · 19–25 · 26–33 · ≥ 34. |
| PCL-5 (Osório 2017) | Soma 0–80; corte ≥ 33 (versão original; sem corte brasileiro conferido). Mostra os critérios B–E do DSM-5 (itens ≥ 2). |
| Mini-SPIN (D'El Rey 2007) | Soma 0–12; ≥ 6 = investigar fobia social (Connor 2001). |
| ASRS-18 (Mattos 2006) | Parte A = desatenção (A1–A9), Parte B = hiperatividade-impulsividade (B1–B9). Positivo a partir de "Algumas vezes" em A3, A4, A5, A9, B2, B7, B9; nos demais, a partir de "Frequentemente". ≥ 6 positivos em um domínio = diagnóstico possível. Rastreio de 6 itens (A4, A5, A6, A9, B1, B5): ≥ 4 = suspeito. |
| Epworth (ESS-BR) | Soma de 8 itens (0–24): > 10 sugere sonolência diurna excessiva (Bertolazi 2009); gradação de Johns 11–12 leve · 13–15 moderada · 16–24 grave. |
| STOP-Bang (versão BR oficial) | Conta os "sim" (0–8): 0–2 baixo · 3–4 intermediário · 5–8 alto; ou alto com ≥ 2 dos 4 iniciais + sexo masculino, IMC > 35 ou pescoço grosso. |
| GDS-15 (Almeida & Almeida 1999) | Conta as respostas pontuadas (0–15): "Não" nos itens 1, 5, 7, 11 e 13, "Sim" nos demais. Corte 5/6 (≥ 6 sugere depressão). Mostra também a GDS-10 (corte 4/5). |
| MDQ | Conta os "sim" da questão 1 (0–13). Corte brasileiro ≥ 8 (Castelo 2010). Mostra também o critério original (≥ 7 + mesmo período + problema moderado/grave). |
| HCL-32 (VB) | Conta os "sim" (0–32). Corte brasileiro ≥ 18 (Soares 2010). |
| AUDIT | Soma (0–40): 0–7 · 8–15 · 16–19 · ≥ 20 (zonas da OMS). Pulos do formulário: itens pulados valem 0. |
| ASSIST OMS v3.1 | Escore por substância = Q2–Q7 (tabaco sem Q5). Álcool 0–10 / 11–26 / ≥ 27; demais 0–3 / 4–26 / ≥ 27. |
| Fagerström | Soma (0–10): 0–2 muito baixo · 3–4 baixo · 5 médio · 6–7 elevado · 8–10 muito elevado. |
| Lista TOC (Cordioli) | Instrumento clínico sem validação psicométrica; qualitativa, sem ponto de corte. |
| OCI-R (Souza 2008/2011) | Soma 0–72 e 6 subescalas (0–12). Corte do original ≥ 21 (Foa 2002); sem corte brasileiro. |
| Y-BOCS (entrevistador; Asbahr 1996) | Obsessões (1–5) + compulsões (6–10), 0–40: 0–7 subclínico · 8–15 leve · 16–23 moderado · 24–31 grave · 32–40 extremo. |
| WHOQOL-BREF (Fleck 2000) | Sintaxe oficial: questões 3, 4 e 26 invertidas; 4 domínios (média × 4 → 4–20 → 0–100). Sem ponto de corte. |
| OLBI (Schuster & Dias 2018) | 13 itens 1–4; exaustão (6) e desligamento do trabalho (7), média por dimensão; itens positivos invertidos. Sem ponto de corte. |
| SNAP-IV | ≥ 6 itens "bastante/demais" em desatenção (1–9) ou hiperatividade/impulsividade (10–18). |
| M-CHAT-R (tradução oficial brasileira) | 0–2 baixo risco · 3–7 risco médio (consulta de seguimento) · 8–20 risco elevado. |
| CGI | CGI-S 1–7; CGI-I 1–7 (Guy 1976). |
| HAM-D 21 | Gravidade pela HAM-D 17 (0–52): 0–7 sem depressão · 8–16 leve · 17–23 moderada · ≥ 24 grave (Zimmerman 2013). Itens 18–21 informativos; a soma de 21 itens do formulário aparece só como referência. |
| MADRS | Soma 0–60: 0–6 · 7–19 leve · 20–34 moderada · ≥ 35 grave (Snaith 1986). |
| HAM-A | Soma 0–56: 0–7 mínima · 8–14 leve · 15–23 moderada · ≥ 24 grave (Matza 2010). |
| YMRS (Vilela 2005) | Soma 0–58 — na versão brasileira o item 9 vai de 0 a 6 (no original, 0 a 8); item "não avaliado" não soma. Correspondência aproximada com a CGI (Samara 2023): 6 · 12 · 20 · 30 · 40 · 52. |
| BPRS-A | 18 itens 0–6 (0–108); correspondência aproximada com a CGI (Leucht 2005). |
| Calgary (ECDE; Bressan 1998) | 9 itens 0–3 (0–27); > 6 sugere episódio depressivo (Addington 1996). Alerta se o item 8 > 0. |
| C-SSRS | Gravidade da ideação (1–5), intensidade (0–25), comportamentos e letalidade; risco sugerido pelo algoritmo de triagem. |

Cada escala mostra a referência da versão brasileira abaixo do formulário e no resultado.

As escalas são instrumentos de apoio e não substituem a avaliação clínica.

## Testes

```bash
npm test
```

O teste confere a pontuação e, se o Playwright estiver instalado, roda o fluxo completo no navegador:
médico → paciente → médico.

## Estrutura

```
server.js            servidor HTTP, sem dependências; dados na memória e, opcionalmente, no Redis (Upstash)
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
