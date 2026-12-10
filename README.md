# Dumnus Hub — Landing Page

Página única de conversão. **Um só objetivo: agendamento pelo WhatsApp.**
Sem menu, sem links que tiram o visitante da página. Todos os 6 botões levam
para o mesmo lugar: `wa.me/5519991030274`.

- Arquivo da página: `index.html` (tudo embutido — CSS e imagens, sem build)
- Imagens: `assets/`
- É só abrir o `index.html` no navegador ou subir a pasta em qualquer hospedagem.

---

## Estado atual

**Modo rascunho desligado.** Não há mais nenhum campo pendente na página.

Preenchido: endereço, horários, os seis serviços (corte, barba, alisamento,
acabamento, sobrancelha, hidratação), formas de pagamento (dinheiro, Pix e
cartão), crianças a partir de 2 anos, e o bloco "Quem corta" com a foto do Vitor Tavares,
barbeiro há mais de 3 anos.

Mídia em `assets/`:

| Pasta | Conteúdo |
|---|---|
| `fotos/` | 8 fotos de cortes para a galeria (800×1000) |
| `videos/` | 14 clipes de cortes com capa (carrossel) |
| `espaco/` | foto do salão e 2 vídeos do espaço, com capas |
| `vitor.jpg` | retrato do barbeiro |

Os vídeos só baixam quando alguém toca no play. Para trocar um arquivo,
mantenha o nome e a proporção.

### Preços

Na página e no agendamento, vindos de `agenda/regras.js`: corte R$ 30 · barba R$ 25 ·
sobrancelha R$ 5 · corte + bigode + sobrancelha R$ 40 · corte + barba + sobrancelha R$ 50 ·
alisamento R$ 30 · hidratação R$ 10. **O acabamento (pezinho) está como "consulte"**: não
estava na tabela de preços.

### Vale acrescentar depois

**Depoimentos.** É a única prova social que ainda falta. A seção já existe,
escondida, no fim da galeria: quando tiver 2 ou 3 avaliações reais (print do
WhatsApp ou Google), é só me mandar.

**Tempo médio de atendimento.** A pergunta "Quanto tempo demora?" foi retirada
da FAQ porque não havia resposta. Com o tempo médio do corte e da barba, ela
volta.

---

## Agendamento

Os botões "Agendar meu horário" levam para **`/agendar`**, um agendamento em 4 etapas:
**Serviço → Data e hora → Seus dados → Confirmar**. A etapa "Profissional" aparece sozinha
se houver mais de um barbeiro cadastrado.

| Arquivo | O que tem |
|---|---|
| `agenda/regras.js` | serviços, duração de cada um, horário de funcionamento, intervalo entre horários (30 min), antecedência mínima (1 h), até quantos dias à frente (30), número do WhatsApp. **É aqui que se muda qualquer regra.** |
| `agendar.html` | a página do agendamento |
| `api/horarios.js` | `GET /api/horarios?data=AAAA-MM-DD&servicos=corte,barba` → horários livres |
| `api/agendar.js` | `POST /api/agendar` → valida tudo de novo no servidor e confirma |
| `api/_lib/calendario.js` | a ponte com a agenda. **É o único arquivo que muda para ligar o Google Agenda.** |

Links diretos para um serviço, bons para anúncio: `/agendar?servico=barba` abre com a barba
já marcada (vale qualquer id de serviço em `regras.js`).

### Como funciona hoje (sem Google Agenda)

Todo horário dentro do expediente aparece livre. Na confirmação, o servidor confere de novo o
dia e o horário e abre o WhatsApp da barbearia com o pedido escrito (serviço, dia, horário,
nome, telefone, observação). O cliente só envia; a barbearia confirma por lá.

**Durações:** informadas pela barbearia: corte + sobrancelha 40 min, corte + sobrancelha +
bigode 50, barba 30, alisamento 20, pezinho 15, hidratação +15. No cardápio, o corte ficou com
35 e a sobrancelha com 5 (somam os 40), e corte + barba + sobrancelha com 70 (40 + 30).
Os cortes são um ou outro; um combo não deixa marcar junto o que já vem nele; corte e barba
separados mostram a sugestão do combo, que sai mais barato. Os horários começam de 30 em 30,
e o tempo bloqueado é o exato.

### Google Agenda

