# SapienTrack: deploy

Sobe o sistema inteiro num servidor Linux com Docker: site, API, assistente, banco e backup. Só o Caddy fica exposto à internet, e ele cuida do HTTPS.

```
navegador ── HTTPS ── site (Caddy) ─┬─ /          páginas do frontend
                                    ├─ /api/*     backend ── db ── backup
                                    └─ /agente/*  agente ─── OpenAI
```

## O que é preciso ter

- Um servidor Linux com [Docker](https://docs.docker.com/engine/install/) e pelo menos 2 GB de memória.
- Um domínio (ou subdomínio) com o DNS apontando para o IP do servidor. Sem isso o certificado HTTPS não é emitido.
- Portas 80 e 443 abertas no firewall.

## Primeira subida

No servidor:

```bash
git clone https://github.com/Sapien-Ex/ApontamentosSapienEx.git sapientrack
cd sapientrack/deploy
cp .env.example .env
chmod 600 .env
nano .env          # preencha; gere as senhas com: openssl rand -hex 32
docker compose up -d --build --wait
```

As tabelas são criadas sozinhas. Crie o primeiro administrador (só uma vez):

```bash
docker compose exec backend python -m app.criar_admin
```

Entre em `https://seu-dominio` e crie os outros acessos na tela **Usuários**.

## Atualizar para uma versão nova

```bash
cd sapientrack/deploy
docker compose restart backup      # faz uma cópia do banco antes
docker compose logs --tail 1 backup   # confira o "Backup salvo"
git pull
docker compose up -d --build --wait
```

As migrations novas são aplicadas sozinhas. O sistema fica fora do ar por alguns segundos.

## Backup

O serviço `backup` copia o banco ao subir e a cada 24 horas para `deploy/backups/`. Há um arquivo por dia do mês, substituído no mês seguinte.

> **Copie esses arquivos para fora do servidor com frequência.** Se o disco do servidor falhar, os backups que estão nele vão junto. Eles têm dados pessoais: guarde em lugar com acesso restrito.

Para restaurar, **trocando os dados atuais pelos da cópia**:

```bash
docker compose stop backend agente
docker compose exec backup pg_restore --clean --if-exists --single-transaction -d sapientrack /backups/sapientrack-dia-05.dump
docker compose start backend agente
```

## Quando algo der errado

```bash
docker compose ps                     # o que está de pé
docker compose logs --tail 100 backend   # ou site, agente, db, backup
```

- **Sem HTTPS:** veja `docker compose logs site`. Quase sempre o DNS ainda não aponta para o servidor, ou a porta 80 está fechada.
- **Alguém bloqueado por errar a senha:** redefina a senha dessa pessoa em **Usuários**. O bloqueio também acaba sozinho em 15 minutos.

## Cuidados

- `docker compose down` para o sistema e mantém os dados. **`docker compose down -v` apaga o banco.**
- Trocar o `JWT_SECRET` desconecta todo mundo. Faça isso se ele vazar.
- O Swagger (`/docs`) não é acessível em produção.
- Com `OPENAI_API_KEY` preenchida, as perguntas do assistente e os dados que ele consulta (nomes e horas) são enviados à OpenAI. Deixe vazia até a empresa aprovar.
