import datetime
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.app.core.config import settings

database_url = make_url(settings.DATABASE_URL)
if database_url.drivername == "postgresql":
    # psycopg2-binary is installed in the backend requirements. Pin the
    # driver explicitly because newer SQLAlchemy versions default to psycopg.
    database_url = database_url.set(drivername="postgresql+psycopg2")

connect_args = {}
if database_url.drivername.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
elif database_url.drivername.startswith("postgresql") and "sslmode" not in database_url.query:
    connect_args = {"sslmode": "require"}

engine = create_engine(
    database_url,
    connect_args=connect_args,
    echo=False,
    future=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
