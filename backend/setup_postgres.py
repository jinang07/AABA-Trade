import os
import sys
import getpass
import psycopg2
from psycopg2 import sql
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

def setup():
    print("=" * 60)
    print(" PostgreSQL Setup for AABA Trade Platform Backend")
    print("=" * 60)

    host = input("PostgreSQL Host [localhost]: ").strip() or "localhost"
    port = input("PostgreSQL Port [5432]: ").strip() or "5432"
    user = input("PostgreSQL User [postgres]: ").strip() or "postgres"
    password = getpass.getpass("PostgreSQL Password: ")
    db_name = input("Database Name [aaba_db]: ").strip() or "aaba_db"

    print("\n1. Connecting to PostgreSQL server...")
    try:
        conn = psycopg2.connect(
            dbname="postgres",
            user=user,
            password=password,
            host=host,
            port=port
        )
        conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        cur = conn.cursor()
        
        # Check if database exists
        cur.execute("SELECT 1 FROM pg_database WHERE datname=%s", (db_name,))
        exists = cur.fetchone()
        if not exists:
            cur.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(db_name)))
            print(f"-> Database '{db_name}' created successfully!")
        else:
            print(f"-> Database '{db_name}' already exists.")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"\n[ERROR] Failed to connect or create database: {e}")
        return

    # Write .env file
    import secrets
    secure_key = secrets.token_urlsafe(50)
    env_path = BASE_DIR / ".env"
    env_content = f"""# Django Settings
DJANGO_SECRET_KEY={secure_key}
DJANGO_DEBUG=True

# PostgreSQL Database
DB_NAME={db_name}
DB_USER={user}
DB_PASSWORD={password}
DB_HOST={host}
DB_PORT={port}
"""
    with open(env_path, "w", encoding="utf-8") as f:
        f.write(env_content)
    print("-> .env file configured with PostgreSQL credentials and secure secret key!")

    # Run migrations
    print("\n2. Applying migrations to PostgreSQL...")
    ret = subprocess.run([sys.executable, "manage.py", "migrate"], cwd=BASE_DIR)
    if ret.returncode == 0:
        print("\n" + "=" * 60)
        print(" [SUCCESS] PostgreSQL is fully connected and tables are migrated!")
        print("=" * 60)
    else:
        print("\n[ERROR] Migrations failed. Check your settings.")

if __name__ == "__main__":
    setup()
