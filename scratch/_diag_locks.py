"""Read-only diagnostic: inspect PostgreSQL activity/locks for the current DB."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")
django.setup()

from django.db import connection

with connection.cursor() as c:
    print("=== pg_stat_activity ===")
    c.execute(
        "select pid, state, wait_event_type, wait_event, "
        "left(coalesce(query, ''), 120) from pg_stat_activity "
        "where datname = current_database() order by pid"
    )
    for r in c.fetchall():
        print(r)

    print("\n=== blocking locks (not granted) ===")
    c.execute(
        "select pid, locktype, relation::regclass, mode, granted, "
        "left(coalesce(query,''), 100) "
        "from pg_locks l left join pg_stat_activity a using (pid) "
        "where not granted"
    )
    rows = c.fetchall()
    print("none" if not rows else "")
    for r in rows:
        print(r)

    print("\n=== results counts ===")
    c.execute("select count(*) from results_result")
    print("results_result total:", c.fetchone()[0])
    c.execute("select count(*) from results_studentoverallresult")
    print("studentoverallresult total:", c.fetchone()[0])
    c.execute(
        "select count(*) from results_result r "
        "join results_examination e on e.id = r.examination_id "
        "where e.exam_type = 'annual'"
    )
    print("results in annual exams:", c.fetchone()[0])
    c.execute(
        "select id, name, exam_type from results_examination where id = 1715"
    )
    print("exam 1715:", c.fetchone())
