import os
from datetime import datetime, timezone

from sqlalchemy import JSON, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

url = os.getenv("DATABASE_URL", "sqlite:///reviews.db")  # SQLite only as a local fallback
for prefix in ("postgres://", "postgresql://"):
    if url.startswith(prefix):
        url = url.replace(prefix, "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)


class Base(DeclarativeBase):
    pass


class Review(Base):
    __tablename__ = "reviews"
    id: Mapped[int] = mapped_column(primary_key=True)
    filename: Mapped[str]
    score: Mapped[int]
    report: Mapped[dict] = mapped_column(JSON)
    created: Mapped[datetime] = mapped_column(default=lambda: datetime.now(timezone.utc))


Base.metadata.create_all(engine)
