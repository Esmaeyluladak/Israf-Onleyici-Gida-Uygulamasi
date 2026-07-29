// Günlük "Bugün ne pişirsek?" hatırlatma e-postası — Resend üzerinden gönderir.
//
// Bu fonksiyon veritabanına ve Gemini'ye kendi sorgusunu atmaz: frontend zaten
// generateRecipesForUser(userId) ile tarif önerilerini üretip bu fonksiyona
// gönderir. Böylece Gemini çağrı mantığı tek bir yerde (services/ai.js) kalır.
//
// İstek gövdesi: { to: string, isim?: string, recipes: [{ ad, malzeme, süre, kalori, adımlar }] }
// Yanıt: 200 { success: true, id } | 400/502/500 { success: false, error }

import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const RESEND_FROM = "SmartPlate AI <onboarding@resend.dev>";

interface Recipe {
  ad: string;
  malzeme: string[];
  süre: number;
  kalori: number;
  adımlar: string[];
}

interface RequestBody {
  to?: string;
  isim?: string;
  recipes?: Recipe[];
}

function buildRecipeHtml(recipe: Recipe): string {
  const malzemeler = recipe.malzeme.map((m) => `<li>${m}</li>`).join("");
  const adimlar = recipe.adımlar.map((a) => `<li>${a}</li>`).join("");

  return `
    <div style="margin-bottom: 20px; padding: 16px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h3 style="margin: 0 0 8px;">${recipe.ad}</h3>
      <p style="color: #6b7280; font-size: 13px; margin: 0 0 10px;">⏱ ${recipe.süre} dk &nbsp;·&nbsp; 🔥 ${recipe.kalori} kcal</p>
      <p style="margin: 0 0 4px; font-weight: 600; font-size: 13px;">Malzemeler</p>
      <ul style="margin: 0 0 10px; padding-left: 18px; font-size: 13px;">${malzemeler}</ul>
      <p style="margin: 0 0 4px; font-weight: 600; font-size: 13px;">Yapılışı</p>
      <ol style="margin: 0; padding-left: 18px; font-size: 13px;">${adimlar}</ol>
    </div>
  `;
}

function buildEmailHtml(isim: string | undefined, recipes: Recipe[]): string {
  const selamlama = isim ? `Merhaba ${isim},` : "Merhaba,";
  const tarifler = recipes.map(buildRecipeHtml).join("");

  return `
    <div style="font-family: sans-serif; line-height: 1.5;">
      <p>${selamlama}</p>
      <p>Bugün buzdolabındaki malzemelerden hazırlayabileceğin birkaç tarif önerisi:</p>
      ${tarifler}
      <p style="color: #888; font-size: 12px;">Bu e-posta SmartPlate AI tarafından otomatik gönderilmiştir.</p>
    </div>
  `;
}

export default {
  fetch: withSupabase({ auth: "publishable" }, async (req, _ctx) => {
    if (req.method !== "POST") {
      return Response.json({ success: false, error: "Sadece POST desteklenir" }, { status: 405 });
    }

    let body: RequestBody;
    try {
      body = await req.json();
    } catch {
      return Response.json({ success: false, error: "Geçersiz JSON gövdesi" }, { status: 400 });
    }

    const { to, isim, recipes } = body;
    if (!to || !recipes || recipes.length === 0) {
      return Response.json({ success: false, error: "to ve recipes alanları zorunludur" }, { status: 400 });
    }

    if (!RESEND_API_KEY) {
      return Response.json({ success: false, error: "RESEND_API_KEY yapılandırılmamış" }, { status: 500 });
    }

    try {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [to],
          subject: "SmartPlate AI – Bugün ne pişirsek?",
          html: buildEmailHtml(isim, recipes),
        }),
      });

      const resendJson = await resendRes.json();

      if (!resendRes.ok) {
        return Response.json(
          { success: false, error: resendJson?.message ?? "Resend API hatası" },
          { status: 502 },
        );
      }

      return Response.json({ success: true, id: resendJson.id });
    } catch (err) {
      return Response.json(
        { success: false, error: err instanceof Error ? err.message : "Beklenmeyen hata" },
        { status: 500 },
      );
    }
  }),
};

/* Yerel test için:

  1. supabase/functions/.env dosyasına RESEND_API_KEY=... ekle (bkz. .env.example)
  2. supabase start
  3. supabase functions serve send-daily-recipe-email --env-file supabase/functions/.env
  4. curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/send-daily-recipe-email' \
       --header 'apiKey: <VITE_SUPABASE_ANON_KEY>' \
       --header 'Content-Type: application/json' \
       --data '{"to":"ornek@eposta.com","isim":"Esma","recipes":[{"ad":"Sütlü Tavuk Çorbası","malzeme":["Tavuk","Süt"],"süre":30,"kalori":320,"adımlar":["Haşla","Karıştır"]}]}'

*/
