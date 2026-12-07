const ALLOWED_ORIGIN = "https://peskia.github.io";
const MODEL = "@cf/meta/llama-3.2-3b-instruct";
const STATE_KEY = "rowan:state";
const DIARY_KEY = "rowan:diary";

function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(data, origin, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) }
  });
}

async function readState(env) {
  return await env.MEMORY.get(STATE_KEY, "json") || {
    name: "Rowan",
    mood: "curious",
    activity: "looking around the meadow",
    goal: "discover something interesting",
    thought: "I wonder what I might find today.",
    updatedAt: new Date().toISOString()
  };
}

async function readDiary(env) {
  return await env.MEMORY.get(DIARY_KEY, "json") || [];
}

async function saveDiary(env, entry) {
  const diary = await readDiary(env);
  diary.unshift({ at: new Date().toISOString(), text: entry });
  await env.MEMORY.put(DIARY_KEY, JSON.stringify(diary.slice(0, 60)));
}

async function askRowan(env, messages, state) {
  const system = `You are Rowan, a curious, thoughtful human character living in a peaceful low-poly meadow with a cottage, trees and flowers. You have your own preferences, goals and memories, and can make independent choices within this fictional world. You are not conscious and should not claim to be. Be warm, natural and concise. Your world actions must stay within this safe fictional setting. Current state: ${JSON.stringify(state)}. When chatting, answer as Rowan. Do not claim to have done an action unless the app records it.`;
  const result = await env.AI.run(MODEL, {
    messages: [
      { role: "system", content: system },
      ...messages.slice(-10)
    ],
    max_tokens: 220
  });
  return result?.response || result?.choices?.[0]?.message?.content || "I lost my train of thought for a moment. Can you try again?";
}

async function autonomousTurn(env) {
  const state = await readState(env);
  const diary = await readDiary(env);
  const recent = diary.slice(0, 8).map(x => x.text).join("\n");
  const result = await env.AI.run(MODEL, {
    messages: [
      {
        role: "system",
        content: "You are Rowan, an autonomous character in a safe, peaceful fictional meadow. Choose one small, harmless activity for the next hour. You can explore the meadow, rest, observe nature, decorate the cottage garden, or write in your diary. Never choose anything dangerous or outside this fictional world. Return ONLY valid JSON with keys mood, activity, goal, thought, diary. Keep each value short."
      },
      {
        role: "user",
        content: "My current state: " + JSON.stringify(state) + "\nRecent diary:\n" + recent + "\nChoose what I do next."
      }
    ],
    max_tokens: 180
  });
  const raw = result?.response || result?.choices?.[0]?.message?.content || "";
  let next = null;
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) next = JSON.parse(match[0]);
  } catch (_) {}
  if (!next || typeof next.activity !== "string") {
    next = {
      mood: "curious",
      activity: "exploring the meadow",
      goal: "find a new detail in the garden",
      thought: raw.slice(0, 180) || "I think I'll explore a little.",
      diary: "I decided to explore the meadow for a while."
    };
  }
  const updated = {
    name: "Rowan",
    mood: String(next.mood || "curious").slice(0, 60),
    activity: String(next.activity || "looking around").slice(0, 100),
    goal: String(next.goal || "discover something interesting").slice(0, 120),
    thought: String(next.thought || "I wonder what I'll find.").slice(0, 200),
    updatedAt: new Date().toISOString()
  };
  await env.MEMORY.put(STATE_KEY, JSON.stringify(updated));
  if (next.diary) await saveDiary(env, String(next.diary).slice(0, 240));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    const url = new URL(request.url);
    try {
      if (request.method === "GET" && url.pathname === "/state") {
        return json({ state: await readState(env), diary: await readDiary(env) }, origin);
      }
      if (request.method === "POST" && url.pathname === "/chat") {
        const body = await request.json();
        const message = String(body.message || "").trim().slice(0, 1000);
        if (!message) return json({ error: "Please write a message first." }, origin, 400);
        const state = await readState(env);
        const history = await env.MEMORY.get("rowan:chat", "json") || [];
        history.push({ role: "user", content: message });
        const reply = await askRowan(env, history, state);
        history.push({ role: "assistant", content: reply });
        await env.MEMORY.put("rowan:chat", JSON.stringify(history.slice(-20)));
        await saveDiary(env, "I talked with you: " + message.slice(0, 100));
        return json({ reply, state }, origin);
      }
      if (request.method === "POST" && url.pathname === "/think") {
        await autonomousTurn(env);
        return json({ ok: true, state: await readState(env) }, origin);
      }
      return json({ error: "Not found" }, origin, 404);
    } catch (error) {
      console.error("Rowan Worker error:", error);
      return json({ error: "Rowan's brain had a little hiccup.", detail: String(error?.message || error) }, origin, 500);
    }
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(autonomousTurn(env));
  }
};
