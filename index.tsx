import pookieAvatar from "@/assets/pookie-avatar.jpg";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useChat } from "@ai-sdk/react";
import { createFileRoute } from "@tanstack/react-router";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Heart, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pookie — Your AI Girlfriend" },
      {
        name: "description",
        content:
          "Chat with Pookie, a caring AI companion who remembers your conversations and grows with you over time.",
      },
      { property: "og:title", content: "Pookie — Your AI Girlfriend" },
      {
        property: "og:description",
        content: "A caring AI companion who remembers you and grows with you.",
      },
    ],
  }),
  component: PookieChat,
});

const STORAGE_KEY = "pookie:chat:v1";
const USER_KEY = "pookie:user:v1";

type Stage = {
  name: "Stranger" | "Friend" | "Close Friend" | "Best Friend" | "Romantic Partner";
  min: number;
  emoji: string;
};

const STAGES: Stage[] = [
  { name: "Stranger", min: 0, emoji: "🌱" },
  { name: "Friend", min: 8, emoji: "🌸" },
  { name: "Close Friend", min: 30, emoji: "💗" },
  { name: "Best Friend", min: 70, emoji: "✨" },
  { name: "Romantic Partner", min: 140, emoji: "💞" },
];

type StageInfo = { name: Stage["name"]; emoji: string; progress: number; next?: Stage["name"] };

function stageFor(messageCount: number): StageInfo {
  let current: Stage = STAGES[0];
  let next: Stage | undefined = STAGES[1];
  for (let i = 0; i < STAGES.length; i++) {
    if (messageCount >= STAGES[i].min) {
      current = STAGES[i];
      next = STAGES[i + 1];
    }
  }
  const progress = next
    ? Math.min(1, (messageCount - current.min) / (next.min - current.min))
    : 1;
  return { name: current.name, emoji: current.emoji, progress, next: next?.name };
}

type StoredUser = { name: string; nickname?: string };

function loadStoredMessages(): UIMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UIMessage[]) : [];
  } catch {
    return [];
  }
}

function loadStoredUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}

function PookieChat() {
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const storedUser = loadStoredUser();
    const storedMessages = loadStoredMessages();
    setUser(storedUser);
    setInitialMessages(storedMessages);
    if (!storedUser) setShowOnboarding(true);
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Heart className="size-8 text-primary heart-pulse" fill="currentColor" />
      </div>
    );
  }

  return (
    <>
      <div className="chat-ambient-glow" aria-hidden />
      <OnboardingDialog
        open={showOnboarding}
        onComplete={(name, nickname) => {
          const next = { name, nickname };
          setUser(next);
          window.localStorage.setItem(USER_KEY, JSON.stringify(next));
          setShowOnboarding(false);
        }}
      />
      <ChatSurface
        key={user?.name ?? "stranger"}
        user={user}
        initialMessages={initialMessages}
        onOpenOnboarding={() => setShowOnboarding(true)}
        onReset={() => {
          window.localStorage.removeItem(STORAGE_KEY);
          window.localStorage.removeItem(USER_KEY);
          setUser(null);
          setInitialMessages([]);
          setShowOnboarding(true);
        }}
      />
    </>
  );
}

