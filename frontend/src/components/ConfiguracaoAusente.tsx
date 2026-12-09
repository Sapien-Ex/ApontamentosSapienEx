export function ConfiguracaoAusente() {
  return (
    <main className="mx-auto mt-24 max-w-lg rounded-xl border border-red-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-red-700">VITE_API_URL não configurada</h1>
      <p className="mt-2 text-sm text-slate-600">
        Crie o arquivo <code>frontend/.env</code> a partir do exemplo e reinicie o{' '}
        <code>npm run dev</code>:
      </p>
      <pre className="mt-3 rounded bg-slate-100 p-3 text-sm">Copy-Item .env.example .env</pre>
    </main>
  )
}
