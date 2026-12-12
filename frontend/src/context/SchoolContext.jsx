import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../utils/api';

// Simple parser to extract /school/:id from URL
function extractSchoolId(pathname) {
  const m = pathname.match(/\/school\/(\d+)/);
  return m ? m[1] : null;
}

const SchoolContext = createContext({
  schoolId: null,
  school: null,
  setSchoolId: () => {},
  refreshSchool: async () => {},
});

export function SchoolProvider({ children }) {
  const location = useLocation();
  const [schoolId, setSchoolId] = useState(() => localStorage.getItem('currentSchoolId'));
  const [school, setSchool] = useState(() => {
    const initId = localStorage.getItem('currentSchoolId');
    if (!initId) return null;
    try {
      const cached = localStorage.getItem(`cached_school_${initId}`);
      return cached ? JSON.parse(cached) : null;
    } catch (_) {
      return null;
    }
  });

  // Keep localStorage in sync
  useEffect(() => {
    if (schoolId) localStorage.setItem('currentSchoolId', schoolId);
  }, [schoolId]);

  // Update schoolId from URL changes
  useEffect(() => {
    const idFromUrl = extractSchoolId(location.pathname);
    if (idFromUrl && idFromUrl !== schoolId) {
      setSchoolId(idFromUrl);
    }
  }, [location.pathname, schoolId]);

  // Load school data when schoolId changes
  useEffect(() => {
    if (!schoolId) { setSchool(null); return; }
    try {
      const cached = localStorage.getItem(`cached_school_${schoolId}`);
      if (cached) {
        setSchool(JSON.parse(cached));
      }
    } catch (_) {}

    (async () => {
      try {
        const res = await api.get(`/api/schools/${schoolId}/`);
        setSchool(res.data);
        localStorage.setItem(`cached_school_${schoolId}`, JSON.stringify(res.data));
      } catch (e) {
        // ignore
      }
    })();
  }, [schoolId]);

  const refreshSchool = React.useCallback(async () => {
    if (!schoolId) return;
    try {
      const res = await api.get(`/api/schools/${schoolId}/`);
      setSchool(res.data);
      localStorage.setItem(`cached_school_${schoolId}`, JSON.stringify(res.data));
    } catch (e) {}
  }, [schoolId]);

  const value = useMemo(() => ({ schoolId, school, setSchoolId, refreshSchool }), [schoolId, school, refreshSchool]);
  return (
    <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>
  );
}

export function useSchool() {
  return useContext(SchoolContext);
}
