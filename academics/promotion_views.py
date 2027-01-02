"""Promotion wizard APIs and historical enrollment roster."""

import re
import uuid

from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from users.permissions import get_user_school_id, is_effective_admin

from .models import ClassRoom, Section, StudentEnrollment
from .serializers import StudentEnrollmentSerializer
from .utils import get_class_order, get_section_order


def _roll_key(value):
    digits = re.sub(r'\D', '', str(value or ''))
    return (int(digits) if digits else 10**9, str(value or ''))


def _school_from_request(request):
    sid = get_user_school_id(request.user, request)
    if sid:
        try:
            return int(sid)
        except (TypeError, ValueError):
            pass
    return None


def _latest_annual_exam(school_id, classroom_id, year):
    from results.models import Examination
    return (
        Examination.objects.filter(
            school_id=school_id, classroom_id=classroom_id,
            year=year, exam_type='annual',
        ).order_by('-exam_date', '-id').first()
    )


def _suggest_next_classroom(school_id, source_classroom, target_year):
    src = get_class_order(source_classroom.name)
    candidates = []
    for room in ClassRoom.objects.filter(school_id=school_id):
        order = get_class_order(room.name)
        if order[1] <= src[1]:
            continue
        has_target_year = str(target_year) in str(room.name) or '২০২৭' in str(room.name) and target_year == 2027
        candidates.append((0 if has_target_year else 1, order[1] - src[1], order[0], room.id, room.name))
    candidates.sort()
    return candidates[0][3] if candidates else None


class StudentEnrollmentViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only annual roster. Used by Result Card for old-year pupils."""
    serializer_class = StudentEnrollmentSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        sid = _school_from_request(self.request)
        qs = StudentEnrollment.objects.select_related(
            'student__user', 'student__school', 'classroom', 'section',
            'optional_subject',
        ).filter(school_id=sid) if sid else StudentEnrollment.objects.none()
        params = self.request.query_params
        year = params.get('academic_year') or params.get('year')
        if year:
            qs = qs.filter(academic_year=year)
        classroom = params.get('classroom')
        if classroom:
            qs = qs.filter(classroom_id=classroom)
        section = params.get('section')
        if section:
            if section == 'null':
                qs = qs.filter(section__isnull=True)
            elif ',' in section:
                ids = [s.strip() for s in section.split(',') if s.strip().isdigit()]
                if ids:
                    qs = qs.filter(section_id__in=ids)
            elif section.isdigit():
                qs = qs.filter(section_id=int(section))
        return qs.order_by('classroom_id', 'section_id', 'roll_number', 'student_id')


class PromotionOptionsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sid = _school_from_request(request)
        if not sid:
            return Response({'detail': 'School is required.'}, status=400)
        rooms = list(ClassRoom.objects.filter(school_id=sid).prefetch_related('sections'))
        rooms.sort(key=lambda r: (get_class_order(r.name)[0], get_class_order(r.name)[1], r.name))
        serialized_rooms = []
        for r in rooms:
            secs = sorted(r.sections.all(), key=lambda s: (get_section_order(s.name), s.name))
            serialized_rooms.append({
                'id': r.id, 'name': r.name,
                'sections': [{'id': s.id, 'name': s.name} for s in secs],
            })
        cohorts = list(
            StudentEnrollment.objects.filter(school_id=sid, status='active')
            .values('academic_year', 'classroom_id', 'classroom__name')
            .annotate(student_count=Count('id'))
            .order_by('-academic_year', 'classroom_id')
        )
        cohorts.sort(key=lambda c: (-c['academic_year'], get_class_order(c['classroom__name'])[0], get_class_order(c['classroom__name'])[1]))
        source_cohorts = []
        for c in cohorts:
            exam = _latest_annual_exam(sid, c['classroom_id'], c['academic_year'])
            source_cohorts.append({
                'key': f"{c['academic_year']}:{c['classroom_id']}",
                'academic_year': c['academic_year'],
                'classroom_id': c['classroom_id'],
                'classroom_name': c['classroom__name'],
                'student_count': c['student_count'],
                'exam_id': exam.id if exam else None,
                'exam_name': exam.name if exam else None,
                'suggested_target_year': c['academic_year'] + 1,
                'suggested_target_classroom_id': (
                    _suggest_next_classroom(sid, ClassRoom(id=c['classroom_id'], name=c['classroom__name'], school_id=sid), c['academic_year'] + 1)
                ),
            })
        years = sorted(set(
            list(StudentEnrollment.objects.filter(school_id=sid).values_list('academic_year', flat=True))
        ), reverse=True)
        return Response({
            'school_id': sid,
            'current_year': max(years) if years else timezone.now().year,
            'years': years,
            'classrooms': serialized_rooms,
            'source_cohorts': source_cohorts,
        })


class PromotionPreviewAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sid = _school_from_request(request)
        if not sid:
            return Response({'detail': 'School is required.'}, status=400)
        try:
            year = int(request.query_params.get('year'))
            classroom_id = int(request.query_params.get('classroom'))
        except (TypeError, ValueError):
            return Response({'detail': 'year ও classroom প্রয়োজন।'}, status=400)
        classroom = ClassRoom.objects.filter(pk=classroom_id, school_id=sid).prefetch_related('sections').first()
        if not classroom:
            return Response({'detail': 'শ্রেণি পাওয়া যায়নি।'}, status=404)
        section_param = request.query_params.get('section') or ''
        enrollments = list(
            StudentEnrollment.objects.filter(
                school_id=sid, academic_year=year, classroom_id=classroom_id, status='active'
            ).select_related('student__user', 'section', 'classroom').order_by('section_id', 'roll_number')
        )
        if section_param:
            ids = {int(s) for s in section_param.split(',') if s.strip().isdigit()}
            if ids:
                enrollments = [e for e in enrollments if e.section_id in ids]
        enrollments.sort(key=lambda e: (get_section_order(e.section.name if e.section else ''), _roll_key(e.roll_number)))
        exam = _latest_annual_exam(sid, classroom_id, year)
        from results.models import StudentOverallResult
        overalls = {}
        if exam:
            for o in StudentOverallResult.objects.filter(examination=exam, student_id__in=[e.student_id for e in enrollments]):
                overalls[o.student_id] = o
        candidates = []
        for e in enrollments:
            o = overalls.get(e.student_id)
            if o:
                rec = 'promote' if o.is_passed else 'retain'
                result = {
                    'is_passed': o.is_passed, 'cgpa': str(o.cgpa), 'grade': o.grade,
                    'total_marks_obtained': str(o.total_marks_obtained),
                    'failed_subjects_count': o.failed_subjects_count,
                    'failed_subjects_list': o.failed_subjects_list,
                }
            else:
                rec = 'review'
                result = None
            candidates.append({
                'enrollment_id': e.id,
                'student': {
                    'id': e.student_id, 'name': e.student.user.get_full_name() or e.student.user.username,
                    'roll_number': e.roll_number,
                    'classroom': {'id': classroom.id, 'name': classroom.name},
                    'section': ({'id': e.section.id, 'name': e.section.name} if e.section_id and e.section else None),
                    'student_group': e.student_group or '',
                },
                'overall': result,
                'recommendation': rec,
                'status': e.status,
            })
        return Response({
            'school_id': sid, 'year': year, 'classroom': {'id': classroom.id, 'name': classroom.name},
            'exam': ({'id': exam.id, 'name': exam.name, 'year': exam.year} if exam else None),
            'target_year': year + 1,
            'suggested_target_classroom_id': _suggest_next_classroom(sid, classroom, year + 1),
            'sections': [{'id': s.id, 'name': s.name} for s in sorted(classroom.sections.all(), key=lambda s: (get_section_order(s.name), s.name))],
            'candidates': candidates,
        })


class PromotionApplyAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        sid = _school_from_request(request)
        if not sid:
            return Response({'detail': 'School is required.'}, status=400)
        if not is_effective_admin(request.user, request):
            return Response({'detail': 'প্রমোশন শুধু প্রতিষ্ঠানের অ্যাডমিন করতে পারবেন।'}, status=403)
        data = request.data or {}
        try:
            source_year = int(data.get('source_year'))
            target_year = int(data.get('target_year'))
            from_classroom_id = int(data.get('from_classroom'))
            to_classroom_id = int(data.get('to_classroom'))
        except (TypeError, ValueError):
            return Response({'detail': 'শিক্ষাবর্ষ ও শ্রেণি সঠিকভাবে নির্বাচন করুন।'}, status=400)
        if target_year <= source_year:
            return Response({'detail': 'লক্ষ্য শিক্ষাবর্ষ উৎস শিক্ষাবর্ষের পরে হতে হবে।'}, status=400)
        decisions = data.get('decisions') or []
        if not isinstance(decisions, list) or not decisions:
            return Response({'detail': 'প্রমোশনের জন্য কোনো শিক্ষার্থী নির্বাচন করা হয়নি।'}, status=400)
        force_promote = bool(data.get('force_promote'))
        roll_mode = str(data.get('roll_mode') or 'auto')
        source_exam = _latest_annual_exam(sid, from_classroom_id, source_year)
        from results.models import StudentOverallResult
        from academics.enrollment_service import get_school_default_year

        try:
            with transaction.atomic():
                source_class = ClassRoom.objects.select_for_update().filter(pk=from_classroom_id, school_id=sid).first()
                target_class = ClassRoom.objects.select_for_update().filter(pk=to_classroom_id, school_id=sid).first()
                if not source_class or not target_class:
                    raise ValueError('উৎস বা লক্ষ্য শ্রেণি পাওয়া যায়নি।')
                if target_year != get_school_default_year(sid) and target_year != source_year + 1:
                    raise ValueError('লক্ষ্য শিক্ষাবর্ষ শুধু পরবর্তী শিক্ষাবর্ষ হতে পারে।')
                ids = []
                for d in decisions:
                    try:
                        ids.append(int(d.get('enrollment_id')))
                    except (TypeError, ValueError):
                        raise ValueError('একটি enrollment আইডি সঠিক নয়।')
                if len(set(ids)) != len(ids):
                    raise ValueError('একই শিক্ষার্থী একাধিকবার দেওয়া আছে।')
                sources = {
                    e.id: e for e in StudentEnrollment.objects.select_for_update(of=('self',)).select_related(
                        'student__user', 'section', 'classroom', 'optional_subject'
                    ).filter(id__in=ids, school_id=sid, academic_year=source_year, classroom_id=from_classroom_id, status='active')
                }
                missing = [i for i in ids if i not in sources]
                if missing:
                    raise ValueError('কিছু শিক্ষার্থী ইতিমধ্যে প্রমোশনপ্রাপ্ত বা এই শ্রেণির চলমান তালিকায় নেই। পেজ রিফ্রেশ করুন।')
                active = [d for d in decisions if str(d.get('action') or '').lower() != 'skip']
                for d in active:
                    if str(d.get('action') or '').lower() not in ('promote', 'retain'):
                        raise ValueError('Action অবশ্যই promote, retain বা skip হতে হবে।')
                active_ids = [int(d['enrollment_id']) for d in active]
                if source_exam:
                    overalls = {
                        o.student_id: o for o in StudentOverallResult.objects.filter(
                            examination=source_exam, student_id__in=[sources[i].student_id for i in active_ids]
                        )
                    }
                else:
                    overalls = {}
                # All selected source sections become ONE combined new section.
                # The admin types the target section name; use it if it already
                # exists, otherwise create it under the chosen target class.
                target_section = None
                if any(str(d.get('action') or '').lower() == 'promote' for d in active):
                    target_section_name = re.sub(r'\s+', ' ', str(data.get('target_section_name') or '')).strip()
                    if not target_section_name:
                        raise ValueError('যে নতুন শাখায় প্রমোশন দিতে চান তার নাম লিখুন।')
                    if len(target_section_name) > 100:
                        raise ValueError('শাখার নাম ১০০ অক্ষরের বেশি হতে পারে না।')
                    target_section = next(
                        (s for s in target_class.sections.all() if s.name.strip().casefold() == target_section_name.casefold()),
                        None,
                    )
                    if target_section is None:
                        target_section = Section.objects.create(classroom=target_class, name=target_section_name)
                planned = []
                for d in active:
                    source = sources[int(d['enrollment_id'])]
                    action = str(d.get('action')).lower()
                    student = source.student
                    if action == 'promote':
                        overall = overalls.get(student.id)
                        if not overall or not overall.is_passed:
                            if not force_promote:
                                raise ValueError(f"{student.user.get_full_name() or student.user.username} বার্ষিক পরীক্ষায় উত্তীর্ণ নয়; প্রত্যাখ্যাত/ফেল শিক্ষার্থী প্রমোশন দেওয়া যাবে না।")
                        dest_class = target_class
                        dest_section = target_section.id
                        dest_group = str(d.get('student_group') or source.student_group or student.student_group or '')
                    else:
                        dest_class = source.classroom
                        dest_section = source.section_id
                        dest_group = source.student_group or student.student_group or ''
                    planned.append((d, source, action, dest_class, dest_section, dest_group))
                # Guard against existing destination-year enrollment (double click/old batch).
                for d, source, action, dest_class, dest_section, dest_group in planned:
                    if StudentEnrollment.objects.filter(student_id=source.student_id, academic_year=target_year).exists():
                        raise ValueError(f"{source.student} — {target_year} শিক্ষাবর্ষের enrollment আগেই আছে। পেজ রিফ্রেশ করুন।")
                # Promoted pupils get fresh rolls in ANNUAL-RESULT order (higher
                # GPA first, then higher total, then previous roll). All selected
                # source sections are merged, so they compete in one roll order.
                # Retained pupils keep their existing class/section/roll.
                existing = StudentEnrollment.objects.filter(school_id=sid, academic_year=target_year, classroom_id=target_class.id).values_list('section_id', 'roll_number')
                used_rolls = {}
                max_roll = {}
                for sec_id, roll in existing:
                    used_rolls.setdefault(sec_id, set()).add(str(roll or '').strip())
                    key = _roll_key(roll)[0]
                    if key < 10**9 and key > max_roll.get(sec_id, 0):
                        max_roll[sec_id] = key
                promoted_plan = [p for p in planned if p[2] == 'promote']
                retained_plan = [p for p in planned if p[2] == 'retain']
                def result_roll_key(p):
                    source_enrollment = p[1]
                    o = overalls.get(source_enrollment.student_id)
                    return (
                        0 if (o and o.is_passed) else 1,
                        -float(o.cgpa or 0) if o else 0,
                        -float(o.total_marks_obtained or 0) if o else 0,
                        _roll_key(source_enrollment.roll_number),
                        source_enrollment.student_id,
                    )
                promoted_plan.sort(key=result_roll_key)
                planned = promoted_plan + retained_plan
                batch = uuid.uuid4()
                now = timezone.now()
                promoted_count = 0
                retained_count = 0
                updated_rows = []
                new_rows = []
                for d, source, action, dest_class, dest_section, dest_group in planned:
                    explicit_roll = d.get('roll_number')
                    if explicit_roll not in (None, ''):
                        roll = str(explicit_roll).strip()
                        if roll in used_rolls.get(dest_section, set()):
                            raise ValueError(f"শাখা {dest_section or ''}-এ রোল {roll} আগেই ব্যবহৃত।")
                        explicit_n = _roll_key(roll)[0]
                        if explicit_n < 10**9 and explicit_n > max_roll.get(dest_section, 0):
                            max_roll[dest_section] = explicit_n
                    elif action == 'promote' and roll_mode == 'auto':
                        if dest_section not in used_rolls:
                            used_rolls[dest_section] = set()
                        n = max_roll.get(dest_section, 0) + 1
                        while str(n) in used_rolls[dest_section]:
                            n += 1
                        max_roll[dest_section] = n
                        roll = str(n)
                    else:
                        roll = str(source.roll_number or '').strip()
                        if roll and roll in used_rolls.get(dest_section, set()):
                            raise ValueError(f"শিক্ষার্থী {source.student} — রোল {roll} লক্ষ্য শাখায় আগেই আছে; roll_mode='auto' ব্যবহার করুন।")
                    used_rolls.setdefault(dest_section, set()).add(roll)
                    source.status = 'promoted' if action == 'promote' else 'retained'
                    source.is_current = False
                    source.promotion_batch = batch
                    source.promoted_at = now
                    source.promoted_by = request.user
                    source.updated_at = now
                    updated_rows.append(source)
                    new_rows.append(StudentEnrollment(
                        student_id=source.student_id, school_id=sid, academic_year=target_year,
                        classroom=dest_class, section_id=dest_section, roll_number=roll,
                        student_group=dest_group, optional_subject_id=source.optional_subject_id,
                        status='active', is_current=True, promotion_batch=batch,
                        promoted_at=now, promoted_by=request.user,
                        note=f"{source_year} থেকে {'প্রমোশন' if action == 'promote' else 'বিষয় পুনরায় অধ্যয়ন'}",
                    ))
                    if action == 'promote':
                        promoted_count += 1
                    else:
                        retained_count += 1
                # Release partial unique current constraint before creating the new rows.
                StudentEnrollment.objects.bulk_update(updated_rows, [
                    'status', 'is_current', 'promotion_batch', 'promoted_at', 'promoted_by', 'updated_at'
                ], batch_size=500)
                StudentEnrollment.objects.bulk_create(new_rows, batch_size=500)
                for d, source, action, dest_class, dest_section, dest_group in planned:
                    student = source.student
                    new_row = next(n for n in new_rows if n.student_id == source.student_id)
                    student.classroom = dest_class
                    student.section_id = dest_section
                    student.roll_number = new_row.roll_number
                    student.student_group = dest_group or None
                    student.save(update_fields=['classroom', 'section', 'roll_number', 'student_group'])
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=400)
        except Exception as exc:
            import logging
            logging.getLogger(__name__).exception('Promotion failed')
            return Response({'detail': f'প্রমোশন সম্পন্ন হয়নি: {exc}'}, status=500)
        try:
            from backend.cache_utils import bump_global_cache_version
            bump_global_cache_version()
        except Exception:
            pass
        return Response({
            'detail': f'প্রমোশন সম্পন্ন: {promoted_count} জন প্রমোশনপ্রাপ্ত, {retained_count} জন একই শ্রেণিতে।',
            'promoted': promoted_count, 'retained': retained_count,
            'target_year': target_year, 'batch_id': str(batch),
            'target_section': ({'id': target_section.id, 'name': target_section.name} if target_section else None),
        })