A conexão já está escrita em `api/_lib/calendario.js` e **liga sozinha** quando as três
variáveis abaixo existem na Vercel. Sem elas, o site segue em modo local (WhatsApp).

Com a agenda ligada: só aparece horário livre na agenda do dono, a confirmação é na hora
("Horário confirmado", sem WhatsApp), e cada agendamento vira um evento com serviço, valor,
nome, WhatsApp (com link) e observação. O servidor confere a agenda de novo antes de gravar,
então dois clientes não pegam o mesmo horário. Compromissos que o dono põe na agenda
(almoço, folga, consulta) bloqueiam o horário no site automaticamente.

**1. Conta de serviço (no seu Google, uma vez só)** — console.cloud.google.com
1. Crie um projeto (ex.: `dumnus-agenda`).
2. APIs e serviços → Biblioteca → **Google Calendar API** → Ativar.
3. IAM e administrador → Contas de serviço → Criar. Nome: `agenda-site`. Sem papéis.
4. Abra a conta criada → Chaves → Adicionar chave → JSON. Baixa um arquivo `.json`.
   **Não coloque esse arquivo no projeto nem mande por WhatsApp.**

**2. Compartilhar a agenda (no Google Agenda do dono)**
calendar.google.com no computador → ⚙ Configurações → na esquerda, a agenda dele →
Compartilhar com pessoas específicas → Adicionar → o e-mail da conta de serviço
(`...@...iam.gserviceaccount.com`) → permissão **Fazer alterações nos eventos**.
Na mesma página, em "Integrar agenda", está o **ID da agenda** (na principal, é o Gmail dele).

**3. Variáveis na Vercel** — projeto → Settings → Environment Variables

| Nome | Valor |
|---|---|
| `GOOGLE_CALENDAR_ID` | o ID da agenda (passo 2) |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | o `client_email` do arquivo `.json` |
| `GOOGLE_PRIVATE_KEY` | o `private_key` do arquivo `.json`, inteiro, de `-----BEGIN` a `END PRIVATE KEY-----` |

Depois: Deployments → os três pontinhos do último → **Redeploy**. As variáveis só valem num
deploy novo.

**Para desligar:** o dono para de compartilhar a agenda com a conta de serviço.

**Ponto de atenção:** com a agenda ligada, qualquer pessoa pode marcar horário sem
confirmação. Se aparecer agendamento falso, a próxima camada é confirmar pelo WhatsApp do
cliente antes de gravar.

---

## Garantia e SEO local

**Garantia de ajuste gratuito.** Procure por `SECAO 10` no `index.html`. Está
pronta, comentada. É a resposta mais forte para o "e se eu não gostar do corte"
— só ative se for honrar o prazo.

**SEO local (JSON-LD).** Ativo no fim do arquivo, com nome, endereço, CEP,
telefone, horários, faixa de preço, formas de pagamento e o barbeiro.

---

## Subir na Vercel

O site é estático, sem build. A Vercel serve a pasta direto.

### 1. Importe o repositório

Entre em **https://vercel.com/new**, conecte sua conta do GitHub e escolha o
repositório `manovares/dummnus`.

Na tela de configuração, deixe tudo como vem:

| Campo | Valor |
|---|---|
| Framework Preset | **Other** |
| Build Command | *(vazio)* |
| Output Directory | *(vazio — a raiz)* |
| Install Command | *(vazio)* |

Clique em **Deploy**. Em menos de um minuto o site está no ar.

### 2. Aponte para a branch certa

O código está na branch `claude/peaceful-fermi-imcsp5`, e a Vercel publica a
branch de produção (por padrão `main`, que este repositório ainda não tem).

Em **Settings → Git → Production Branch**, troque para
`claude/peaceful-fermi-imcsp5` e salve. A partir daí, todo push nessa branch
republica o site sozinho.

### 3. Domínio

A Vercel dá um endereço `.vercel.app` de graça, que já serve para anunciar.
Para usar um domínio próprio (ex: `www.dummnushub.com.br`), compre o domínio e
aponte em **Settings → Domains**; a Vercel mostra os registros de DNS a criar
e emite o certificado HTTPS sozinha.

### Antes de divulgar o link

Abra o endereço `.vercel.app` no celular, toque num botão e confira que abre o
WhatsApp certo. Dê play num clipe. Pronto para anunciar.
