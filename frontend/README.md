# SapienTrack: frontend

Interface do SapienTrack (apontamento de horas da SapienEx). React + TypeScript + Vite, Tailwind v4, TanStack Query, Axios, React Hook Form + Zod.

## Como rodar (PowerShell)

Pré-requisitos: Node 20+ e a API rodando em `http://127.0.0.1:8000` (veja o `backend`).

```powershell
cd frontend
Copy-Item .env.example .env   # só na primeira vez
npm install                   # só na primeira vez
npm run dev                   # http://localhost:5173
```

A porta 5173 é fixa (`strictPort`), porque o CORS da API libera essa origem por padrão (`CORS_ORIGINS` no `.env` da raiz). Se a porta estiver ocupada, o Vite para com erro em vez de subir em outra porta.

## Scripts

| Comando           | O que faz                                      |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Servidor de desenvolvimento                    |
| `npm run build`   | Checagem de tipos (`tsc -b`) + build em `dist` |
| `npm run lint`    | oxlint, falha em qualquer warning              |
| `npm test`        | Testes dos utilitários (Vitest)                |
| `npm run preview` | Serve o build de `dist`                        |

## Organização

```
src/
  lib/          api (Axios), queryClient, datas, horas, erros (+ testes)
  services/     chamadas à API e hooks do TanStack Query
  types/        contrato da API
  components/   layout e componentes de interface
  pages/        funcionarios/ e apontamentos/
```

## Regras importantes

- **Rotas com barra no fim** (`/funcionarios/`, `/apontamentos/`). Sem a barra o FastAPI responde 307 e o redirect quebra com CORS.
- **Datas** são texto `YYYY-MM-DD`. Nunca use `new Date("YYYY-MM-DD")`: ele lê como UTC e mostra o dia anterior no Brasil. Veja `lib/datas.ts`.
- **Horas**: `total_horas` chega como texto (`"8.25"`). Para somar, converta para centésimos inteiros (`825`) com `paraCentesimos`; nunca some floats. O total em horas e minutos soma os minutos exatos dos horários, então pode diferir em alguns centésimos da soma decimal do backend, que arredonda cada dia.
- **Assistente (IA)**: widget no canto superior direito e página `/assistente`, com a mesma conversa (`components/agente/`). O visual é o `components/ui/ai-composer.tsx`, adaptado do AIComposer do 21st.dev. Ele chama o servidor do agente (`VITE_AGENTE_URL`, porta 8001), nunca a OpenAI direto, porque a chave não pode ir para o navegador.
- **Validação**: o front só exige os campos obrigatórios. Ordem dos horários, almoço incompleto, dia repetido e funcionário inativo são validados pelo backend, e a mensagem dele aparece na tela (`lib/erros.ts`).