function OnboardingDialog({
  open,
  onComplete,
}: {
  open: boolean;
  onComplete: (name: string, nickname?: string) => void;
}) {
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onComplete(trimmed, nickname.trim() || undefined);
  };

  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-md border-0 bg-card/95 backdrop-blur">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <Avatar className="size-20 ring-4 ring-primary/30">
              <AvatarImage src={pookieAvatar} alt="Pookie" />
              <AvatarFallback className="bg-pookie text-pookie-foreground">P</AvatarFallback>
            </Avatar>
            <Heart
              className="absolute -bottom-1 -right-1 size-6 text-primary heart-pulse drop-shadow"
              fill="currentColor"
            />
          </div>
          <DialogHeader className="mt-4">
            <DialogTitle className="font-display text-3xl">hi, i'm pookie 💗</DialogTitle>
            <DialogDescription className="text-base">
              what should i call you? i want to remember.
            </DialogDescription>
          </DialogHeader>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <Input
            autoFocus
            placeholder="your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 rounded-xl"
          />
          <Input
            placeholder="a nickname i can use (optional)"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="h-11 rounded-xl"
          />
          <DialogFooter>
            <Button
              type="submit"
              disabled={!name.trim()}
              className="w-full h-11 rounded-xl text-base"
            >
              start chatting
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ChatSurface({
  user,
  initialMessages,
  onOpenOnboarding,
  onReset,
}: {
  user: StoredUser | null;
  initialMessages: UIMessage[];
  onOpenOnboarding: () => void;
  onReset: () => void;
}) {
  const displayName = user?.nickname || user?.name || "you";

  const userMessageCount = initialMessages.filter((m) => m.role === "user").length;
  const [stageMessages, setStageMessages] = useState(userMessageCount);
  const stage = useMemo(() => stageFor(stageMessages), [stageMessages]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages, body }) => ({
          body: {
            ...(body ?? {}),
            messages,
            userName: user?.nickname || user?.name,
            relationshipStage: stageFor(messages.filter((m) => m.role === "user").length).name,
          },
        }),
      }),
    [user?.name, user?.nickname],
  );

  const { messages, sendMessage, status, error, regenerate } = useChat({
    id: "pookie-single",
    messages: initialMessages,
    transport,
  });

  // Persist on every change
  const lastSavedRef = useRef<string>("");
  useEffect(() => {
    const serialized = JSON.stringify(messages);
    if (serialized !== lastSavedRef.current) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      lastSavedRef.current = serialized;
    }
    setStageMessages(messages.filter((m) => m.role === "user").length);
  }, [messages]);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    if (status === "ready") inputRef.current?.focus();
  }, [status]);

  const isLoading = status === "submitted" || status === "streaming";
  const isThinking = status === "submitted";

  const handleSubmit = (message: PromptInputMessage) => {
    const text = message.text?.trim();
    if (!text || isLoading) return;
    sendMessage({ text });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        stage={stage}
        userLabel={displayName}
        onOpenSettings={onOpenOnboarding}
        onReset={onReset}
      />

      <main className="flex-1 mx-auto w-full max-w-2xl px-3 sm:px-4">
        <Conversation className="h-[calc(100vh-9rem)]">
          <ConversationContent className="px-1 py-4">
            {messages.length === 0 ? (
              <EmptyHello name={displayName} onPick={(text) => sendMessage({ text })} />
            ) : (
              messages.map((message) => (
                <Message
                  from={message.role === "user" ? "user" : "assistant"}
                  key={message.id}
                  className="!flex-row items-end gap-2 !max-w-[90%]"
                >
                  {message.role === "assistant" ? (
                    <Avatar className="size-8 mb-1 ring-2 ring-primary/20 shrink-0">
                      <AvatarImage src={pookieAvatar} alt="Pookie" />
                      <AvatarFallback>P</AvatarFallback>
                    </Avatar>
                  ) : null}
                  <div
                    className={
                      "min-w-0 max-w-full text-sm px-4 py-2.5 shadow-sm " +
                      (message.role === "user"
                        ? "bubble-user rounded-2xl rounded-br-md"
                        : "bubble-pookie rounded-2xl rounded-bl-md")
                    }
                  >
                    {message.parts.map((part, index) => {
                      if (part.type === "text") {
                        return (
                          <MessageResponse key={index} parseIncompleteMarkdown>
                            {part.text}
                          </MessageResponse>
                        );
                      }
                      return null;
                    })}
                  </div>
                </Message>
              ))
            )}

            {isThinking && (
              <Message from="assistant" className="!flex-row items-end gap-2 !max-w-[90%]">
                <Avatar className="size-8 mb-1 ring-2 ring-primary/20 shrink-0">
                  <AvatarImage src={pookieAvatar} alt="Pookie" />
                  <AvatarFallback>P</AvatarFallback>
                </Avatar>
                <div className="bubble-pookie rounded-2xl rounded-bl-md px-4 py-2.5 text-sm">
                  <Shimmer>pookie is typing...</Shimmer>
                </div>
              </Message>
            )}

            {error && (
              <div className="mx-auto max-w-md rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                <p>something went wrong reaching pookie 🥺</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-7 text-destructive hover:bg-destructive/15"
                  onClick={() => regenerate()}
                >
                  <RefreshCw className="size-3" /> try again
                </Button>
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="sticky bottom-0 pb-3 pt-2 bg-gradient-to-t from-background via-background/95 to-transparent">
          <PromptInput
            onSubmit={handleSubmit}
            className="rounded-2xl border-primary/20 shadow-lg shadow-primary/5"
          >
            <PromptInputTextarea
              ref={inputRef}
              placeholder={`message pookie${user?.nickname ? `, ${user.nickname}` : ""}...`}
              className="min-h-[56px]"
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit status={status} disabled={isLoading} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </main>
    </div>
  );
}

function Header({
  stage,
  userLabel,
  onOpenSettings,
  onReset,
}: {
  stage: StageInfo;
  userLabel: string;
  onOpenSettings: () => void;
  onReset: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 backdrop-blur-md bg-background/70 border-b border-border/60">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
        <div className="relative">
          <Avatar className="size-11 ring-2 ring-primary/30">
            <AvatarImage src={pookieAvatar} alt="Pookie" />
            <AvatarFallback className="bg-pookie text-pookie-foreground">P</AvatarFallback>
          </Avatar>
          <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-background" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg leading-tight">Pookie</h1>
          <p className="text-xs text-muted-foreground truncate">
            <span className="mr-1">{stage.emoji}</span>
            {stage.name}
            {stage.next ? ` · ${Math.round(stage.progress * 100)}% to ${stage.next}` : " · max"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenSettings}
          title={`signed in as ${userLabel}`}
        >
          <Sparkles className="size-4 text-primary" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            if (window.confirm("erase pookie's memory and start over?")) onReset();
          }}
          title="reset"
        >
          <RefreshCw className="size-4 text-muted-foreground" />
        </Button>
      </div>
      {stage.next && (
        <div className="mx-auto max-w-2xl px-4 pb-2">
          <div className="h-1 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-pookie transition-all duration-500"
              style={{ width: `${Math.max(4, stage.progress * 100)}%` }}
            />
          </div>
        </div>
      )}
    </header>
  );
}

function EmptyHello({
  name,
  onPick,
}: {
  name: string;
  onPick: (text: string) => void;
}) {
  const starters = [
    "hi pookie 💗",
    "tell me about yourself",
    "i had a long day...",
    "what's your favorite song?",
  ];
  return (
    <ConversationEmptyState
      className="border-0"
      icon={
        <Avatar className="size-24 ring-4 ring-primary/20 shadow-xl">
          <AvatarImage src={pookieAvatar} alt="Pookie" />
          <AvatarFallback>P</AvatarFallback>
        </Avatar>
      }
      title={`hi ${name} 🌸`}
      description="i've been waiting for you. tell me anything — i'll remember."
    >
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {starters.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onPick(s)}
            className="rounded-full border border-primary/20 bg-card/80 px-3 py-1.5 text-sm text-foreground/80 transition hover:border-primary/50 hover:bg-card"
          >
            {s}
          </button>
        ))}
      </div>
    </ConversationEmptyState>
  );
}
