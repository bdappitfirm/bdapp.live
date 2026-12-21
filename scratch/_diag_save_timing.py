"""Diagnostic: কত সময় কোথায় যাচ্ছে তা মাপা — বিশেষত cache-invalidation (Redis) receiver.

Rollback-protected, কোনো ডেটা বদলায় না।
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")
django.setup()

from django.core.cache import cache
from django.db import transaction
from django.db.models.signals import post_save

from backend import cache_utils
from results import models as result_models
from results import signals as result_signals
from results.models import Examination, Result

# 1) Redis reachability / latency
t = time.time()
try:
    cache.set("diag:probe", 1, 10)
    got = cache.get("diag:probe")
    print(f"redis set+get ok={got} in {time.time()-t:.3f}s", flush=True)
except Exception as exc:
    print(f"redis FAILED in {time.time()-t:.3f}s: {type(exc).__name__}: {exc}", flush=True)

t = time.time()
try:
    cache.incr("diag:probe")
except Exception as exc:
    print(f"redis incr in {time.time()-t:.3f}s: {type(exc).__name__}: {exc}", flush=True)
else:
    print(f"redis incr ok in {time.time()-t:.3f}s", flush=True)

exam_ids = list(
    Examination.objects.filter(
        exam_type__iexact="annual", school__enable_annual_result=True
    ).values_list("id", flat=True)
)

qs = Result.objects.filter(examination_id__in=exam_ids).select_related(
    "subject",
    "student",
    "examination",
    "examination__school",
    "examination__classroom",
    "examination__school__grading_policy",
)

with transaction.atomic():
    rows = list(qs[:5])

    post_save.disconnect(result_signals.calculate_overall_result_on_save, sender=Result)
    real_max = result_models.get_subject_maxima
    cache_memo = {}

    def cached(group, subject_name, student_group=None, target_total=None, school_id=None):
        key = (group, subject_name, student_group, target_total, school_id)
        if key not in cache_memo:
            cache_memo[key] = real_max(group, subject_name, student_group, target_total, school_id)
        return cache_memo[key]

    result_models.get_subject_maxima = cached

    # 2) Direct cost of the cache-invalidation receiver for one instance
    t = time.time()
    for _ in range(5):
        cache_utils._on_data_change(sender=Result, instance=rows[0])
    print(f"5x _on_data_change: {time.time()-t:.3f}s", flush=True)

    # 3) One save() with cache receiver ON (full stack)
    t = time.time()
    rows[0].save()
    print(f"1x save (cache receiver ON): {time.time()-t:.3f}s", flush=True)

    # 4) Loop of 20 with cache receiver ON
    t = time.time()
    for r in rows:
        r.save()
    print(f"5x save (cache receiver ON): {time.time()-t:.3f}s", flush=True)

    # 5) Loop with cache receiver OFF
    post_save.disconnect(
        cache_utils._on_data_change, sender=Result,
        dispatch_uid="api-cache-invalidate-save:results.result",
    )
    t = time.time()
    for r in rows:
        r.save()
    print(f"5x save (cache receiver OFF): {time.time()-t:.3f}s", flush=True)

    result_models.get_subject_maxima = real_max
    post_save.connect(result_signals.calculate_overall_result_on_save, sender=Result)
    post_save.connect(
        cache_utils._on_data_change, sender=Result, weak=False,
        dispatch_uid="api-cache-invalidate-save:results.result",
    )
    transaction.set_rollback(True)

print("done", flush=True)
