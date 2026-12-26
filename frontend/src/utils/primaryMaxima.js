// PRIMARY (শিশু–পঞ্চম) subject maxima - shared by every screen that computes marks or GPA.
//
// Scheme (same as the backend: results/utils.py get_subject_maxima + Result.save()):
//   written  = 100 for every subject, 50 for drawing (অংকন)
//   tutorial = 30, stored separately in the mcq_marks column
//
// The টিউটোরিয়াল must never be added into the subject mark, must never decide pass/fail and must
// never change the GPA - it is added once to the grand total (মোট / সর্বমোট). The generic
// getSubjectMaxima() helpers describe classes 6-8 (English there has mcq 0 and drawing is not
// special-cased), so using them for primary under-scored subjects and produced wrong CGPA/merit.

// একই বিষয়ের প্রচলিত বানানগুলো (অংকন / অঙ্কন / চিত্রাংকন / চিত্রাঙ্কন) এবং ইংরেজি
// Drawing — সবই একই ৫০ নম্বরের অঙ্কন বিষয়। আগে শুধু 'চিত্রাংকন' মিলত, তাই ডেটাবেজে
// সংরক্ষিত 'চিত্রাঙ্কন' নামটি ১০০ নম্বরের বিষয় হিসেবে গণনা হতো।
export const isDrawingSubject = (name) =>
  /drawing|আঁকা|অংকন|অঙ্কন|চিত্রাংকন|চিত্রাঙ্কন|চিত্রাংকণ|চিত্রাঙ্কণ/i.test(String(name || ''));

export const primaryWrittenMax = (name) => (isDrawingSubject(name) ? 50 : 100);

export const primarySpecForSubject = (name) => ({ cq: primaryWrittenMax(name), mcq: 30, pr: 0 });

// Primary classes are everything that is NOT 6-10.
export const isPrimaryClassName = (name) =>
  !/ষষ্ঠ|six|\b6\b|সপ্তম|seven|\b7\b|অষ্টম|eight|\b8\b|নবম|nine|\b9\b|দশম|ten|\b10\b|ssc|ix|x/i
    .test(String(name || '').toLowerCase());
