//app/submit/page.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type SubInterview = {
  duration?: string;
  leetcodeStyle?: boolean;
  leetcodeDifficulty?: "Easy" | "Medium" | "Hard";
};

type StageEntry = {
  type: string;
  duration?: string;
  provider?: string;
  leetcodeStyle?: boolean;
  leetcodeDifficulty?: "Easy" | "Medium" | "Hard";
  subInterviews?: SubInterview[];
  referral?: boolean;
};

export default function SubmitPage() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [year, setYear] = useState("");
  const [level, setLevel] = useState("");
  const [stages, setStages] = useState<StageEntry[]>([{ type: "Applied" }]);
  const [totalDuration, setTotalDuration] = useState("");
  const [aiAllowed, setAiAllowed] = useState<"yes" | "no" | "">("");
  const [suggestions, setSuggestions] = useState<{name: string}[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [roleSuggestions, setRoleSuggestions] = useState<{name: string}[]>([]);
  const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);
  const [selectedRoleSuggestionIndex, setSelectedRoleSuggestionIndex] = useState(-1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const roleDebounceRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Debounced company search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (company.length >= 2) {
      debounceRef.current = setTimeout(async () => {
        try {
          const response = await fetch(`/api/company-suggestions?q=${encodeURIComponent(company)}`);
          const data = await response.json();
          setSuggestions(data.suggestions || []);
          setShowSuggestions(true);
          setSelectedSuggestionIndex(-1);
        } catch (error) {
          console.error("Error fetching suggestions:", error);
          setSuggestions([]);
          setShowSuggestions(false);
        }
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [company]);

  // Debounced role search
  useEffect(() => {
    if (roleDebounceRef.current) {
      clearTimeout(roleDebounceRef.current);
    }

    if (role.length >= 2) {
      roleDebounceRef.current = setTimeout(async () => {
        try {
          const response = await fetch(`/api/role-suggestions?q=${encodeURIComponent(role)}`);
          const data = await response.json();
          setRoleSuggestions(data.suggestions || []);
          setShowRoleSuggestions(true);
          setSelectedRoleSuggestionIndex(-1);
        } catch (error) {
          console.error("Error fetching role suggestions:", error);
          setRoleSuggestions([]);
          setShowRoleSuggestions(false);
        }
      }, 300);
    } else {
      setRoleSuggestions([]);
      setShowRoleSuggestions(false);
    }

    return () => {
      if (roleDebounceRef.current) {
        clearTimeout(roleDebounceRef.current);
      }
    };
  }, [role]);

  const handleCompanyChange = (value: string) => {
    setCompany(value);
    setShowSuggestions(true);
  };

  const selectSuggestion = (suggestion: {name: string}) => {
    setCompany(suggestion.name);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
  };

  const handleRoleChange = (value: string) => {
    setRole(value);
    setShowRoleSuggestions(true);
  };

  const selectRoleSuggestion = (suggestion: {name: string}) => {
    setRole(suggestion.name);
    setShowRoleSuggestions(false);
    setSelectedRoleSuggestionIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case "Enter":
        e.preventDefault();
        if (selectedSuggestionIndex >= 0) {
          selectSuggestion(suggestions[selectedSuggestionIndex]);
        }
        break;
      case "Escape":
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  };

  const handleRoleKeyDown = (e: React.KeyboardEvent) => {
    if (!showRoleSuggestions || roleSuggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedRoleSuggestionIndex(prev => 
          prev < roleSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedRoleSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : roleSuggestions.length - 1
        );
        break;
      case "Enter":
        e.preventDefault();
        if (selectedRoleSuggestionIndex >= 0) {
          selectRoleSuggestion(roleSuggestions[selectedRoleSuggestionIndex]);
        }
        break;
      case "Escape":
        setShowRoleSuggestions(false);
        setSelectedRoleSuggestionIndex(-1);
        break;
    }
  };

  const updateStage = (index: number, patch: Partial<StageEntry>) => {
    setStages(prev => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const handleStageTypeChange = (value: string, index: number) => {
    setStages(prev =>
      prev.map((s, i) => {
        if (i !== index) return s;
        const next: StageEntry = { type: value };
        if (value === "Technical Interviews: Back-to-back") next.subInterviews = [{}];
        return next;
      })
    );
  };

  const addStage = () => setStages([...stages, { type: "" }]);
  const removeStage = (index: number) => {
    setStages(prev => prev.filter((_, i) => i !== index));
  };

  const addSubInterview = (stageIndex: number) => {
    setStages(prev =>
      prev.map((s, i) => (i === stageIndex ? { ...s, subInterviews: [...(s.subInterviews ?? []), {}] } : s))
    );
  };
  const removeSubInterview = (stageIndex: number, subIndex: number) => {
    setStages(prev =>
      prev.map((s, i) =>
        i === stageIndex ? { ...s, subInterviews: (s.subInterviews ?? []).filter((_, j) => j !== subIndex) } : s
      )
    );
  };
  const updateSubInterview = (stageIndex: number, subIndex: number, patch: Partial<SubInterview>) => {
    setStages(prev =>
      prev.map((s, i) =>
        i === stageIndex
          ? { ...s, subInterviews: (s.subInterviews ?? []).map((sub, j) => (j === subIndex ? { ...sub, ...patch } : sub)) }
          : s
      )
    );
  };

  const isOtherLevel = level.startsWith("other:");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmitting) return;

    const stagesAfterApplied = stages.filter(stage => stage.type && stage.type !== "Applied");
    if (stagesAfterApplied.length < 2) {
      alert("❌ Please add at least two stages after 'Applied' to make your submission meaningful.");
      return;
    }

    const yearRegex = /^\d{4}$/;
    if (!yearRegex.test(year)) {
      alert("❌ Please enter a valid 4-digit year (e.g., 2024).");
      return;
    }

    const yearNum = parseInt(year, 10);
    const currentYear = new Date().getFullYear();
    if (yearNum < 2020 || yearNum > currentYear + 1) {
      alert(`❌ Year must be between 2020 and ${currentYear + 1}.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, role, year, level, stages, totalDuration, aiAllowed }),
      });

      if (!res.ok) {
        let message = "Something went wrong. Please try again.";
        try {
          const data = await res.json();
          if (data.error) message = data.error;
          if (Array.isArray(data.details) && data.details.length) {
            message += "\n\n" + data.details.join("\n");
          } else if (data.message) {
            message += "\n\n" + data.message;
          }
          if (res.status === 429 && typeof data.resetTime === "number") {
            const secs = Math.max(1, Math.ceil((data.resetTime - Date.now()) / 1000));
            message += `\n\nYou can try again in about ${secs} second${secs === 1 ? "" : "s"}.`;
          }
        } catch {
          message = `Request failed (${res.status}). Please try again.`;
        }
        throw new Error(message);
      }

      alert("✅ Submission saved!");
      router.push("/");
    } catch (err) {
      console.error("❌ Error submitting:", err);
      alert(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 dark:bg-gray-900 p-8">
      <div className="max-w-xl mx-auto bg-white dark:bg-gray-800 shadow-md p-6 rounded-xl">
        <h1 className="text-2xl font-bold mb-4 text-gray-900 dark:text-gray-100 text-center">
          Submit an Interview Process
        </h1>

        {/* ✅ Back Button */}
      <div className="mb-4">
        <Link
          href="/"
    className="inline-flex items-center px-4 py-2 rounded bg-[#02A9F7] text-white font-medium hover:bg-[#0290d3] transition"
        >
          ‹ Back
        </Link>
      </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Company */}
          <div className="relative">
            <label className="block text-gray-800 mb-1 font-medium">Company</label>
            <input
              type="text"
              value={company}
              onChange={(e) => handleCompanyChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              onFocus={() => company.length >= 2 && setShowSuggestions(true)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              required
              autoComplete="off"
            />
            
            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && !suggestions.some(s => s.name.toLowerCase() === company.toLowerCase()) && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-48 overflow-y-auto">
                {suggestions.map((suggestion, index) => (
                  <div
                    key={suggestion.name}
                    className={`px-3 py-2 cursor-pointer text-sm ${
                      index === selectedSuggestionIndex
                        ? "bg-[#02A9F7] text-white"
                        : "hover:bg-gray-100 text-gray-800"
                    }`}
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    <div className="font-medium">{suggestion.name}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Role */}
          <div className="relative">
            <label className="block text-gray-800 mb-1 font-medium">Role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
              onKeyDown={handleRoleKeyDown}
              onBlur={() => setTimeout(() => setShowRoleSuggestions(false), 200)}
              onFocus={() => role.length >= 2 && setShowRoleSuggestions(true)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              required
              autoComplete="off"
            />
            
            {/* Role Suggestions Dropdown */}
            {showRoleSuggestions && roleSuggestions.length > 0 && !roleSuggestions.some(s => s.name.toLowerCase() === role.toLowerCase()) && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-48 overflow-y-auto">
                {roleSuggestions.map((suggestion, index) => (
                  <div
                    key={suggestion.name}
                    className={`px-3 py-2 cursor-pointer text-sm ${
                      index === selectedRoleSuggestionIndex
                        ? "bg-[#02A9F7] text-white"
                        : "hover:bg-gray-100 text-gray-800"
                    }`}
                    onClick={() => selectRoleSuggestion(suggestion)}
                  >
                    <div className="font-medium">{suggestion.name}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Year */}
          <div>
            <label className="block text-gray-800 mb-1 font-medium">Year</label>
            <input
              type="text"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              placeholder="Enter a 4-digit year (e.g., 2024)"
              pattern="\d{4}"
              maxLength={4}
              required
            />
          </div>

          {/* Level */}
          <div>
            <label className="block text-gray-800 mb-1 font-medium">Level</label>
            {!isOtherLevel ? (
              <select
                value={level}
                onChange={(e) =>
                  setLevel(e.target.value === "Other" ? "other:" : e.target.value)
                }
                className="w-full appearance-none border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 bg-white dark:bg-gray-700"
                required
              >
                <option value="">Select level...</option>
                <option>Intern</option>
                <option>New Grad</option>
                <option>Entry Level</option>
                <option>Mid Level</option>
                <option>Senior Level</option>
                <option>Staff</option>
                <option>Principal</option>
                <option>Director</option>
                <option>VP</option>
                <option>C-Level</option>
                <option value="Other">Other</option>
              </select>
            ) : (
              <input
                type="text"
                placeholder="Enter custom level"
                value={level.replace("other:", "")}
                onChange={(e) => setLevel(`other:${e.target.value}`)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
                required
              />
            )}
          </div>

          {/* Stages */}
          <div>
            <label className="block text-gray-800 mb-2 font-medium">Stages</label>
            
            {/* Applied Stage (First) */}
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                value="Applied"
                disabled
                className="flex-1 bg-gray-100 text-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 cursor-not-allowed"
              />
            </div>
            <div className="mt-2 mb-3 ml-4 pl-3 border-l-2 border-gray-200 dark:border-gray-700">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={stages[0].referral ?? false}
                  onChange={(e) => updateStage(0, { referral: e.target.checked })}
                />
                Referral?
              </label>
            </div>

            {/* Dynamic Stages with Arrows */}
            {stages.slice(1).map((stage, index) => {
              const actualIndex = index + 1;
              const isOther = stage.type.startsWith("other:");

              return (
                <div key={actualIndex}>
                  {/* Arrow pointing down */}
                  <div className="flex justify-center mb-1">
                    <span className="text-gray-400 text-sm">↓</span>
                  </div>

                  {/* Stage input */}
                  <div className="flex items-center gap-2 mb-2">
                    {!isOther ? (
                      <select
                        value={stage.type}
                        onChange={(e) => {
                          const value = e.target.value;
                          handleStageTypeChange(value === "Other" ? "other:" : value, actualIndex);
                        }}
                        className="flex-1 appearance-none border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 bg-white dark:bg-gray-700"
                        required
                      >
                        <option value="">Select stage...</option>
                        <option>Online Assessment</option>
                        <option>Recruiter Screen</option>
                        <option>Behavioral Interview</option>
                        <option>Technical Interview: Single</option>
                        <option>Technical Interviews: Back-to-back</option>
                        <option>Team Matching</option>
                        <option>Offer</option>
                        <option value="Other">Other</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Enter custom stage"
                        value={stage.type.replace("other:", "")}
                        onChange={(e) => updateStage(actualIndex, { type: `other:${e.target.value}` })}
                        className="flex-1 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
                        required
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => removeStage(actualIndex)}
                      className="text-red-500 font-semibold px-2"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Optional per-stage detail fields */}
                  <StageDetails
                    stage={stage}
                    onUpdate={(patch) => updateStage(actualIndex, patch)}
                    onAddSub={() => addSubInterview(actualIndex)}
                    onRemoveSub={(j) => removeSubInterview(actualIndex, j)}
                    onUpdateSub={(j, patch) => updateSubInterview(actualIndex, j, patch)}
                  />
                </div>
              );
            })}

            <button
              type="button"
              onClick={addStage}
              className="text-[#02A9F7] font-medium mt-2"
            >
              + Add Stage
            </button>
          </div>

          {/* Total duration */}
          <div>
            <label className="block text-gray-800 dark:text-gray-200 mb-2 font-medium">Total duration</label>
            <input
              type="text"
              placeholder="Ex. 6 weeks, 2 months"
              value={totalDuration}
              onChange={(e) => setTotalDuration(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 bg-white dark:bg-gray-700 dark:text-gray-100"
            />
          </div>

          {/* AI usage allowed */}
          <div>
            <label className="block text-gray-800 dark:text-gray-200 mb-2 font-medium">AI usage allowed?</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="aiAllowed"
                  value="yes"
                  checked={aiAllowed === "yes"}
                  onChange={() => setAiAllowed("yes")}
                />
                Yes
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="aiAllowed"
                  value="no"
                  checked={aiAllowed === "no"}
                  onChange={() => setAiAllowed("no")}
                />
                No
              </label>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-2 rounded font-semibold transition-colors ${
              isSubmitting
                ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                : "bg-[#02A9F7] hover:bg-[#0290d3] text-white"
            }`}
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Submitting...
              </div>
            ) : (
              "Submit"
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

function StageDetails({
  stage,
  onUpdate,
  onAddSub,
  onRemoveSub,
  onUpdateSub,
}: {
  stage: StageEntry;
  onUpdate: (patch: Partial<StageEntry>) => void;
  onAddSub: () => void;
  onRemoveSub: (index: number) => void;
  onUpdateSub: (index: number, patch: Partial<SubInterview>) => void;
}) {
  const fieldCls =
    "border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-sm text-gray-800 bg-white dark:bg-gray-700 dark:text-gray-100";
  const labelCls = "text-xs text-gray-600 dark:text-gray-400";
  const wrapCls =
    "mt-2 mb-3 ml-4 pl-3 border-l-2 border-gray-200 dark:border-gray-700 space-y-2";

  if (stage.type === "Online Assessment") {
    return (
      <div className={wrapCls}>
        <div className="flex flex-col gap-1">
          <label className={labelCls}>Duration</label>
          <input
            type="text"
            placeholder="Ex. 90 min"
            value={stage.duration ?? ""}
            onChange={(e) => onUpdate({ duration: e.target.value })}
            className={fieldCls}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelCls}>Assessment provider</label>
          <input
            type="text"
            placeholder="Ex. HackerRank"
            value={stage.provider ?? ""}
            onChange={(e) => onUpdate({ provider: e.target.value })}
            className={fieldCls}
          />
        </div>
      </div>
    );
  }

  if (stage.type === "Recruiter Screen" || stage.type === "Behavioral Interview") {
    return (
      <div className={wrapCls}>
        <div className="flex flex-col gap-1">
          <label className={labelCls}>Duration</label>
          <input
            type="text"
            placeholder="Ex. 30 min"
            value={stage.duration ?? ""}
            onChange={(e) => onUpdate({ duration: e.target.value })}
            className={fieldCls}
          />
        </div>
      </div>
    );
  }

  if (stage.type === "Technical Interview: Single") {
    return (
      <div className={wrapCls}>
        <div className="flex flex-col gap-1">
          <label className={labelCls}>Duration</label>
          <input
            type="text"
            placeholder="Ex. 45 min"
            value={stage.duration ?? ""}
            onChange={(e) => onUpdate({ duration: e.target.value })}
            className={fieldCls}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input
            type="checkbox"
            checked={stage.leetcodeStyle ?? false}
            onChange={(e) => onUpdate({ leetcodeStyle: e.target.checked })}
          />
          LeetCode style?
        </label>
        {stage.leetcodeStyle && (
          <div className="flex flex-col gap-1">
            <label className={labelCls}>LeetCode difficulty</label>
            <select
              value={stage.leetcodeDifficulty ?? ""}
              onChange={(e) =>
                onUpdate({ leetcodeDifficulty: (e.target.value || undefined) as StageEntry["leetcodeDifficulty"] })
              }
              className={fieldCls}
            >
              <option value="">Select…</option>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
        )}
      </div>
    );
  }

  if (stage.type === "Technical Interviews: Back-to-back") {
    const subs = stage.subInterviews ?? [];
    return (
      <div className={wrapCls}>
        <div className="text-xs text-gray-600 dark:text-gray-400">
          {subs.length} interview{subs.length === 1 ? "" : "s"}
        </div>
        {subs.map((sub, j) => (
          <div
            key={j}
            className="border border-gray-200 dark:border-gray-700 rounded p-2 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Interview #{j + 1}</span>
              {subs.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveSub(j)}
                  className="text-red-500 text-xs"
                >
                  Remove
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className={labelCls}>Duration</label>
              <input
                type="text"
                placeholder="Ex. 45 min"
                value={sub.duration ?? ""}
                onChange={(e) => onUpdateSub(j, { duration: e.target.value })}
                className={fieldCls}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={sub.leetcodeStyle ?? false}
                onChange={(e) => onUpdateSub(j, { leetcodeStyle: e.target.checked })}
              />
              LeetCode style?
            </label>
            {sub.leetcodeStyle && (
              <div className="flex flex-col gap-1">
                <label className={labelCls}>LeetCode difficulty</label>
                <select
                  value={sub.leetcodeDifficulty ?? ""}
                  onChange={(e) =>
                    onUpdateSub(j, { leetcodeDifficulty: (e.target.value || undefined) as SubInterview["leetcodeDifficulty"] })
                  }
                  className={fieldCls}
                >
                  <option value="">Select…</option>
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={onAddSub}
          className="text-[#02A9F7] text-sm font-medium"
        >
          + Add interview
        </button>
      </div>
    );
  }

  return null;
}
