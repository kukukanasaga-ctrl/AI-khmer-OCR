import { useCallback, useState, useEffect } from "react";
import type { Message } from "../types/chat";
import type { AiProvider } from "../features/provider/providerSlice";
import type { ChatState } from "../features/chat/chatSlice";
import { ImageLightbox, type LightboxState } from "./chat/ImageLightbox";
import { MessageBubble } from "./chat/MessageBubble";

interface ChatContainerProps {
  messages: Message[];
  isStreaming: boolean;
  processingStage: ChatState["processingStage"];
  generationError: string | null;
  generationStopped: boolean;
  onRetry: () => void;
  /** Answers the last message again, replacing the latest reply. */
  onRegenerate: () => void;
  provider: AiProvider;
}

export default function ChatContainer({
  messages,
  isStreaming,
  processingStage,
  generationError,
  generationStopped,
  onRetry,
  onRegenerate,
  provider,
}: ChatContainerProps) {
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  // Stable, so a new token does not re-render every bubble through a fresh callback.
  const openImageGallery = useCallback((images: string[], index: number) => {
    setLightbox({ images, index });
  }, []);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightbox) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowLeft" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index - 1 + prev.images.length) % prev.images.length,
              }
            : null,
        );
      }
      if (e.key === "ArrowRight" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index + 1) % prev.images.length,
              }
            : null,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightbox]);

  return (
    <>
      {/* Fullscreen Image Lightbox */}
      {lightbox && <ImageLightbox lightbox={lightbox} setLightbox={setLightbox} />}

      {/* Centered reading container */}
      <div className="mx-auto w-full max-w-[820px] space-y-6 pb-10 pt-5 sm:space-y-7">
        {messages.map((m, i) => (
          <MessageBubble
            onRegenerate={
              i === messages.length - 1 && m.role === "assistant" && !isStreaming && !generationError && !generationStopped
                ? onRegenerate
                : undefined
            }
            key={`${m.role}-${m.timestamp || i}-${i}`}
            message={m}
            isLast={i === messages.length - 1}
            isStreaming={isStreaming}
            processingStage={i === messages.length - 1 ? processingStage : null}
            generationError={i === messages.length - 1 ? generationError : null}
            generationStopped={i === messages.length - 1 && generationStopped}
            onRetry={onRetry}
            messageIndex={i}
            provider={provider}
            onOpenImageGallery={openImageGallery}
          />
        ))}

      </div>
    </>
  );
}
