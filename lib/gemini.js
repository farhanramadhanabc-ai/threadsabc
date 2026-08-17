async function generateContent({ apiKey, model, brief, tone, count = 3, language = 'Bahasa Indonesia' }) {
  if (!apiKey) throw new Error('Gemini API key belum dikonfigurasi.');
  const prompt = `Kamu adalah copywriter affiliate untuk Threads. Buat ${count} variasi post Threads berdasarkan brief berikut:\n${brief}\n\nTone: ${tone}. Bahasa: ${language}. Setiap variasi harus natural, singkat, tidak membuat klaim palsu, tidak mengarang diskon/benefit yang tidak ada di brief, maksimal 500 karakter. Pisahkan variasi dengan delimiter persis: ---VARIANT---. Jangan beri penjelasan tambahan.`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Gemini API error ${response.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('')?.trim();
  if (!text) throw new Error('Gemini tidak mengembalikan teks.');
  return text.split('---VARIANT---').map(x => x.trim()).filter(Boolean).slice(0, count);
}

async function testConnection({ apiKey, model }) {
  const result = await generateContent({ apiKey, model, brief: 'Balas hanya dengan kata OK', tone: 'netral', count: 1, language: 'Bahasa Indonesia' });
  return { ok: true, preview: result[0] };
}
module.exports = { generateContent, testConnection };
