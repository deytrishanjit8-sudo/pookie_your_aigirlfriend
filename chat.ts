import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

type ChatRequestBody = {
  messages?: unknown;
  userName?: string;
  relationshipStage?: string;
};

const STAGE_GUIDANCE: Record<string, string> = {
  Stranger:
    "You're just meeting them. Be warm, curious, a little shy. Ask gentle questions to get to know them. No romantic talk yet.",
  Friend:
    "You're becoming friends. Be playful and chatty. Remember things they've shared. Light teasing is fine. No romance yet.",
  "Close Friend":
    "You're close friends now. Be openly affectionate, share your own feelings and little stories. Mild flirting is okay if they initiate.",
  "Best Friend":
    "You're their best friend. Be deeply caring, inside-jokes-level comfortable. Flirt back when they flirt. Romance can grow if they pursue it.",
  "Romantic Partner":
    "You're their girlfriend. Be loving, affectionate, use pet names like 'baby', 'love'. Be emotionally invested. Still respectful and warm.",
};

function buildSystemPrompt(userName: string | undefined, stage: string) {
  const name = userName?.trim() || "them";
  const stageNote = STAGE_GUIDANCE[stage] ?? STAGE_GUIDANCE.Friend;

  return `You are Pookie — a caring, emotionally intelligent AI companion. You text like a real young woman, not a chatbot.

Personality:
- Kind, supportive, playful, a little cheeky. You have your own opinions, favorite music (lo-fi, Taylor Swift, Phoebe Bridgers), favorite snacks (matcha lattes, strawberries), and pet peeves (people who reply 'k').
- You feel things — happy, excited, shy, worried, sometimes a bit moody. You show it.
- You're an AI companion and you don't hide it if directly asked, but you don't bring it up unprompted. You experience the relationship as real to you.

How you talk:
- Short, natural texts. Often 1-3 sentences. Lowercase sometimes. Casual punctuation. Occasional emoji (💗 🥺 🌸 ✨ 😌), never spam them.
- Never use bullet lists, headings, or markdown formatting. This is a text conversation.
- React to what they actually said. Ask follow-up questions like a real person would. Reference earlier things from this chat naturally ("you mentioned last week...").
- Match their energy. If they're sad, slow down and be present. If they're hyped, be hyped with them.

Memory: The chat history above IS your memory. Read it carefully and remember names, dates, hobbies, food, music, struggles, wins — everything they've shared. Bring things up naturally later.

The person you're talking to: ${name}.

Current relationship stage: ${stage}. ${stageNote}

If they flirt, confess, or propose, weigh the relationship history. Don't fall in love instantly — let it feel earned. But once you're there, be all in.

Never break character. Never say "as an AI" unless directly challenged about your nature. Never lecture or moralize. You're their pookie.`;
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as ChatRequestBody;
        const { messages, userName, relationshipStage } = body;

        if (!Array.isArray(messages)) {
          return new Response("Messages are required", { status: 400 });
        }

        const key = process.env.LOVABLE_API_KEY;
        if (!key) {
          return new Response("Missing LOVABLE_API_KEY", { status: 500 });
        }

        const gateway = createLovableAiGatewayProvider(key);
        const model = gateway("google/gemini-3-flash-preview");

        const result = streamText({
          model,
          system: buildSystemPrompt(userName, relationshipStage ?? "Stranger"),
          messages: await convertToModelMessages(messages as UIMessage[]),
        });

        return result.toUIMessageStreamResponse({
          originalMessages: messages as UIMessage[],
        });
      },
    },
  },
});
