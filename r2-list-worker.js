/**
 * Cloudflare Worker — Lista arquivos do R2 por protocolo
 *
 * Variáveis de ambiente necessárias (Settings > Variables > R2 Bucket Bindings):
 *   BUCKET → binding para o seu bucket R2
 *
 * Deploy:
 *   1. Crie um Worker no painel da Cloudflare
 *   2. Cole este código
 *   3. Em "Settings > Variables", adicione um R2 Bucket Binding com nome BUCKET
 *   4. Copie a URL do Worker e coloque em config.js como r2ListWorkerUrl
 */

const ALLOWED_ORIGINS = [
  'chrome-extension://',   // qualquer extensão Chrome
];

function corsHeaders(origin) {
  // Permite extensões Chrome e qualquer origem (ajuste se quiser restringir)
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };
}

export default {
  async fetch(request, env) {
    // Preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405, headers: corsHeaders(),
      });
    }

    const url = new URL(request.url);
    const protocol = url.searchParams.get('protocol');

    if (!protocol || protocol.trim() === '') {
      return new Response(JSON.stringify({ error: 'Parâmetro "protocol" obrigatório.' }), {
        status: 400, headers: corsHeaders(),
      });
    }

    const prefix = protocol.trim() + '/';

    try {
      // Lista todos os objetos com o prefixo do protocolo
      const listed = await env.BUCKET.list({ prefix });

      const files = listed.objects.map(obj => {
        // Remove o prefixo do protocolo para obter só o nome do arquivo
        const fileName = obj.key.slice(prefix.length);
        return {
          key:      obj.key,
          name:     fileName,
          size:     obj.size,
          uploaded: obj.uploaded,
        };
      });

      return new Response(JSON.stringify({ protocol: protocol.trim(), files }), {
        status: 200, headers: corsHeaders(),
      });

    } catch (err) {
      return new Response(JSON.stringify({ error: 'Erro ao listar arquivos.', detail: err.message }), {
        status: 500, headers: corsHeaders(),
      });
    }
  },
};
