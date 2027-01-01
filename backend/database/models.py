"""SQLAlchemy Database Models for Sastra AI (PostgreSQL)."""
import time
from sqlalchemy import Column, String, Float, Integer, Text, Boolean, ForeignKey, Index, JSON, LargeBinary
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class UserDB(Base):
    """User account model stored in PostgreSQL."""
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    email = Column(String(128), unique=True, index=True, nullable=False)
    name = Column(String(128), nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(32), default="member", nullable=False)  # admin, member, guest
    status = Column(String(32), default="active", server_default="active", nullable=False)  # active, locked
    avatar = Column(Text, nullable=True)
    created_at = Column(Float, default=time.time, nullable=False)
    updated_at = Column(Float, default=time.time, onupdate=time.time, nullable=False)

    # Subscription / payment state
    plan = Column(String(32), default="free", server_default="free", nullable=False)  # free, pro, team
    subscription_status = Column(String(32), default="inactive", server_default="inactive", nullable=False)  # inactive, active, cancelled
    subscription_expires_at = Column(Float, nullable=True)

    # Relationships
    sessions = relationship("ChatSessionDB", back_populates="user", cascade="all, delete-orphan")


class CustomProviderDB(Base):
    """Custom and system AI model endpoints configuration."""
    __tablename__ = "custom_providers"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    type = Column(String(32), default="custom", nullable=False)  # builtin, custom
    status = Column(String(32), default="active", nullable=False)  # active, inactive
    base_url = Column(String(512), nullable=False)
    model = Column(String(128), nullable=False)
    api_key = Column(String(512), nullable=True)
    latency_ms = Column(Float, default=0.0, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(Float, default=time.time, nullable=False)


class ActivityLogDB(Base):
    """Telemetry and activity audit logs."""
    __tablename__ = "activity_logs"

    id = Column(String(64), primary_key=True, index=True)
    timestamp = Column(Float, default=time.time, index=True, nullable=False)
    action = Column(String(128), index=True, nullable=False)
    user_email = Column(String(128), index=True, nullable=False)
    provider = Column(String(64), default="gemini", nullable=False)
    status_code = Column(Integer, default=200, nullable=False)
    latency_ms = Column(Float, default=0.0, nullable=False)
    tokens_est = Column(Integer, default=0, nullable=False)
    details = Column(Text, nullable=True)


class ChatSessionDB(Base):
    """User chat session thread."""
    __tablename__ = "chat_sessions"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    title = Column(String(256), nullable=False, default="New Conversation")
    created_at = Column(Float, default=time.time, nullable=False)
    updated_at = Column(Float, default=time.time, onupdate=time.time, nullable=False)

    user = relationship("UserDB", back_populates="sessions")
    messages = relationship("ChatMessageDB", back_populates="session", cascade="all, delete-orphan")


class ChatMessageDB(Base):
    """Individual message stored in PostgreSQL."""
    __tablename__ = "chat_messages"

    id = Column(String(64), primary_key=True, index=True)
    session_id = Column(String(64), ForeignKey("chat_sessions.id", ondelete="CASCADE"), index=True, nullable=False)
    role = Column(String(32), nullable=False)  # user, assistant, system
    content = Column(Text, nullable=False)
    mode = Column(String(32), default="chat", nullable=False)
    provider = Column(String(64), default="gemini", nullable=False)
    created_at = Column(Float, default=time.time, nullable=False)

    session = relationship("ChatSessionDB", back_populates="messages")


class ChatTurnDB(Base):
    """One user message and the AI's reply.

    Serves two purposes: the conversation context sent back to the model for a
    session, and the per-user transcript shown in the admin portal. Keyed by
    email rather than a users.id foreign key because guests have no account row.
    """
    __tablename__ = "chat_turns"

    id = Column(String(64), primary_key=True)
    timestamp = Column(Float, default=time.time, nullable=False)
    user_email = Column(String(128), nullable=False)
    session_id = Column(String(64), nullable=False, default="")
    user_message = Column(Text, nullable=False, default="")
    ai_response = Column(Text, nullable=False, default="")
    # Base64 data URLs the user attached to this turn (data:image/...;base64,...),
    # so the transcript can re-render previews after a logout/login or on another
    # device. Empty list for text-only turns.
    images = Column(JSON, nullable=False, default=list)
    provider = Column(String(64), nullable=False, default="gemini")
    model = Column(String(128), nullable=False, default="")
    tokens_used = Column(Integer, nullable=False, default=0)
    tool_calls = Column(JSON, nullable=False, default=list)
    has_document = Column(Boolean, nullable=False, default=False)
    # Set when the user clears a conversation: the turn stays in the admin
    # transcript but is no longer sent to the model as context.
    context_cleared = Column(Boolean, nullable=False, default=False)

    __table_args__ = (
        Index("ix_chat_turns_user_time", "user_email", "timestamp"),
        Index("ix_chat_turns_session_user", "session_id", "user_email"),
    )


class DemoRequestDB(Base):
    """A "Book Demo" contact request submitted from the public site."""
    __tablename__ = "demo_requests"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    email = Column(String(128), index=True, nullable=False)
    message = Column(Text, nullable=True)
    status = Column(String(32), default="new", nullable=False)  # new, contacted, closed
    created_at = Column(Float, default=time.time, index=True, nullable=False)


class AppMetaDB(Base):
    """Small key/value table for one-off markers such as completed data imports."""
    __tablename__ = "app_meta"

    key = Column(String(64), primary_key=True)
    value = Column(Text, nullable=False, default="")


class NewsStoryDB(Base):
    """Deduplicated public headline metadata collected by the hourly worker."""
    __tablename__ = "news_stories"

    id = Column(String(64), primary_key=True)
    title = Column(Text, nullable=False)
    url = Column(Text, nullable=False)
    source = Column(String(256), nullable=False)
    region = Column(String(32), nullable=False, index=True)
    sector = Column(String(64), nullable=False, index=True)
    published_at = Column(Float, nullable=False, index=True)
    first_seen_at = Column(Float, nullable=False)
    last_seen_at = Column(Float, nullable=False, index=True)
    # The publisher's site (Google News links are redirects), the headline's language, and the
    # feed's own excerpt when a publisher provides one.
    source_url = Column(Text, nullable=False, default="", server_default="")
    language = Column(String(8), nullable=False, default="en", server_default="en")
    excerpt = Column(Text, nullable=False, default="", server_default="")
    # The article text the summary is written from (from the feed's full text, or read by the
    # collector), the publisher's own link when `url` is a Google News redirect, the article's
    # photo, and when the collector last tried to read the article (0 = never).
    article_text = Column(Text, nullable=False, default="", server_default="")
    article_url = Column(Text, nullable=False, default="", server_default="")
    image_url = Column(Text, nullable=False, default="", server_default="")
    fetched_at = Column(Float, nullable=False, default=0, server_default="0")
    # The story's own videos as a JSON list of playable URLs (see services/news_video.py).
    videos = Column(Text, nullable=False, default="[]", server_default="[]")


class NewsSummaryDB(Base):
    """An AI summary of one story in one language, made once and reused.

    basis is what the summary was written from: "article" (the fetched article text),
    "excerpt" (the publisher's feed excerpt) or "headline" (nothing else could be read).
    """
    __tablename__ = "news_summaries"

    story_id = Column(String(64), primary_key=True)
    language = Column(String(8), primary_key=True)
    summary = Column(Text, nullable=False)
    basis = Column(String(16), nullable=False)
    article_url = Column(Text, nullable=False, default="")
    created_at = Column(Float, nullable=False)


class PaymentTransactionDB(Base):
    """One online payment attempt (ABA PayWay) for a subscription plan.

    `tran_id` is the order id we send to PayWay. The row links it back to the
    user and plan, so a verified payment can unlock the plan.
    """
    __tablename__ = "payment_transactions"

    tran_id = Column(String(20), primary_key=True)
    user_id = Column(String(64), index=True, nullable=False)
    plan_id = Column(String(32), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False, default="USD")
    status = Column(String(16), nullable=False, default="pending")  # pending, paid, failed
    created_at = Column(Float, default=time.time, nullable=False)
    paid_at = Column(Float, nullable=True)


class SubscriptionQrDB(Base):
    """An administrator-managed payment QR image for a self-serve plan."""
    __tablename__ = "subscription_qr_codes"

    plan_id = Column(String(32), primary_key=True)
    mime_type = Column(String(32), nullable=False)
    image_data = Column(LargeBinary, nullable=False)
    updated_at = Column(Float, default=time.time, nullable=False)


class ManualPaymentDB(Base):
    """A user-submitted payment proof awaiting administrator review."""
    __tablename__ = "manual_payments"

    id = Column(String(36), primary_key=True)
    user_id = Column(String(64), index=True, nullable=False)
    plan_id = Column(String(32), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False, default="USD")
    status = Column(String(16), nullable=False, default="pending", index=True)  # pending, approved, rejected
    reference = Column(String(128), nullable=False, default="")
    screenshot_mime_type = Column(String(32), nullable=False)
    screenshot_filename = Column(String(255), nullable=False)
    screenshot_data = Column(LargeBinary, nullable=False)
    created_at = Column(Float, default=time.time, index=True, nullable=False)
    reviewed_at = Column(Float, nullable=True)
    reviewer_id = Column(String(64), nullable=True)
    review_note = Column(String(500), nullable=False, default="")


class UserNotificationDB(Base):
    """Persistent in-app notification for a specific account."""
    __tablename__ = "user_notifications"

    id = Column(String(36), primary_key=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind = Column(String(32), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    related_id = Column(String(64), nullable=True)
    created_at = Column(Float, default=time.time, nullable=False)
    read_at = Column(Float, nullable=True)

    __table_args__ = (
        Index("ix_user_notifications_owner_time", "user_id", "created_at"),
    )


class WorkspaceFolderDB(Base):
    """A folder in the Files workspace.

    owner_id is a plain string (not a users.id foreign key) because guests use
    the workspace too and have no users row.
    """
    __tablename__ = "workspace_folders"

    id = Column(String(32), primary_key=True)
    owner_id = Column(String(64), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    created_at = Column(Float, default=time.time, nullable=False)
    updated_at = Column(Float, default=time.time, onupdate=time.time, nullable=False)


class CodeProjectDB(Base):
    """A learner's Code Lab project: a few small text files, saved to their account.

    `major` and `topic` name the lesson it came from (if any); `exercise` holds the practice task
    it was made for (the task, starter code and the checks run in the browser)."""
    __tablename__ = "code_projects"

    id = Column(String(32), primary_key=True)
    owner_id = Column(String(64), index=True, nullable=False)
    title = Column(String(200), nullable=False)
    files = Column(JSON, nullable=False, default=list)  # [{"path": "main.py", "content": "..."}]
    major = Column(String(64), nullable=True)
    topic = Column(String(64), nullable=True)
    exercise = Column(JSON, nullable=True)
    created_at = Column(Float, default=time.time, nullable=False)
    updated_at = Column(Float, default=time.time, nullable=False)


class LearningExerciseDB(Base):
    """A coding exercise the AI wrote for a lesson, kept like the lesson itself (one per major,
    topic, language and prompt version). `content` is the exercise as JSON, or null when the
    lesson has nothing to practise in code."""
    __tablename__ = "learning_exercises"

    id = Column(String(64), primary_key=True)
    major = Column(String(64), index=True, nullable=False)
    topic = Column(String(64), nullable=False)
    language = Column(String(8), nullable=False)
    content = Column(JSON, nullable=True)
    model = Column(String(128), nullable=False, default="")
    created_at = Column(Float, default=time.time, nullable=False)


class LearningLessonDB(Base):
    """A lesson the AI wrote for a roadmap topic, kept so the next learner gets it at once.

    Shared by everyone: the topic comes from the server's own roadmap (assets/learning), never from
    the request, so nobody can plant text under a topic. One row per major, topic and language."""
    __tablename__ = "learning_lessons"

    id = Column(String(64), primary_key=True)  # sha256 of major, topic, language and prompt version
    major = Column(String(64), index=True, nullable=False)
    topic = Column(String(64), nullable=False)
    language = Column(String(8), nullable=False)
    content = Column(Text, nullable=False)
    model = Column(String(128), nullable=False, default="")
    created_at = Column(Float, default=time.time, nullable=False)


class WorkspaceAssetDB(Base):
    """A picture the owner uploaded to place in their documents (a logo, a signature, a photo).

    Stored re-encoded as PNG or JPEG under <workspace>/<owner>/assets/; documents point at it as
    "asset:<id>" from an image shape.
    """
    __tablename__ = "workspace_assets"

    id = Column(String(32), primary_key=True)
    owner_id = Column(String(64), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    mime_type = Column(String(32), nullable=False)  # image/png or image/jpeg
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    size_bytes = Column(Integer, nullable=False, default=0)
    storage_path = Column(String(512), nullable=False)
    created_at = Column(Float, default=time.time, nullable=False)


class WorkspaceFileDB(Base):
    """An uploaded PDF/image and its transcription (content: WorkspaceContent JSON)."""
    __tablename__ = "workspace_files"

    id = Column(String(32), primary_key=True)
    owner_id = Column(String(64), index=True, nullable=False)
    folder_id = Column(String(32), ForeignKey("workspace_folders.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(255), nullable=False)
    mime_type = Column(String(64), nullable=False)
    size_bytes = Column(Integer, nullable=False, default=0)
    # Relative to the workspace directory: <owner>/<file id>/original.<ext>
    storage_path = Column(String(512), nullable=False)
    page_count = Column(Integer, nullable=True)
    status = Column(String(16), nullable=False, default="processing")  # processing, ready, failed
    error = Column(Text, nullable=True)
    progress_done = Column(Integer, nullable=False, default=0)
    progress_total = Column(Integer, nullable=False, default=0)
    version = Column(Integer, nullable=False, default=0)
    word_count = Column(Integer, nullable=False, default=0)
    content = Column(JSON, nullable=True)
    # The transcription exactly as the AI returned it, kept when the owner edits `content`, and the
    # owner's permission to use this file and their corrections to improve Khmer reading (training
    # and testing the OCR; see ocr_dataset.py). Off unless the owner turns it on.
    ai_content = Column(JSON, nullable=True)
    training_consent = Column(Boolean, nullable=False, default=False, server_default="false")
    training_consent_at = Column(Float, nullable=True)
    created_at = Column(Float, default=time.time, nullable=False)
    updated_at = Column(Float, default=time.time, onupdate=time.time, nullable=False)
