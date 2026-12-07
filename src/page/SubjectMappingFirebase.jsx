
import React, { useState, useEffect } from 'react';

import { db } from '../firebase';

import {
  doc,
  setDoc,
  onSnapshot,
  collection
} from 'firebase/firestore';

import {
  Trash2,
  Plus,
  Save,
  BookOpen,
  CheckCircle2,
  Loader2
} from 'lucide-react';

const SubjectMappingFirebase = () => {

  const defaultSubjects = [
    "Hindi",
    "English",
    "Mathematics",
    "EVS",
    "Science",
    "Social Science",
    "Sanskrit",
    "Computer",
    "G.K."
  ];

  const [classes, setClasses] = useState([]);
  const [sessions, setSessions] = useState([]);

  const [selectedSession, setSelectedSession] = useState("");
  const [selectedClass, setSelectedClass] = useState("");

  const [mapping, setMapping] = useState({});
  const [allSubjects, setAllSubjects] = useState(defaultSubjects);

  const [newSubjectName, setNewSubjectName] = useState("");

  const [loading, setLoading] = useState(false);
  const [initialFetch, setInitialFetch] = useState(true);

  // ---------------------------------------
  // FIRESTORE DOCUMENT IDs
  // ---------------------------------------
  const getMappingDocId = (sessionId) => {
    return encodeURIComponent(sessionId);
  };

  // ---------------------------------------
  // 1. FETCH SESSIONS
  // ---------------------------------------
  useEffect(() => {

    const unsub = onSnapshot(
      collection(db, "sessions"),
      (snapshot) => {

        const sessionList = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data(),
          name:
            d.data().name ||
            d.data().sessionName ||
            d.data().title ||
            d.id
        }));

        setSessions(sessionList);

        setSelectedSession(prev => {

          const exists = sessionList.some(
            s => s.id === prev
          );

          if (exists) return prev;

          const activeSession =
            sessionList.find(s => s.isActive === true) ||
            sessionList.find(s => s.active === true) ||
            sessionList[0];

          return activeSession?.id || "";
        });

        setInitialFetch(false);
      },
      (error) => {
        console.error("Session Error:", error);
        setInitialFetch(false);
      }
    );

    return () => unsub();

  }, []);

  // ---------------------------------------
  // 2. FETCH CLASSES
  // ---------------------------------------
  useEffect(() => {

    const unsub = onSnapshot(
      collection(db, "classes"),
      (snapshot) => {

        const classesList = snapshot.docs
          .map(d => d.data().name || d.data().className || d.id)
          .filter(Boolean);

        const uniqueClasses = [...new Set(classesList)];

        const sortedClasses = uniqueClasses.sort(
          (a, b) =>
            a.localeCompare(b, undefined, {
              numeric: true,
              sensitivity: 'base'
            })
        );

        setClasses(sortedClasses);

        setSelectedClass(prev => {
          if (prev && sortedClasses.includes(prev)) {
            return prev;
          }

          return sortedClasses[0] || "";
        });

      },
      (error) => {
        console.error("Classes Error:", error);
      }
    );

    return () => unsub();

  }, []);

  // ---------------------------------------
  // 3. FETCH MASTER SUBJECTS
  // ---------------------------------------
  useEffect(() => {

    const unsub = onSnapshot(
      doc(db, "school_config", "master_data"),
      (docSnap) => {

        if (docSnap.exists()) {

          const data = docSnap.data();

          const customSubjects = data.allSubjects || [];

          const combined = Array.from(
            new Set([
              ...defaultSubjects,
              ...customSubjects
            ])
          );

          setAllSubjects(combined);

        } else {

          setAllSubjects(defaultSubjects);

        }

      },
      (error) => {
        console.error("Master Subjects Error:", error);
      }
    );

    return () => unsub();

  }, []);

  // ---------------------------------------
  // 4. FETCH SELECTED SESSION MAPPING
  // ---------------------------------------
  useEffect(() => {

    if (!selectedSession) {
      setMapping({});
      return;
    }

    const mappingDocId = getMappingDocId(selectedSession);

    const unsub = onSnapshot(
      doc(db, "subject_mappings", mappingDocId),
      (docSnap) => {

        if (docSnap.exists()) {

          const data = docSnap.data();

          setMapping(data.mapping || {});

        } else {

          setMapping({});

        }

      },
      (error) => {
        console.error("Subject Mapping Error:", error);
      }
    );

    return () => unsub();

  }, [selectedSession]);

  // ---------------------------------------
  // SESSION NAME
  // ---------------------------------------
  const selectedSessionName =
    sessions.find(s => s.id === selectedSession)?.name || "";

  // ---------------------------------------
  // 5. ADD NEW SUBJECT
  // ---------------------------------------
  const addNewSubjectToMaster = () => {

    const trimmed = newSubjectName.trim();

    if (!trimmed) {
      return alert("Subject name enter karein!");
    }

    const alreadyExists = allSubjects.some(
      s => s.toLowerCase() === trimmed.toLowerCase()
    );

    if (alreadyExists) {
      return alert("Subject already exists!");
    }

    setAllSubjects(prev => [
      ...prev,
      trimmed
    ]);

    setNewSubjectName("");

  };

  // ---------------------------------------
  // 6. REMOVE CUSTOM SUBJECT
  // ---------------------------------------
  const removeSubjectFromMaster = (sub) => {

    if (defaultSubjects.includes(sub)) {
      return alert("Default subjects delete nahi kiye ja sakte!");
    }

    if (
      !window.confirm(
        `Kya aap "${sub}" ko master list se hatana chahte hain?`
      )
    ) {
      return;
    }

    const updatedAllSubjects = allSubjects.filter(
      s => s !== sub
    );

    setAllSubjects(updatedAllSubjects);

    // Only current session mapping update
    const updatedMapping = { ...mapping };

    Object.keys(updatedMapping).forEach(cls => {

      updatedMapping[cls] = (
        updatedMapping[cls] || []
      ).filter(s => s !== sub);

    });

    setMapping(updatedMapping);

  };

  // ---------------------------------------
  // 7. TOGGLE SUBJECT
  // ---------------------------------------
  const toggleSubject = (subject) => {

    if (!selectedClass) {
      return alert("Pahle class select karein!");
    }

    const current = mapping[selectedClass] || [];

    const isSelected = current.includes(subject);

    const updated = isSelected
      ? current.filter(s => s !== subject)
      : [...current, subject];

    setMapping(prev => ({
      ...prev,
      [selectedClass]: updated
    }));

  };

  // ---------------------------------------
  // 8. SAVE CONFIGURATION
  // ---------------------------------------
  const saveToFirebase = async () => {

    if (!selectedSession) {
      return alert("Pahle session select karein!");
    }

    setLoading(true);

    try {

      // Save custom subjects globally
      const customSubjects = allSubjects.filter(
        s => !defaultSubjects.includes(s)
      );

      await setDoc(
        doc(db, "school_config", "master_data"),
        {
          allSubjects: customSubjects,
          updatedAt: new Date()
        },
        { merge: true }
      );

      // Save mapping separately for each session
      const mappingDocId = getMappingDocId(selectedSession);

      await setDoc(
        doc(db, "subject_mappings", mappingDocId),
        {
          sessionId: selectedSession,
          sessionName: selectedSessionName,
          mapping: mapping,
          updatedAt: new Date()
        },
        { merge: true }
      );

      alert(
        `Subject Mapping Saved Successfully! ✅\nSession: ${selectedSessionName}`
      );

    } catch (error) {

      console.error("Save Error:", error);

      alert("Error saving data!");

    } finally {

      setLoading(false);

    }

  };

  // ---------------------------------------
  // INITIAL LOADING
  // ---------------------------------------
  if (initialFetch) {

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2
          className="animate-spin text-indigo-600"
          size={48}
        />
      </div>
    );

  }

  // ---------------------------------------
  // UI
  // ---------------------------------------
  return (

    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8 font-sans text-slate-900">

      <div className="max-w-7xl mx-auto space-y-6">

        {/* HEADER */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">

          <div className="flex items-center gap-4">

            <div className="bg-indigo-600 p-3 rounded-2xl shadow-lg shadow-indigo-100">
              <BookOpen className="text-white" size={24} />
            </div>

            <div>

              <h1 className="text-2xl font-black tracking-tight uppercase italic text-slate-800">
                Subject Mapping
              </h1>

              <p className="text-slate-400 text-sm font-bold uppercase tracking-wider">
                Session Wise Subject Configuration
              </p>

            </div>

          </div>

          <button
            onClick={saveToFirebase}
            disabled={loading || !selectedSession}
            className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 px-10 rounded-2xl shadow-xl shadow-indigo-200 transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
          >

            {loading
              ? <Loader2 className="animate-spin" size={20} />
              : <Save size={20} />
            }

            SAVE CONFIGURATION

          </button>

        </div>

        {/* SESSION SELECTOR */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">

          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 block">
            Select Academic Session
          </label>

          <select
            value={selectedSession}
            onChange={e => setSelectedSession(e.target.value)}
            className="w-full md:w-80 bg-slate-900 text-white border-2 border-slate-900 p-4 rounded-xl font-black outline-none"
          >

            <option value="">
              -- SELECT SESSION --
            </option>

            {sessions.map(session => (

              <option
                key={session.id}
                value={session.id}
              >
                {session.name}
                {session.isActive || session.active
                  ? " (Active)"
                  : ""}
              </option>

            ))}

          </select>

          {selectedSession && (
            <p className="text-xs font-bold text-indigo-600 mt-3">
              Current Session: {selectedSessionName}
            </p>
          )}

        </div>

        {!selectedSession && (
          <div className="bg-amber-50 text-amber-700 p-4 rounded-2xl font-bold">
            Pahle Firebase sessions collection mein session add karein.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* LEFT PANEL */}
          <div className="lg:col-span-4 space-y-6">

            {/* NEW SUBJECT */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">

              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">
                New Subject
              </label>

              <div className="flex gap-2">

                <input
                  type="text"
                  value={newSubjectName}
                  onChange={e => setNewSubjectName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      addNewSubjectToMaster();
                    }
                  }}
                  placeholder="e.g. Robotics"
                  className="flex-1 min-w-0 bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 outline-none focus:border-indigo-500 font-bold transition-all text-sm"
                />

                <button
                  onClick={addNewSubjectToMaster}
                  className="bg-slate-900 text-white p-3 rounded-xl hover:bg-black transition-all"
                >
                  <Plus size={24} />
                </button>

              </div>

            </div>

            {/* SELECT CLASS */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">

              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">
                Select Class
              </label>

              <div className="grid grid-cols-2 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">

                {classes.map(cls => (

                  <button
                    key={cls}
                    onClick={() => setSelectedClass(cls)}
                    disabled={!selectedSession}
                    className={`p-4 rounded-2xl text-xs font-black border-2 transition-all ${
                      selectedClass === cls
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-inner translate-y-[1px]'
                        : 'border-slate-50 bg-slate-50 text-slate-400 hover:border-slate-200'
                    }`}
                  >
                    {cls}
                  </button>

                ))}

                {classes.length === 0 && (
                  <p className="col-span-2 text-center text-slate-400 text-sm font-bold py-5">
                    No classes found
                  </p>
                )}

              </div>

            </div>

          </div>

          {/* RIGHT PANEL */}
          <div className="lg:col-span-8 bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm min-h-[500px]">

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-4 border-b border-slate-50">

              <div>

                <h2 className="text-xl font-black uppercase italic text-slate-800">

                  Subjects for{" "}

                  <span className="text-indigo-600 underline decoration-indigo-200 decoration-4 underline-offset-8">
                    {selectedClass || "Select Class"}
                  </span>

                </h2>

                <p className="text-[10px] text-slate-400 font-bold mt-3 uppercase">
                  Session: {selectedSessionName || "Not Selected"}
                </p>

              </div>

              <div className="flex items-center gap-2">

                <div className="bg-emerald-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                  {mapping[selectedClass]?.length || 0} Assigned
                </div>

              </div>

            </div>

            {/* SUBJECT GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

              {allSubjects.map(sub => {

                const isSelected =
                  (mapping[selectedClass] || []).includes(sub);

                const isDefault =
                  defaultSubjects.includes(sub);

                return (

                  <div
                    key={sub}
                    className="relative group"
                  >

                    <button
                      onClick={() => toggleSubject(sub)}
                      disabled={!selectedClass || !selectedSession}
                      className={`w-full p-5 rounded-3xl border-2 transition-all text-left relative overflow-hidden active:scale-95 disabled:opacity-50 ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 ring-4 ring-indigo-50/20 shadow-sm'
                          : 'border-slate-100 hover:border-indigo-200 bg-slate-50/30'
                      }`}
                    >

                      <div className="flex justify-between items-center">

                        <span className={`text-[13px] font-black uppercase tracking-tight ${
                          isSelected
                            ? 'text-indigo-700'
                            : 'text-slate-500'
                        }`}>
                          {sub}
                        </span>

                        {isSelected && (
                          <CheckCircle2
                            className="text-indigo-600"
                            size={18}
                          />
                        )}

                      </div>

                    </button>

                    {!isDefault && (

                      <button
                        onClick={() => removeSubjectFromMaster(sub)}
                        className="absolute -top-1 -right-1 bg-white text-red-400 p-1.5 rounded-full shadow-lg border border-red-50 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500 hover:text-white z-10"
                        title="Remove subject from master list"
                      >
                        <Trash2 size={12} />
                      </button>

                    )}

                  </div>

                );

              })}

            </div>

            {!selectedClass && (
              <div className="text-center text-slate-400 font-bold mt-10">
                Please select a class first.
              </div>
            )}

          </div>

        </div>

      </div>

    </div>

  );

};

export default SubjectMappingFirebase;
